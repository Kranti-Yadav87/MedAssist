// =====================================================
// MedAssist — Google Sign-In & 1st Year Onboarding
// Personal Gmail login — no college email required
// 1st Year students: Admission No. mandatory, Roll No. optional
// =====================================================

var googleSignInSubmitting = false;
var googleOnboardingSubmitting = false;
var googleUser = null;

async function handleGoogleSignIn() {
    if (googleSignInSubmitting) return;
    var btn = document.getElementById("googleSignInBtn");
    if (btn) {
        btn.disabled = true;
        var spans = btn.querySelectorAll("span");
        if (spans[0]) spans[0].textContent = "Signing in...";
    }
    googleSignInSubmitting = true;
    showLoginMessage("Opening Google Sign-In...", "info");
    try {
        var provider = new firebase.auth.GoogleAuthProvider();
        provider.addScope("email");
        provider.addScope("profile");
        var result = await auth.signInWithPopup(provider);
        googleUser = result.user;
        if (!googleUser) throw new Error("Google Sign-In failed. Please try again.");
        showLoginMessage("Google account verified! Checking registration...", "success");
        var existingProfile = await checkExistingGoogleUser(googleUser);
        if (existingProfile) {
            await handleExistingGoogleUser(googleUser, existingProfile);
        } else {
            showGoogleOnboardingModal(googleUser);
        }
    } catch (error) {
        console.error("Google Sign-In error:", error);
        var msg = "Google Sign-In failed. Please try again.";
        if (error.code === "auth/popup-closed-by-user") msg = "Sign-in popup was closed. Please try again.";
        else if (error.code === "auth/popup-blocked") msg = "Popup was blocked by browser. Please allow popups for this site and try again.";
        else if (error.code === "auth/network-request-failed") msg = "Network error. Please check your internet connection.";
        else if (error.code === "auth/cancelled-popup-request") msg = "";
        if (msg) showLoginMessage(msg, "error");
        try { await auth.signOut(); } catch (e) {}
    } finally {
        googleSignInSubmitting = false;
        var b = document.getElementById("googleSignInBtn");
        if (b) {
            b.disabled = false;
            var sp = b.querySelectorAll("span");
            if (sp[0]) sp[0].textContent = "Continue with Google";
        }
    }
}

async function checkExistingGoogleUser(user) {
    if (!user || !user.uid) return null;
    try {
        var docSnap = await db.collection("users").doc(user.uid).get();
        if (docSnap.exists) return docSnap.data();
    } catch (e) { console.warn("Google user lookup (uid) note:", e); }
    try {
        var emailSnap = await db.collection("users").where("googleEmail", "==", user.email).limit(1).get();
        if (!emailSnap.empty) return emailSnap.docs[0].data();
    } catch (e) { console.warn("Google user lookup (email) note:", e); }
    try {
        var cached = localStorage.getItem("medassist_google_user_" + user.uid);
        if (cached) return JSON.parse(cached);
    } catch (e) {}
    return null;
}

async function handleExistingGoogleUser(user, profile) {
    var role = profile.role || "Student";
    var approvalStatus = profile.approvalStatus || "pending";
    if (approvalStatus === "pending") {
        await auth.signOut();
        showLoginMessage("Account Pending Approval: Your <strong>" + role + "</strong> account is awaiting Administrator approval. You will be able to log in once your registration is approved.", "warning");
        return;
    }
    if (approvalStatus === "rejected") {
        await auth.signOut();
        showLoginMessage("Account Declined: Your " + role + " registration was declined by the administrator. Please contact your college admin.", "error");
        return;
    }
    if (approvalStatus !== "approved") {
        await auth.signOut();
        showLoginMessage("Account is inactive. Please contact the administrator.", "error");
        return;
    }
    try {
        await db.collection("users").doc(user.uid).set({
            lastLoginAt: firebase.firestore.FieldValue.serverTimestamp(),
            authMethod: "google",
            googleEmail: user.email,
            googlePhotoURL: user.photoURL || ""
        }, { merge: true });
    } catch (e) {}
    localStorage.setItem("medassist-user-id", profile.uid || user.uid);
    localStorage.setItem("medassist-session-uid", user.uid);
    localStorage.setItem("medassist-user-role", role);
    localStorage.setItem("medassist-user-name", profile.name || user.displayName || "Student");
    localStorage.setItem("medassist-approval-status", "approved");
    localStorage.setItem("medassist-auth-provider", "google");
    if (profile.phone) localStorage.setItem("medassist-user-phone", (profile.phone || "").replace(/\D/g, "").slice(-10));
    if (profile.collegeId) localStorage.setItem("medassist-user-college-id", profile.collegeId);
    if (profile.department) localStorage.setItem("medassist-user-department", profile.department);
    if (profile.bloodGroup) localStorage.setItem("medassist-user-blood-group", profile.bloodGroup);
    localStorage.removeItem("medassist-is-demo");
    showLoginMessage("Welcome back, " + (profile.name || user.displayName) + "! Redirecting...", "success");
    setTimeout(function() {
        if (role === "Admin") window.location.href = "admin.html";
        else if (role === "MedicalOfficer") window.location.href = "medical-officer.html";
        else if (role === "Staff") window.location.href = "admin.html";
        else window.location.href = "dashboard.html";
    }, 600);
}

function showGoogleOnboardingModal(user) {
    var existing = document.getElementById("googleOnboardingModal");
    if (existing) existing.remove();
    var displayName = user.displayName || "";
    var email = user.email || "";
    var photoURL = user.photoURL || "";

    var collegeOptions = "";
    if (typeof COLLEGE_DIRECTORY !== "undefined") {
        COLLEGE_DIRECTORY.forEach(function(col) {
            var sel = col.id === "rec_bijnor" ? " selected" : "";
            collegeOptions += '<option value="' + col.name + '"' + sel + '>' + col.shortName + ' \u2014 ' + col.state + '</option>';
        });
    } else {
        collegeOptions = '<option value="Rajkiya Engineering College, Bijnor" selected>REC Bijnor</option><option value="Other">Other</option>';
    }

    var branchOptions = '<option value="">Select Branch / Department</option>';
    if (typeof ENGINEERING_BRANCHES !== "undefined") {
        ENGINEERING_BRANCHES.forEach(function(b) {
            branchOptions += '<option value="' + b.code + '">' + b.name + '</option>';
        });
    } else {
        branchOptions += '<option value="CSE">Computer Science &amp; Engineering</option><option value="ECE">Electronics &amp; Communication</option><option value="EE">Electrical Engineering</option><option value="ME">Mechanical Engineering</option><option value="CE">Civil Engineering</option>';
    }

    var yearOptions = '<option value="">Select Year</option>';
    if (typeof ACADEMIC_YEARS !== "undefined") {
        ACADEMIC_YEARS.forEach(function(y) {
            yearOptions += '<option value="' + y.value + '">' + y.label + '</option>';
        });
    } else {
        yearOptions += '<option value="1st Year">1st Year (No college email yet)</option><option value="2nd Year">2nd Year</option><option value="3rd Year">3rd Year</option><option value="4th Year">4th Year</option><option value="Postgraduate">Postgraduate / M.Tech / PhD</option>';
    }

    var avatarHTML = photoURL
        ? '<img src="' + photoURL + '" alt="" style="width:42px;height:42px;border-radius:50%;border:2px solid var(--primary-light);" onerror="this.style.display=\'none\'">'
        : '<div style="width:42px;height:42px;border-radius:50%;background:linear-gradient(135deg,var(--primary),#4ade80);display:flex;align-items:center;justify-content:center;font-size:20px;">\uD83D\uDC64</div>';

    var gLogoSVG = '<svg viewBox="0 0 48 48" width="16" height="16" xmlns="http://www.w3.org/2000/svg" style="flex-shrink:0;"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.2l6.7-6.7C35.6 2.4 30.1 0 24 0 14.7 0 6.7 5.4 2.9 13.3l7.8 6C12.5 13 17.9 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h12.7c-.6 2.9-2.3 5.4-4.7 7.1l7.4 5.7c4.3-4 6.1-9.9 6.1-16.8z"/><path fill="#FBBC05" d="M10.7 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.8-6A23.9 23.9 0 0 0 0 24c0 3.9.9 7.5 2.9 10.7l7.8-6z"/><path fill="#34A853" d="M24 48c6.1 0 11.2-2 14.9-5.5l-7.4-5.7c-2 1.4-4.6 2.2-7.5 2.2-6.1 0-11.3-4.1-13.2-9.6l-7.8 6C6.7 42.6 14.7 48 24 48z"/></svg>';

    var html = '<div id="googleOnboardingModal" class="modal-overlay" style="z-index:9999;" onclick="if(event.target===this&&!googleOnboardingSubmitting)cancelGoogleOnboarding()">'
        + '<div class="modal-card" role="dialog" aria-modal="true" style="max-width:520px;max-height:92vh;overflow-y:auto;padding:24px;">'
        + '<div class="modal-header">'
        + '<div style="display:flex;align-items:center;gap:12px;">' + avatarHTML
        + '<div><span class="section-eyebrow">GOOGLE ACCOUNT VERIFIED</span><h3 style="margin:2px 0 0;font-size:1.1rem;">Complete Your Profile</h3></div>'
        + '</div>'
        + '<button type="button" class="modal-close" onclick="cancelGoogleOnboarding()" aria-label="Close">&times;</button>'
        + '</div>'
        + '<div style="background:var(--surface-2);border-radius:10px;padding:10px 14px;margin-bottom:14px;display:flex;align-items:center;gap:10px;font-size:0.85rem;">'
        + gLogoSVG
        + '<div><strong style="color:var(--text-primary);">' + displayName + '</strong><span style="color:var(--text-muted);margin-left:6px;">' + email + '</span></div>'
        + '<span style="margin-left:auto;background:#22c55e22;color:#16a34a;padding:2px 8px;border-radius:20px;font-size:0.75rem;font-weight:600;">\u2713 Verified</span>'
        + '</div>'
        + '<div style="background:rgba(15,110,106,0.08);border:1px solid rgba(15,110,106,0.2);border-radius:10px;padding:10px 14px;margin-bottom:16px;font-size:0.82rem;color:var(--text-secondary);line-height:1.5;">'
        + '\uD83D\uDCCB <strong>1st Year Students:</strong> College email aur Roll Number abhi na ho to bilkul theek hai \u2014 Admission Number enter karo. Roll Number baad mein update kar sakte ho.'
        + '</div>'
        + '<form id="googleOnboardingForm" onsubmit="handleGoogleOnboardingSubmit(event)" novalidate>'
        + _gobField("gob_name", "Full Name", "text", "name", "Your full name", true, 'value="' + displayName.replace(/"/g, "&quot;") + '"')
        + '<label style="display:block;margin-bottom:5px;font-weight:600;font-size:0.88rem;">College / Institution <span style="color:var(--danger);">*</span></label>'
        + '<select id="gob_college" required style="margin-bottom:14px;width:100%;">' + collegeOptions + '</select>'
        + '<label style="display:block;margin-bottom:5px;font-weight:600;font-size:0.88rem;">Branch / Department <span style="color:var(--danger);">*</span></label>'
        + '<select id="gob_branch" required style="margin-bottom:14px;width:100%;">' + branchOptions + '</select>'
        + '<label style="display:block;margin-bottom:5px;font-weight:600;font-size:0.88rem;">Academic Year <span style="color:var(--danger);">*</span></label>'
        + '<select id="gob_year" required style="margin-bottom:14px;width:100%;" onchange="handleYearChange(this)">' + yearOptions + '</select>'
        + '<label for="gob_admno" style="display:block;margin-bottom:5px;font-weight:600;font-size:0.88rem;">Admission / Application Number <span style="color:var(--danger);">*</span></label>'
        + '<div class="input-icon" style="margin-bottom:4px;"><svg class="icon"><use href="#icon-id"></use></svg><input id="gob_admno" type="text" autocomplete="off" placeholder="e.g. AKTU2024/12345 or REC/2024/001" required style="padding-left:40px;"></div>'
        + '<p style="font-size:0.78rem;color:var(--text-muted);margin:0 0 14px 0;">Your AKTU / university application or admission number</p>'
        + '<label for="gob_roll" style="display:block;margin-bottom:5px;font-weight:600;font-size:0.88rem;">Roll Number <span id="gob_roll_optional" style="color:var(--text-muted);font-weight:400;">(Optional for 1st Year)</span></label>'
        + '<div style="display:flex;align-items:center;gap:10px;margin-bottom:4px;">'
        + '<div class="input-icon" style="flex:1;margin-bottom:0;"><svg class="icon"><use href="#icon-id"></use></svg><input id="gob_roll" type="text" autocomplete="off" placeholder="Enter roll number" style="padding-left:40px;"></div>'
        + '<label style="display:flex;align-items:center;gap:6px;font-size:0.82rem;color:var(--text-secondary);cursor:pointer;white-space:nowrap;"><input type="checkbox" id="gob_no_roll" onchange="toggleNoRoll(this)" style="accent-color:var(--primary);width:15px;height:15px;">Not issued yet</label>'
        + '</div>'
        + '<p style="font-size:0.78rem;color:var(--text-muted);margin:0 0 14px 0;">1st year students: check "Not issued yet" if roll number not allotted</p>'
        + '<label for="gob_phone" style="display:block;margin-bottom:5px;font-weight:600;font-size:0.88rem;">Mobile Number <span style="color:var(--danger);">*</span></label>'
        + '<div class="input-icon has-prefix" style="margin-bottom:14px;"><svg class="icon"><use href="#icon-phone"></use></svg><span class="phone-code">+91</span><input id="gob_phone" type="tel" maxlength="10" inputmode="numeric" autocomplete="tel-national" placeholder="10-digit mobile number" oninput="handlePhoneInputOnboard(this)" required style="padding-left:88px;"></div>'
        + '<label style="display:block;margin-bottom:8px;font-weight:600;font-size:0.88rem;">Accommodation Type <span style="color:var(--danger);">*</span></label>'
        + '<div style="display:flex;gap:10px;margin-bottom:14px;">'
        + '<label style="flex:1;display:flex;align-items:center;gap:8px;background:var(--surface-2);border:1.5px solid var(--border);border-radius:10px;padding:10px 12px;cursor:pointer;font-size:0.88rem;"><input type="radio" name="gob_accommodation" value="Hostel" checked style="accent-color:var(--primary);">\uD83C\uDFE0 Hostel</label>'
        + '<label style="flex:1;display:flex;align-items:center;gap:8px;background:var(--surface-2);border:1.5px solid var(--border);border-radius:10px;padding:10px 12px;cursor:pointer;font-size:0.88rem;"><input type="radio" name="gob_accommodation" value="Day Scholar" style="accent-color:var(--primary);">\uD83C\uDFE1 Day Scholar</label>'
        + '</div>'
        + '<label for="gob_blood" style="display:block;margin-bottom:5px;font-weight:600;font-size:0.88rem;">Blood Group <span style="color:var(--text-muted);font-weight:400;">(Optional)</span></label>'
        + '<select id="gob_blood" style="margin-bottom:14px;width:100%;"><option value="">Select Blood Group (Optional)</option><option>A+</option><option>A-</option><option>B+</option><option>B-</option><option>AB+</option><option>AB-</option><option>O+</option><option>O-</option></select>'
        + '<label for="gob_guardian" style="display:block;margin-bottom:5px;font-weight:600;font-size:0.88rem;">Guardian / Emergency Phone <span style="color:var(--text-muted);font-weight:400;">(Optional)</span></label>'
        + '<div class="input-icon has-prefix" style="margin-bottom:18px;"><svg class="icon"><use href="#icon-phone"></use></svg><span class="phone-code">+91</span><input id="gob_guardian" type="tel" maxlength="10" inputmode="numeric" placeholder="Guardian mobile number" oninput="handlePhoneInputOnboard(this)" style="padding-left:88px;"></div>'
        + '<p id="googleOnboardingMessage" class="message" style="display:none;margin-bottom:12px;"></p>'
        + '<button type="submit" id="gobSubmitBtn" class="primary-btn" style="width:100%;">Submit Registration</button>'
        + '<p style="font-size:0.78rem;color:var(--text-muted);text-align:center;margin-top:10px;line-height:1.5;">Account will be reviewed by Admin before dashboard access.<br>No documents required \u2014 Admission Number + Admin approval is enough.</p>'
        + '</form></div></div>';

    document.body.insertAdjacentHTML("beforeend", html);
}

function _gobField(id, label, type, ac, placeholder, required, extra) {
    extra = extra || "";
    var req = required ? ' <span style="color:var(--danger);">*</span>' : ' <span style="color:var(--text-muted);font-weight:400;">(Optional)</span>';
    var reqAttr = required ? " required" : "";
    return '<label for="' + id + '" style="display:block;margin-bottom:5px;font-weight:600;font-size:0.88rem;">' + label + req + '</label>'
        + '<div class="input-icon" style="margin-bottom:14px;"><svg class="icon"><use href="#icon-user"></use></svg>'
        + '<input id="' + id + '" type="' + type + '" autocomplete="' + ac + '" placeholder="' + placeholder + '"' + reqAttr + ' style="padding-left:40px;" ' + extra + '>'
        + '</div>';
}

function handlePhoneInputOnboard(input) {
    if (!input) return;
    var v = input.value.replace(/\D/g, "");
    if (v.startsWith("91") && v.length > 10) v = v.substring(2);
    if (v.startsWith("0")) v = v.substring(1);
    input.value = v.substring(0, 10);
}

function handleYearChange(select) {
    var year = select.value;
    var ro = document.getElementById("gob_roll_optional");
    var ri = document.getElementById("gob_roll");
    if (year === "1st Year") {
        if (ro) ro.textContent = "(Optional for 1st Year)";
        if (ri) ri.placeholder = "Leave blank if not issued yet";
    } else {
        if (ro) ro.textContent = "(Optional)";
        if (ri) ri.placeholder = "Enter roll number";
    }
}

function toggleNoRoll(cb) {
    var ri = document.getElementById("gob_roll");
    if (!ri) return;
    if (cb.checked) { ri.value = ""; ri.disabled = true; ri.placeholder = "Not issued yet"; ri.style.opacity = "0.5"; }
    else { ri.disabled = false; ri.placeholder = "Enter roll number"; ri.style.opacity = "1"; }
}

function showOnboardingMessage(msg, type) {
    type = type || "error";
    var el = document.getElementById("googleOnboardingMessage");
    if (!el) return;
    el.innerHTML = msg;
    el.className = "message " + type;
    el.style.display = "block";
    el.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function cancelGoogleOnboarding() {
    if (googleOnboardingSubmitting) return;
    var m = document.getElementById("googleOnboardingModal");
    if (m) m.remove();
    try { auth.signOut(); } catch (e) {}
    googleUser = null;
    showLoginMessage("Google Sign-In cancelled. You can use OTP login or try again.", "info");
}

async function handleGoogleOnboardingSubmit(event) {
    event.preventDefault();
    if (googleOnboardingSubmitting || !googleUser) return;

    var name = (document.getElementById("gob_name") ? document.getElementById("gob_name").value : "").trim();
    var college = document.getElementById("gob_college") ? document.getElementById("gob_college").value : "";
    var branch = document.getElementById("gob_branch") ? document.getElementById("gob_branch").value : "";
    var year = document.getElementById("gob_year") ? document.getElementById("gob_year").value : "";
    var admissionNumber = (document.getElementById("gob_admno") ? document.getElementById("gob_admno").value : "").trim();
    var rollRaw = (document.getElementById("gob_roll") && !document.getElementById("gob_roll").disabled ? document.getElementById("gob_roll").value : "").trim();
    var noRoll = document.getElementById("gob_no_roll") ? document.getElementById("gob_no_roll").checked : false;
    var rollNumber = noRoll ? "Not issued yet" : (rollRaw || "");
    var phoneRaw = (document.getElementById("gob_phone") ? document.getElementById("gob_phone").value : "").replace(/\D/g, "");
    var accEl = document.querySelector('input[name="gob_accommodation"]:checked');
    var accommodationType = accEl ? accEl.value : "Hostel";
    var bloodGroup = document.getElementById("gob_blood") ? document.getElementById("gob_blood").value : "";
    var guardianRaw = (document.getElementById("gob_guardian") ? document.getElementById("gob_guardian").value : "").replace(/\D/g, "");

    if (!name || name.length < 2) { showOnboardingMessage("Please enter your full name (minimum 2 characters)."); return; }
    if (!college) { showOnboardingMessage("Please select your college / institution."); return; }
    if (!branch) { showOnboardingMessage("Please select your branch / department."); return; }
    if (!year) { showOnboardingMessage("Please select your academic year."); return; }
    if (!admissionNumber) { showOnboardingMessage("Admission / Application Number is required. Contact your college admission office if not received."); return; }
    if (!phoneRaw || phoneRaw.length !== 10 || !/^[6-9]\d{9}$/.test(phoneRaw)) { showOnboardingMessage("Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9."); return; }
    if (guardianRaw && (guardianRaw.length !== 10 || !/^[6-9]\d{9}$/.test(guardianRaw))) { showOnboardingMessage("Please enter a valid 10-digit guardian mobile number, or leave it blank."); return; }

    googleOnboardingSubmitting = true;
    var sb = document.getElementById("gobSubmitBtn");
    if (sb) { sb.disabled = true; sb.textContent = "Submitting..."; }
    showOnboardingMessage("Creating your profile...", "success");

    try {
        var uid = googleUser.uid;
        var now = firebase.firestore.FieldValue.serverTimestamp();
        var userProfile = {
            uid: uid, name: name,
            email: googleUser.email || "", googleEmail: googleUser.email || "", googlePhotoURL: googleUser.photoURL || "",
            phone: "+91" + phoneRaw, college: college, department: branch,
            collegeId: admissionNumber, admissionNumber: admissionNumber, rollNumber: rollNumber || "",
            year: year, accommodationType: accommodationType, bloodGroup: bloodGroup,
            emergencyContactPhone: guardianRaw ? "+91" + guardianRaw : "",
            allergies: "", conditions: "",
            role: "Student", approvalStatus: "pending", authProvider: "google", authMethod: "google", createdAt: now
        };
        await db.collection("users").doc(uid).set(userProfile);
        try {
            await db.collection("phone_index").doc(phoneRaw).set({ uid: uid, phone: "+91" + phoneRaw, role: "Student", name: name, email: googleUser.email || "", admissionNumber: admissionNumber, year: year, college: college, approvalStatus: "pending", authProvider: "google", createdAt: now });
        } catch (e) { console.warn("Phone index note:", e); }
        try {
            await db.collection("medical_profiles").doc(uid).set({ userId: uid, name: name, admissionNumber: admissionNumber, rollNumber: rollNumber || "", year: year, college: college, bloodGroup: bloodGroup, emergencyContactName: "", emergencyContactPhone: guardianRaw ? "+91" + guardianRaw : "", allergies: "", conditions: "", reports: [], updatedAt: now });
        } catch (e) { console.warn("Medical profile note:", e); }
        try {
            var cp = {}; for (var k in userProfile) { if (k !== "createdAt") cp[k] = userProfile[k]; } cp.createdAt = new Date().toISOString();
            localStorage.setItem("medassist_google_user_" + uid, JSON.stringify(cp));
        } catch (e) {}
        await auth.signOut();
        googleUser = null;
        var m = document.getElementById("googleOnboardingModal");
        if (m) m.remove();
        showLoginMessage('\u2705 <strong>Registration submitted successfully!</strong><br>Your account is awaiting Administrator approval. You will be able to log in once approved.<br><br><small>1st Year students: Your Admission Number will be used for verification. Roll Number can be updated later.</small>', "success");
    } catch (error) {
        console.error("Google onboarding submit error:", error);
        var msg = "Registration failed. Please try again.";
        if (error.code === "permission-denied") msg = "Registration was blocked by security rules. Please try OTP registration instead.";
        else if (error.code === "auth/network-request-failed") msg = "Network error. Please check your internet connection.";
        showOnboardingMessage(msg, "error");
        try { await auth.signOut(); } catch (e) {}
    } finally {
        googleOnboardingSubmitting = false;
        if (sb) { sb.disabled = false; sb.textContent = "Submit Registration"; }
    }
}
