// =====================================================
// REC MedAssist - Registration
// Email & Password Registration
// Student and Staff Registration Flow
// =====================================================

let selectedRegisterRole = "Student";
let registrationSubmitting = false;


// =====================================================
// ROLE SELECTION
// =====================================================

function selectRegisterRole(button) {
    if (registrationSubmitting) return;

    document.querySelectorAll(".role-btn").forEach(btn => {
        btn.classList.remove("active");
    });

    button.classList.add("active");
    selectedRegisterRole = button.dataset.role || "Student";

    const label = document.getElementById("regIdLabel");
    const input = document.getElementById("regCollegeId");

    if (selectedRegisterRole === "Staff") {
        if (label) label.textContent = "Employee ID";
        if (input) input.placeholder = "Enter Employee ID";
    } else {
        if (label) label.textContent = "Roll Number";
        if (input) input.placeholder = "Enter Roll Number";
    }
}


// =====================================================
// PASSWORD VISIBILITY TOGGLE
// =====================================================

function togglePasswordVisibility(inputId, btn) {
    const input = document.getElementById(inputId);
    if (!input) return;

    const isPassword = input.type === "password";
    input.type = isPassword ? "text" : "password";

    const svgIcon = btn.querySelector("use");
    if (svgIcon) {
        svgIcon.setAttribute("href", isPassword ? "#icon-eye-off" : "#icon-eye");
    }
}


// =====================================================
// PHONE INPUT SANITIZER
// =====================================================

function handlePhoneInput(input) {
    if (!input) return;
    let val = input.value.replace(/[\s\-()]/g, "");

    // If user pastes a number starting with +91, strip it so +91 isn't duplicated
    if (val.startsWith("+91")) {
        val = val.slice(3);
    } else if (val.startsWith("91") && val.length > 10) {
        val = val.slice(2);
    } else if (val.startsWith("0")) {
        val = val.slice(1);
    }

    // Keep only digits
    val = val.replace(/\D/g, "");

    if (val.length > 10) {
        val = val.slice(0, 10);
    }

    input.value = val;
}


// =====================================================
// PHONE FORMATTER
// =====================================================

function getFormattedPhoneNumber() {
    const phoneInput = document.getElementById("regPhone");
    let phone = phoneInput ? phoneInput.value.trim() : "";

    phone = phone.replace(/[\s\-()]/g, "");

    if (phone.startsWith("+91")) {
        phone = phone.slice(3);
    } else if (phone.startsWith("91") && phone.length > 10) {
        phone = phone.slice(2);
    } else if (phone.startsWith("0")) {
        phone = phone.slice(1);
    }

    // 10 digit Indian number starting with 6-9
    if (/^[6-9]\d{9}$/.test(phone)) {
        return "+91" + phone;
    }

    throw new Error("Please enter a valid 10-digit mobile number (e.g. 9876543210).");
}


// =====================================================
// SHOW REGISTRATION MESSAGE
// =====================================================

function showRegisterMessage(message, type) {
    const element = document.getElementById("registerMessage");
    if (!element) return;

    element.textContent = message;
    element.className = "message " + (type || "info");
}


// =====================================================
// FORM SUBMIT HANDLER
// =====================================================

function handleRegisterSubmit(event) {
    if (event) event.preventDefault();
    completeRegistration();
}


// =====================================================
// COMPLETE REGISTRATION
// =====================================================

async function completeRegistration() {
    if (registrationSubmitting) return;

    const nameInput = document.getElementById("regName");
    const collegeIdInput = document.getElementById("regCollegeId");
    const deptInput = document.getElementById("regDepartment");
    const emailInput = document.getElementById("regEmail");
    const pwdInput = document.getElementById("regPassword");
    const confirmPwdInput = document.getElementById("regConfirmPassword");
    const submitBtn = document.getElementById("regSubmitBtn");

    const name = nameInput ? nameInput.value.trim() : "";
    const collegeId = collegeIdInput ? collegeIdInput.value.trim() : "";
    const department = deptInput ? deptInput.value.trim() : "";
    const email = emailInput ? emailInput.value.trim() : "";
    const password = pwdInput ? pwdInput.value : "";
    const confirmPassword = confirmPwdInput ? confirmPwdInput.value : "";

    // Validation
    if (!name || name.length < 2) {
        showRegisterMessage("Please enter your full name (at least 2 characters).", "error");
        if (nameInput) nameInput.focus();
        return;
    }

    if (!collegeId) {
        const idName = selectedRegisterRole === "Staff" ? "Employee ID" : "Roll Number";
        showRegisterMessage(`Please enter your ${idName}.`, "error");
        if (collegeIdInput) collegeIdInput.focus();
        return;
    }

    if (!department) {
        showRegisterMessage("Please select your department.", "error");
        if (deptInput) deptInput.focus();
        return;
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showRegisterMessage("Please enter a valid email address.", "error");
        if (emailInput) emailInput.focus();
        return;
    }

    let phone = "";
    try {
        phone = getFormattedPhoneNumber();
    } catch (err) {
        showRegisterMessage(err.message, "error");
        const phoneInput = document.getElementById("regPhone");
        if (phoneInput) phoneInput.focus();
        return;
    }

    if (!password || password.length < 6) {
        showRegisterMessage("Password must be at least 6 characters long.", "error");
        if (pwdInput) pwdInput.focus();
        return;
    }

    if (password !== confirmPassword) {
        showRegisterMessage("Passwords do not match. Please re-check.", "error");
        if (confirmPwdInput) confirmPwdInput.focus();
        return;
    }

    registrationSubmitting = true;
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Creating Account...";
    }
    showRegisterMessage("Creating your account...", "success");

    let createdAuthUser = null;

    try {
        // 1. Create User with Email and Password in Firebase Authentication
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        createdAuthUser = userCredential.user;

        // Optionally update display name in Firebase Auth
        try {
            await createdAuthUser.updateProfile({ displayName: name });
        } catch (ignored) {}

        // 2. Save User Profile in Firestore
        // Under security rules, authenticated user can create doc with their own uid
        await db.collection("users").doc(createdAuthUser.uid).set({
            uid: createdAuthUser.uid,
            name: name,
            email: email,
            phone: phone,
            collegeId: collegeId,
            department: department,
            role: selectedRegisterRole,
            approvalStatus: "pending",
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        showRegisterMessage(
            "Account created successfully! Waiting for Admin approval before login.",
            "success"
        );

        // 3. Pending users should not remain logged in
        await auth.signOut();

        setTimeout(() => {
            window.location.href = "index.html";
        }, 1800);

    } catch (error) {
        console.error("Registration error:", error);

        // If Auth succeeded but Firestore failed, try to rollback the Auth user
        if (createdAuthUser) {
            try {
                await createdAuthUser.delete();
            } catch (delErr) {
                console.warn("Auth rollback note:", delErr);
            }
        }

        // If email was already registered (e.g. from previous failed Firestore attempt)
        if (error.code === "auth/email-already-in-use") {
            try {
                showRegisterMessage("Connecting to existing account...", "success");
                const signInResult = await auth.signInWithEmailAndPassword(email, password);
                const existingDoc = await db.collection("users").doc(signInResult.user.uid).get();

                if (!existingDoc.exists) {
                    // Orphaned auth user! Complete profile creation now
                    await db.collection("users").doc(signInResult.user.uid).set({
                        uid: signInResult.user.uid,
                        name: name,
                        email: email,
                        phone: phone,
                        collegeId: collegeId,
                        department: department,
                        role: selectedRegisterRole,
                        approvalStatus: "pending",
                        createdAt: firebase.firestore.FieldValue.serverTimestamp()
                    });

                    showRegisterMessage(
                        "Account profile completed! Waiting for Admin approval before login.",
                        "success"
                    );

                    await auth.signOut();
                    setTimeout(() => {
                        window.location.href = "index.html";
                    }, 1800);
                    return;
                } else {
                    await auth.signOut();
                }
            } catch (reErr) {
                console.warn("Orphaned account check note:", reErr);
            }
        }

        let message = "Unable to complete registration.";

        if (error.code === "auth/email-already-in-use") {
            message = "This email is already registered. Please go to Login or use Forgot Password.";
        } else if (error.code === "auth/invalid-email") {
            message = "The email address is not valid.";
        } else if (error.code === "auth/weak-password") {
            message = "Password is too weak. Please use at least 6 characters.";
        } else if (error.code === "permission-denied") {
            message = "Account creation not permitted by security rules. Please publish updated rules in Firebase Console.";
        } else if (error.code === "auth/network-request-failed") {
            message = "Network error. Please check your internet connection.";
        } else if (error.message) {
            message = error.message;
        }

        showRegisterMessage(message, "error");

    } finally {
        registrationSubmitting = false;
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = "Create Account";
        }
    }
}
const darkModeBtn = document.getElementById("darkModeBtn");

darkModeBtn.addEventListener("click", function () {
    document.body.classList.toggle("dark-mode");

    if (document.body.classList.contains("dark-mode")) {
        darkModeBtn.innerHTML = "☀️ Light Mode";
    } else {
        darkModeBtn.innerHTML = "🌙 Dark Mode";
    }
});