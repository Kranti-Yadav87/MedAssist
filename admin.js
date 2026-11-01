// ===============================================
// REC MedAssist - Administrator Command Center
// ===============================================

let currentAdmin = null;
let currentAdminData = null;

// State
let allAdminRequests = [];
let adminSearchQuery = "";
let adminStatusFilter = "all";

let allAdminUsers = [];
let adminUserRoleFilter = "all";

let audioAlarmEnabled = true;
let knownUrgentIds = new Set();
let isFirstLoad = true;

// ===============================================
// TOAST NOTIFICATIONS
// ===============================================

function showToast(title, message, type = "info", duration = 4500) {
    const container = document.getElementById("toastContainer");
    if (!container) {
        console.log(`[Toast ${type}] ${title}: ${message}`);
        return;
    }

    const toast = document.createElement("div");
    toast.className = `toast-item toast-${type}`;

    let iconSvg = '<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>';
    if (type === "success") {
        iconSvg = '<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>';
    } else if (type === "error") {
        iconSvg = '<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>';
    } else if (type === "warning") {
        iconSvg = '<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
    }

    toast.innerHTML = `
        ${iconSvg}
        <div class="toast-body">
            <div class="toast-title">${escapeHTML(title)}</div>
            <div class="toast-text">${escapeHTML(message)}</div>
        </div>
        <button type="button" class="toast-close" aria-label="Close" onclick="this.parentElement.remove()">×</button>
    `;

    container.appendChild(toast);

    requestAnimationFrame(() => {
        toast.classList.add("show");
    });

    const timer = setTimeout(() => {
        toast.classList.remove("show");
        setTimeout(() => toast.remove(), 350);
    }, duration);

    toast.addEventListener("mouseenter", () => clearTimeout(timer));
}

// ===============================================
// AUDIO EMERGENCY ALARM (Web Audio API)
// ===============================================

function initAudioSettings() {
    const saved = localStorage.getItem("medassist-audio-alarm");
    if (saved !== null) {
        audioAlarmEnabled = saved === "true";
    }
    updateAudioToggleButton();
}

function updateAudioToggleButton() {
    const btn = document.getElementById("audioAlarmToggle");
    if (!btn) return;
    btn.className = `audio-toggle-btn ${audioAlarmEnabled ? "active" : ""}`;
    btn.textContent = audioAlarmEnabled ? "🔔 Audio Alert: ON" : "🔕 Audio Alert: OFF";
}

function toggleAudioAlarm() {
    audioAlarmEnabled = !audioAlarmEnabled;
    localStorage.setItem("medassist-audio-alarm", String(audioAlarmEnabled));
    updateAudioToggleButton();
    if (audioAlarmEnabled) {
        playUrgentAlarm();
        showToast("Audio Alerts ON", "Audible siren active for incoming emergency requests.", "success");
    } else {
        showToast("Audio Alerts OFF", "Sound alerts muted.", "info");
    }
}

let alarmAudioCtx = null;

function getAlarmAudioContext() {
    if (!alarmAudioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
            alarmAudioCtx = new AudioContextClass();
        }
    }
    if (alarmAudioCtx && alarmAudioCtx.state === "suspended") {
        alarmAudioCtx.resume().catch(() => {});
    }
    return alarmAudioCtx;
}

function playUrgentAlarm() {
    if (!audioAlarmEnabled) return;
    try {
        const ctx = getAlarmAudioContext();
        if (!ctx) return;

        // 3-pulse clinical alert chime reusing single AudioContext
        [880, 1175, 880, 1175].forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sawtooth";
            osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.16);
            gain.gain.setValueAtTime(0.2, ctx.currentTime + idx * 0.16);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.16 + 0.14);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime + idx * 0.16);
            osc.stop(ctx.currentTime + idx * 0.16 + 0.14);
        });
    } catch (e) {
        // Audio playback restricted until user interaction
    }
}

// ===============================================
// ADMIN AUTH CHECK
// ===============================================

function initDemoAdminSession() {
    currentAdmin = {
        uid: "demo-admin-uid-rec",
        email: "yadavkranti921@gmail.com",
        displayName: "Kranti Yadav (Admin Coordinator)"
    };
    currentAdminData = {
        name: "Kranti Yadav (Admin Coordinator)",
        email: "yadavkranti921@gmail.com",
        role: "Admin",
        approvalStatus: "approved"
    };
    initAudioSettings();
    showToast("Admin Panel Ready", "Administrator demo session connected.", "success");
    loadRequests();
    loadUsers();
}

function initDemoStaffSession() {
    currentAdmin = {
        uid: "demo-staff-uid-rec",
        email: "staff@rec.ac.in",
        displayName: "Vinay Kumar (Staff)"
    };
    currentAdminData = {
        name: localStorage.getItem("medassist-user-name") || "Vinay Kumar (Staff)",
        email: "staff@rec.ac.in",
        role: "Staff",
        approvalStatus: "approved"
    };
    initAudioSettings();
    showToast("Staff Connected", "Staff Incident Responder session active.", "success");
    applyStaffView();
    loadRequests();
}

function applyStaffView() {
    const roleDisplay = document.getElementById("adminRoleDisplay");
    const roleSub = document.getElementById("adminRoleSubtitle");
    const brandTitle = document.getElementById("adminBrandTitle");
    const heroLabel = document.querySelector(".hero-label");
    const heroDesc = document.querySelector(".admin-heading p");
    const usersSec = document.getElementById("usersSection");
    const approvalsStat = document.querySelector(".stat-approvals");

    if (roleDisplay) roleDisplay.textContent = currentAdminData.name || "Staff Coordinator";
    if (roleSub) roleSub.textContent = "Incident Responder & Dispatch";
    if (brandTitle) brandTitle.textContent = "REC MedAssist Staff";
    if (heroLabel) heroLabel.textContent = "STAFF DISPATCH & INCIDENT COMMAND";
    if (heroDesc) heroDesc.textContent = "Real-time student emergency requests, quick status triage, and responder dispatch.";
    if (usersSec) usersSec.style.display = "none";
    if (approvalsStat) approvalsStat.style.display = "none";
}

auth.onAuthStateChanged(async (user) => {
    if (!user) {
        const storedRole = localStorage.getItem("medassist-user-role") || localStorage.getItem("medassist-demo-role");
        if (storedRole === "Admin") {
            initDemoAdminSession();
            return;
        } else if (storedRole === "Staff") {
            initDemoStaffSession();
            return;
        }
        window.location.href = "index.html";
        return;
    }

    try {
        currentAdmin = user;

        let adminDoc = await db.collection("users").doc(user.uid).get();
        const cleanPhone = (user.phoneNumber || localStorage.getItem("medassist-user-phone") || "").replace(/\D/g, "").slice(-10);
        const storedRole = localStorage.getItem("medassist-user-role") || localStorage.getItem("medassist-demo-role");
        const storedName = localStorage.getItem("medassist-user-name");
        const storedUserId = localStorage.getItem("medassist-user-id");

        const isAuthorizedAdmin = cleanPhone === "8787260787" || (user.email && (user.email.toLowerCase() === "yadavkranti921@gmail.com" || user.email.toLowerCase() === "admin.demo@rec.ac.in"));
        const isAuthorizedStaff = cleanPhone === "9453310413" || (user.email && (user.email.toLowerCase() === "staff.demo@rec.ac.in" || user.email.toLowerCase() === "staff@rec.ac.in")) || storedRole === "Staff";

        if (!adminDoc.exists) {
            if (isAuthorizedAdmin) {
                const defaultAdmin = {
                    name: storedName || "Kranti Yadav (Admin)",
                    email: user.email || "yadavkranti921@gmail.com",
                    phone: `+91${cleanPhone || "8787260787"}`,
                    role: "Admin",
                    approvalStatus: "approved",
                    uid: user.uid,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                };
                try {
                    await db.collection("users").doc(user.uid).set(defaultAdmin, { merge: true });
                } catch (e) {}
                currentAdminData = defaultAdmin;
            } else if (isAuthorizedStaff) {
                const defaultStaff = {
                    name: storedName || "Vinay Kumar (Staff)",
                    email: user.email || "staff@rec.ac.in",
                    phone: `+91${cleanPhone || "9453310413"}`,
                    role: "Staff",
                    collegeId: localStorage.getItem("medassist-user-college-id") || "STAFF042",
                    department: localStorage.getItem("medassist-user-department") || "Health Center",
                    approvalStatus: localStorage.getItem("medassist-approval-status") || "approved",
                    uid: user.uid,
                    linkedUid: storedUserId || user.uid,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                };
                try {
                    await db.collection("users").doc(user.uid).set(defaultStaff, { merge: true });
                } catch (e) {}
                currentAdminData = defaultStaff;
            } else {
                let foundUser = null;

                // 1. Check stored target user ID from login
                if (storedUserId && storedUserId !== user.uid) {
                    try {
                        const candidate = await db.collection("users").doc(storedUserId).get();
                        if (candidate.exists) foundUser = candidate.data();
                    } catch (e) {}
                }

                // 2. Check phone index
                if (!foundUser && cleanPhone) {
                    try {
                        const phoneIdx = await db.collection("phone_index").doc(cleanPhone).get();
                        if (phoneIdx.exists && phoneIdx.data().uid) {
                            const candidate = await db.collection("users").doc(phoneIdx.data().uid).get();
                            if (candidate.exists) foundUser = candidate.data();
                        }
                    } catch (e) {}
                }

                // 3. Direct phone query fallback
                if (!foundUser && cleanPhone) {
                    try {
                        const snap = await db.collection("users").where("phone", "in", [`+91${cleanPhone}`, cleanPhone]).get();
                        if (!snap.empty) {
                            foundUser = snap.docs[0].data();
                        }
                    } catch (e) {}
                }

                // 4. Client profile fallback from verified session
                if (!foundUser && storedName && (storedRole === "Admin" || storedRole === "Staff")) {
                    foundUser = {
                        uid: storedUserId || user.uid,
                        name: storedName,
                        role: storedRole,
                        collegeId: localStorage.getItem("medassist-user-college-id") || (storedRole === "Staff" ? "STAFF042" : "ADMIN001"),
                        department: localStorage.getItem("medassist-user-department") || (storedRole === "Staff" ? "Health Center" : "Medical Command"),
                        phone: `+91${cleanPhone || storedPhone}`,
                        bloodGroup: localStorage.getItem("medassist-user-blood-group") || "B+",
                        approvalStatus: localStorage.getItem("medassist-approval-status") || "approved"
                    };
                }

                if (foundUser) {
                    currentAdminData = foundUser;
                    try {
                        await db.collection("users").doc(user.uid).set({
                            ...foundUser,
                            uid: user.uid,
                            linkedUid: storedUserId || user.uid
                        }, { merge: true });
                    } catch (e) {}
                }

                if (!currentAdminData) {
                    if (storedRole === "Staff") {
                        initDemoStaffSession();
                        return;
                    }
                    await auth.signOut();
                    window.location.href = "index.html";
                    return;
                }
            }
        } else {
            currentAdminData = adminDoc.data();
        }

        if (currentAdminData.role !== "Admin" && currentAdminData.role !== "Staff") {
            showToast("Unauthorized", "Staff Coordinator or Administrator privileges required.", "error");
            await auth.signOut();
            setTimeout(() => { window.location.href = "index.html"; }, 1000);
            return;
        }

        if (currentAdminData.approvalStatus !== "approved") {
            showToast("Account Inactive", "Your account is not active or approved.", "error");
            await auth.signOut();
            setTimeout(() => { window.location.href = "index.html"; }, 1000);
            return;
        }

        initAudioSettings();
        if (currentAdminData.role === "Staff") {
            applyStaffView();
            loadRequests();
        } else {
            loadRequests();
            loadUsers();
        }

    } catch (error) {
        console.error("Admin authentication error:", error);
        const storedRole = localStorage.getItem("medassist-demo-role") || localStorage.getItem("medassist-user-role");
        if (
            storedRole === "Admin" ||
            (user && user.email === "yadavkranti921@gmail.com") ||
            (user && (user.phoneNumber || "").includes("8787260787"))
        ) {
            initDemoAdminSession();
            return;
        } else if (storedRole === "Staff") {
            initDemoStaffSession();
            return;
        }
        await auth.signOut();
        window.location.href = "index.html";
    }
});

// ===============================================
// LOAD MEDICAL REQUESTS
// ===============================================

function loadRequests() {
    db.collection("medical_requests")
        .orderBy("createdAt", "desc")
        .limit(200)
        .onSnapshot(
            (snapshot) => {
                let pending = 0;
                let active = 0;
                let resolved = 0;
                const requests = [];
                let hasNewUrgent = false;

                snapshot.forEach((doc) => {
                    const data = { id: doc.id, ...doc.data() };
                    requests.push(data);

                    const status = data.status || "pending";
                    if (status === "pending") pending++;
                    if (status === "accepted" || status === "in_progress") active++;
                    if (status === "resolved") resolved++;

                    // Check for new urgent requests
                    if (data.priority === "urgent" && status === "pending" && !knownUrgentIds.has(doc.id)) {
                        knownUrgentIds.add(doc.id);
                        if (!isFirstLoad) {
                            hasNewUrgent = true;
                            showToast(
                                "🚨 URGENT EMERGENCY ALERT",
                                `${data.userName || "Student"} raised ${data.requestType} at ${data.location || "campus"}.`,
                                "error",
                                8000
                            );
                        }
                    }
                });

                if (hasNewUrgent) {
                    playUrgentAlarm();
                }

                isFirstLoad = false;
                allAdminRequests = requests;

                updateText("pendingCount", pending);
                updateText("activeCount", active);
                updateText("resolvedCount", resolved);

                renderAdminRequests();
            },
            (error) => {
                console.error("Requests listener error:", error);
                const container = document.getElementById("requestsContainer");
                if (container) {
                    container.innerHTML = `
                        <div class="empty-state">
                            Unable to load medical requests. Please refresh.
                        </div>
                    `;
                }
            }
        );
}

// ===============================================
// SEARCH & FILTER REQUESTS
// ===============================================

function handleAdminSearch(query) {
    adminSearchQuery = (query || "").trim().toLowerCase();
    renderAdminRequests();
}

function filterAdminRequests(status, buttonEl) {
    adminStatusFilter = status;
    document.querySelectorAll("#requestsSection .filter-tab").forEach(tab => tab.classList.remove("active"));
    if (buttonEl) buttonEl.classList.add("active");
    renderAdminRequests();
}

function renderAdminRequests() {
    const container = document.getElementById("requestsContainer");
    if (!container) return;

    let filtered = allAdminRequests;

    // Filter by status tab
    if (adminStatusFilter === "urgent") {
        filtered = filtered.filter(r => r.priority === "urgent" && r.status !== "resolved");
    } else if (adminStatusFilter === "pending") {
        filtered = filtered.filter(r => (r.status || "pending") === "pending");
    } else if (adminStatusFilter === "active") {
        filtered = filtered.filter(r => r.status === "accepted" || r.status === "in_progress");
    } else if (adminStatusFilter === "resolved") {
        filtered = filtered.filter(r => r.status === "resolved");
    }

    // Filter by search query
    if (adminSearchQuery) {
        filtered = filtered.filter(r => {
            const str = [
                r.userName,
                r.collegeId,
                r.location,
                r.room,
                r.requestType,
                r.phone,
                r.bloodGroup
            ].filter(Boolean).join(" ").toLowerCase();
            return str.includes(adminSearchQuery);
        });
    }

    if (!filtered.length) {
        container.innerHTML = `
            <div class="empty-state">
                No matching medical requests found.
            </div>
        `;
        return;
    }

    container.innerHTML = filtered.map(r => createRequestCard(r.id, r)).join("");
}

// ===============================================
// CREATE REQUEST CARD
// ===============================================

function createRequestCard(id, data) {
    const isUrgent = data.priority === "urgent";
    const status = data.status || "pending";

    const date = data.createdAt && data.createdAt.toDate
        ? data.createdAt.toDate().toLocaleString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        })
        : "Just now";

    const cleanPhone = (data.phone || "").replace(/\D/g, "").slice(-10);

    // Patient Medical ID badges
    const healthBadgesHTML = (data.bloodGroup || data.allergies || data.emergencyContact)
        ? `
            <div style="display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px; margin-bottom: 6px;">
                ${data.bloodGroup ? `<span class="health-profile-badge">🩸 Blood: ${escapeHTML(data.bloodGroup)}</span>` : ""}
                ${data.allergies ? `<span class="health-profile-badge" style="background:var(--danger-light);color:var(--danger);">⚠️ Allergy: ${escapeHTML(data.allergies)}</span>` : ""}
                ${data.emergencyContact ? `<span class="health-profile-badge" style="background:var(--warning-light);color:var(--warning-dark);">📞 Kin: ${escapeHTML(data.emergencyContact)}</span>` : ""}
            </div>
        `
        : "";

    // Communication links
    const senderTitle = (currentAdminData && currentAdminData.role === "Staff") ? "Staff Coordinator" : "Medical Command Admin";
    const contactLinksHTML = cleanPhone
        ? `
            <div class="contact-links">
                <a href="tel:+91${cleanPhone}" class="btn-contact-action btn-call" title="Direct Phone Call">
                    <svg aria-hidden="true" style="width:14px;height:14px;"><use href="#icon-phone"></use></svg>
                    Call Student
                </a>
                <a
                    href="https://wa.me/91${cleanPhone}?text=${encodeURIComponent(`Hello ${data.userName || 'Student'}, this is REC MedAssist ${senderTitle} regarding your ${data.requestType || 'medical request'}.`)}"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="btn-contact-action btn-whatsapp"
                    title="Send WhatsApp Message"
                >
                    💬 WhatsApp
                </a>
            </div>
        `
        : "";

    const livePulse = `<span class="live-pulse ${status === 'resolved' ? 'resolved' : (isUrgent ? 'urgent' : '')}"></span>`;

    return `
        <div class="admin-card ${isUrgent ? 'urgent' : ''}">

            <div class="admin-card-header">
                <div>
                    <h3>${escapeHTML(data.requestType || "Medical Assistance")}</h3>
                    <span class="status-badge ${escapeHTML(status)}">
                        ${livePulse}
                        ${escapeHTML(formatStatus(status))}
                    </span>
                </div>

                ${isUrgent ? '<strong class="urgent-label">🚨 URGENT</strong>' : ''}
            </div>

            <div class="admin-card-body">
                <p><strong>Student:</strong> ${escapeHTML(data.userName || "Unknown")}</p>
                <p><strong>College ID:</strong> ${escapeHTML(data.collegeId || "-")}</p>
                <p><strong>Contact:</strong> ${escapeHTML(data.phone || "-")}</p>
                <p><strong>Location:</strong> ${escapeHTML(data.location || "-")} • ${escapeHTML(data.room || "")}</p>
                <p><strong>Description:</strong> ${escapeHTML(data.description || "-")}</p>
                <p class="request-time">${escapeHTML(date)}</p>

                ${healthBadgesHTML}
                ${contactLinksHTML}
            </div>

            <div class="admin-actions">
                <button type="button" onclick="openAdminAiInsight('${id}')" class="admin-btn btn-ai-insight" title="View Gemini AI Clinical Assessment & Responder Kit">
                    ✨ AI Insight
                </button>

                ${status === "pending" ? `
                    <button onclick="updateRequest('${id}', 'accepted')" class="admin-btn accept-btn">
                        Accept & Dispatch
                    </button>
                    <button onclick="updateRequest('${id}', 'in_progress')" class="admin-btn">
                        In Progress
                    </button>
                ` : ""}

                ${status === "accepted" ? `
                    <button onclick="updateRequest('${id}', 'in_progress')" class="admin-btn">
                        Mark En Route / In Progress
                    </button>
                ` : ""}

                ${status !== "resolved" ? `
                    <button onclick="updateRequest('${id}', 'resolved')" class="admin-btn success resolve-btn">
                        ✔ Mark Resolved
                    </button>
                ` : `
                    <span style="font-size: 12px; color: var(--success); font-weight: 700;">Case Resolved</span>
                `}
            </div>

        </div>
    `;
}

// ===============================================
// UPDATE REQUEST STATUS
// ===============================================

async function updateRequest(requestId, status) {
    try {
        await db.collection("medical_requests").doc(requestId).update({
            status,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedBy: currentAdmin.uid
        });

        showToast("Status Updated", `Request marked as "${formatStatus(status)}".`, "success");

    } catch (error) {
        console.error("Update request error:", error);
        showToast("Update Failed", "Unable to update request status.", "error");
    }
}

// ===============================================
// EXPORT REQUESTS TO CSV
// ===============================================

function exportRequestsToCSV() {
    if (!allAdminRequests.length) {
        showToast("No Data", "There are no medical requests to export.", "warning");
        return;
    }

    const headers = [
        "Request ID",
        "Timestamp",
        "Student Name",
        "College ID",
        "Phone",
        "Role",
        "Blood Group",
        "Allergies",
        "Emergency Kin",
        "Service",
        "Location",
        "Room/Area",
        "Priority",
        "Status",
        "Description"
    ];

    const rows = allAdminRequests.map(r => {
        const date = r.createdAt && r.createdAt.toDate ? r.createdAt.toDate().toISOString() : "";
        return [
            r.id,
            date,
            r.userName || "",
            r.collegeId || "",
            r.phone || "",
            r.role || "",
            r.bloodGroup || "",
            r.allergies || "",
            r.emergencyContact || "",
            r.requestType || "",
            r.location || "",
            r.room || "",
            r.priority || "normal",
            r.status || "pending",
            (r.description || "").replace(/"/g, '""')
        ].map(val => `"${val}"`).join(",");
    });

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    const now = new Date().toISOString().slice(0, 10);
    link.setAttribute("download", `REC_MedAssist_Incidents_${now}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast("Export Complete", `Exported ${allAdminRequests.length} incident records to CSV.`, "success");
}

// ===============================================
// LOAD PENDING USERS
// ===============================================

function loadUsers() {
    if (!currentAdminData || currentAdminData.role !== "Admin") {
        return;
    }
    db.collection("users")
        .where("approvalStatus", "==", "pending")
        .limit(100)
        .onSnapshot(
            (snapshot) => {
                const users = [];
                snapshot.forEach((doc) => {
                    users.push({ id: doc.id, ...doc.data() });
                });

                allAdminUsers = users;
                updateText("userCount", snapshot.size);
                renderAdminUsers();
            },
            (error) => {
                console.error("Users listener error:", error);
            }
        );
}

function filterAdminUsers(role, buttonEl) {
    adminUserRoleFilter = role;
    document.querySelectorAll("#usersSection .filter-tab").forEach(tab => tab.classList.remove("active"));
    if (buttonEl) buttonEl.classList.add("active");
    renderAdminUsers();
}

function renderAdminUsers() {
    const container = document.getElementById("usersContainer");
    if (!container) return;

    let filtered = allAdminUsers;
    if (adminUserRoleFilter !== "all") {
        filtered = filtered.filter(u => u.role === adminUserRoleFilter);
    }

    if (!filtered.length) {
        container.innerHTML = `
            <div class="empty-state">
                No pending user approvals in this category.
            </div>
        `;
        return;
    }

    container.innerHTML = filtered.map(u => createUserCard(u.id, u)).join("");
}

// ===============================================
// USER CARD
// ===============================================

function createUserCard(id, data) {
    const cleanPhone = (data.phone || "").replace(/\D/g, "").slice(-10);
    const role = data.role || "Student";
    const roleLabel = role === "MedicalOfficer" ? "🩺 Medical Officer (Doctor)" : (role === "Staff" ? "🛡️ Staff Coordinator" : (data.isFresher ? "🎓 1st Year Student (Fresher)" : "🎓 Student"));
    const idLabel = role === "MedicalOfficer" ? "Medical License / Reg. No." : (role === "Staff" ? "Employee ID" : "Roll Number");
    const isRollPending = data.rollNumber === "PENDING_1ST_YEAR" || (!data.rollNumber && data.admissionNumber);

    return `
        <div class="admin-card">

            <div class="admin-card-header">
                <div>
                    <h3>${escapeHTML(data.name || "Unknown User")}</h3>
                    <div style="display: flex; gap: 6px; flex-wrap: wrap; margin-top: 4px;">
                        <span class="status-badge ${role === 'MedicalOfficer' ? 'resolved' : 'pending'}">
                            ${escapeHTML(roleLabel)}
                        </span>
                        ${data.year ? `<span class="status-badge" style="background: rgba(139, 92, 246, 0.12); color: #7c3aed;">${escapeHTML(data.year)}</span>` : ""}
                        ${data.authProvider === 'google.com' ? `<span class="status-badge" style="background: rgba(66, 133, 244, 0.1); color: #2563eb;">Google Verified</span>` : ""}
                    </div>
                </div>
            </div>

            <div class="admin-card-body">
                ${data.collegeName ? `<p><strong>College / Campus:</strong> 🏛️ ${escapeHTML(data.collegeName)}</p>` : ""}
                ${data.admissionNumber ? `<p><strong>Admission / App No:</strong> <span style="font-weight:700; color:var(--primary); font-family:monospace; font-size:13.5px;">${escapeHTML(data.admissionNumber)}</span></p>` : ""}
                <p>
                    <strong>${idLabel}:</strong> 
                    ${isRollPending 
                        ? `<span style="color:#d97706; font-weight:600;">⚠️ Not Issued Yet (1st Year - Match via Admission No.)</span>` 
                        : escapeHTML(data.collegeId || data.rollNumber || "-")}
                </p>
                <p><strong>Department / Branch:</strong> ${escapeHTML(data.department || "-")}</p>
                ${data.residenceType ? `<p><strong>Residence:</strong> ${data.residenceType === 'hostel' ? '🏠 Hosteler (' + escapeHTML(data.hostelDetails || '-') + ')' : '🚶 Day Scholar'}</p>` : ""}
                <p><strong>Email:</strong> ${escapeHTML(data.email || "-")}</p>
                <p><strong>Phone:</strong> ${escapeHTML(data.phone || "-")}</p>
                ${data.bloodGroup ? `<p><strong>Blood Group:</strong> 🩸 ${escapeHTML(data.bloodGroup)}</p>` : ""}
                ${data.emergencyContactPhone ? `<p><strong>Emergency Kin:</strong> 📞 ${escapeHTML(data.emergencyContactPhone)}</p>` : ""}

                ${cleanPhone ? `
                    <div class="contact-links">
                        <a href="tel:+91${cleanPhone}" class="btn-contact-action btn-call">📞 Call User</a>
                    </div>
                ` : ""}
            </div>

            <div class="admin-actions">
                <button onclick="approveUser('${id}')" class="admin-btn success">
                    ✔ Approve Account
                </button>
                <button onclick="rejectUser('${id}')" class="admin-btn danger">
                    ✕ Reject
                </button>
            </div>

        </div>
    `;
}

// ===============================================
// APPROVE USER
// ===============================================

async function approveUser(userId) {
    try {
        let uData = null;
        try {
            const userDoc = await db.collection("users").doc(userId).get();
            if (userDoc.exists) uData = userDoc.data();
        } catch (e) {}

        await db.collection("users").doc(userId).update({
            approvalStatus: "approved",
            approvedAt: firebase.firestore.FieldValue.serverTimestamp(),
            approvedBy: currentAdmin.uid
        });

        // Also sync phone_index so OTP verification immediately reflects approval
        const phone = (uData?.phone || "").replace(/\D/g, "").slice(-10);
        if (phone) {
            await db.collection("phone_index").doc(phone).set({
                approvalStatus: "approved",
                approvedAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true }).catch(() => {});
        }

        // If user has a linked phone auth UID document, ensure it is also approved
        if (uData?.linkedUid && uData.linkedUid !== userId) {
            await db.collection("users").doc(uData.linkedUid).update({
                approvalStatus: "approved",
                approvedAt: firebase.firestore.FieldValue.serverTimestamp()
            }).catch(() => {});
        }

        showToast("Account Approved", "User account has been approved.", "success");

    } catch (error) {
        console.error("Approve user error:", error);
        showToast("Approval Failed", "Unable to approve user.", "error");
    }
}

// ===============================================
// REJECT USER & CONFIRMATION MODAL
// ===============================================

function showAdminConfirmModal({ title, message, confirmText = "Confirm", confirmType = "danger", onConfirm }) {
    const existing = document.getElementById("confirmActionModal");
    if (existing) existing.remove();

    const overlay = document.createElement("div");
    overlay.id = "confirmActionModal";
    overlay.className = "confirm-modal-overlay active";
    overlay.innerHTML = `
        <div class="confirm-modal-card" role="dialog" aria-modal="true" aria-labelledby="confirmModalTitle">
            <div class="confirm-modal-header">
                <div class="confirm-modal-icon ${confirmType}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v5M12 17h.01"/><path d="M12 3l10 18H2L12 3z"/></svg>
                </div>
                <h3 id="confirmModalTitle">${escapeHTML(title)}</h3>
            </div>
            <p class="confirm-modal-msg">${escapeHTML(message)}</p>
            <div class="confirm-modal-actions">
                <button type="button" class="btn-modal-cancel" id="confirmModalCancelBtn">Cancel</button>
                <button type="button" class="btn-modal-action ${confirmType}" id="confirmModalConfirmBtn">${escapeHTML(confirmText)}</button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    const close = () => { overlay.remove(); };
    overlay.querySelector("#confirmModalCancelBtn").onclick = close;
    overlay.onclick = (e) => { if (e.target === overlay) close(); };
    overlay.querySelector("#confirmModalConfirmBtn").onclick = () => {
        close();
        if (typeof onConfirm === "function") onConfirm();
    };
}

async function rejectUser(userId) {
    showAdminConfirmModal({
        title: "Reject User Registration",
        message: "Are you sure you want to decline this registration request? The user will be unable to access the portal.",
        confirmText: "Yes, Reject Account",
        confirmType: "danger",
        onConfirm: async () => {
            try {
                let uData = null;
                try {
                    const userDoc = await db.collection("users").doc(userId).get();
                    if (userDoc.exists) uData = userDoc.data();
                } catch (e) {}

                await db.collection("users").doc(userId).update({
                    approvalStatus: "rejected",
                    rejectedAt: firebase.firestore.FieldValue.serverTimestamp(),
                    rejectedBy: currentAdmin.uid
                });

                const phone = (uData?.phone || "").replace(/\D/g, "").slice(-10);
                if (phone) {
                    await db.collection("phone_index").doc(phone).set({
                        approvalStatus: "rejected",
                        rejectedAt: firebase.firestore.FieldValue.serverTimestamp()
                    }, { merge: true }).catch(() => {});
                }

                showToast("Account Rejected", "Registration was marked as rejected.", "warning");

            } catch (error) {
                console.error("Reject user error:", error);
                showToast("Rejection Failed", "Unable to reject user.", "error");
            }
        }
    });
}

// ===============================================
// DARK MODE TOGGLE
// ===============================================

function initTheme() {
    const saved = localStorage.getItem("medassist-theme");
    if (saved === "dark" || saved === "light") {
        document.documentElement.setAttribute("data-theme", saved);
    }
}

function toggleTheme() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const next = isDark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("medassist-theme", next);
}

document.addEventListener("DOMContentLoaded", () => {
    initTheme();

    document.querySelectorAll(".bottom-nav-item[href]").forEach((link) => {
        link.addEventListener("click", () => {
            document.querySelectorAll(".bottom-nav-item").forEach(item => item.classList.remove("active"));
            link.classList.add("active");
        });
    });
});

// ===============================================
// LOGOUT ADMIN
// ===============================================

async function logoutAdmin() {
    try {
        const keysToRemove = [
            "medassist-user-id",
            "medassist-session-uid",
            "medassist-demo-role",
            "medassist-user-role",
            "medassist-demo-name",
            "medassist-user-name",
            "medassist-user-phone",
            "medassist-user-college-id",
            "medassist-user-department",
            "medassist-user-blood-group",
            "medassist-approval-status",
            "medassist-is-demo"
        ];
        keysToRemove.forEach((key) => localStorage.removeItem(key));
        sessionStorage.clear();
        await auth.signOut();
    } catch (error) {
        console.error("Admin logout error:", error);
    } finally {
        window.location.href = "index.html";
    }
}

// ===============================================
// HELPERS
// ===============================================

function updateText(elementId, value) {
    const element = document.getElementById(elementId);
    if (element) {
        element.textContent = value;
    }
}

function formatStatus(status) {
    const map = {
        pending: "Pending Response",
        accepted: "Accepted / Responder Assigned",
        in_progress: "Responder En Route",
        resolved: "Case Resolved",
        cancelled: "Cancelled by User"
    };
    return map[status] || status;
}

function escapeHTML(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// ========================================
// PWA DOWNLOAD & FOOTER MODALS HANDLER
// ========================================

let deferredInstallPrompt = null;

window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
});

function openDownloadModal() {
    const modal = document.getElementById("downloadModal");
    if (modal) {
        modal.classList.add("active");
    }
}

function closeDownloadModal() {
    const modal = document.getElementById("downloadModal");
    if (modal) {
        modal.classList.remove("active");
    }
}

async function triggerPwaInstall() {
    if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const { outcome } = await deferredInstallPrompt.userChoice;
        console.log("PWA install outcome:", outcome);
        deferredInstallPrompt = null;
        closeDownloadModal();
    } else {
        alert("To install REC MedAssist on your device:\n\n• Android: Tap ⋮ in Chrome menu and tap 'Install app' or 'Add to Home screen'.\n• iPhone/iPad: Tap the Share button (⎋) in Safari and tap 'Add to Home Screen' (➕).\n• Desktop: Click the Install icon in the browser address bar.");
    }
}

function openPrivacyModal() {
    const modal = document.getElementById("privacyModal");
    if (modal) {
        modal.classList.add("active");
    }
}

function closePrivacyModal() {
    const modal = document.getElementById("privacyModal");
    if (modal) {
        modal.classList.remove("active");
    }
}

function openTermsModal() {
    const modal = document.getElementById("termsModal");
    if (modal) {
        modal.classList.add("active");
    }
}

function closeTermsModal() {
    const modal = document.getElementById("termsModal");
    if (modal) {
        modal.classList.remove("active");
    }
}

// ===============================================
// GEMINI AI COMMAND CENTER INTELLIGENCE
// ===============================================

async function openAdminAiInsight(requestId) {
    const request = allAdminRequests.find(r => r.id === requestId);
    if (!request) return;

    const modal = document.getElementById("adminAiModal");
    const title = document.getElementById("adminAiModalTitle");
    const body = document.getElementById("adminAiModalBody");
    const actionBtn = document.getElementById("adminAiModalActionBtn");

    if (!modal || !body) return;

    if (title) title.textContent = `Incident AI Triage: ${request.requestType || 'Assistance'}`;
    
    body.innerHTML = `
        <div style="text-align: center; padding: 24px;">
            <div style="font-size: 28px; animation: spin 1.5s linear infinite; display: inline-block;">✨</div>
            <h3 style="font-size: 15px; margin: 12px 0 4px 0;">Google Gemini AI analyzing incident & vitals...</h3>
            <p class="muted" style="font-size: 13px;">Formulating clinical triage, recommended dispensary kit, and scene instructions.</p>
        </div>
    `;

    if (actionBtn) actionBtn.style.display = "none";
    modal.classList.add("active");

    try {
        const insight = await GeminiService.generateAdminIncidentInsight(request);
        
        let kitList = (insight.recommendedKit || []).map(k => `<li style="margin-bottom: 4px;">🎒 <strong>${escapeHTML(k)}</strong></li>`).join("");
        let actionList = (insight.actionPlan || []).map(a => `<li style="margin-bottom: 4px;">👉 ${escapeHTML(a)}</li>`).join("");

        body.innerHTML = `
            <div style="display: flex; flex-direction: column; gap: 14px;">
                <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border); padding-bottom: 10px;">
                    <div>
                        <strong style="font-size: 15px;">${escapeHTML(request.userName || "Student")}</strong>
                        <span class="muted" style="font-size: 13px;">(${escapeHTML(request.location || "Campus")} • ${escapeHTML(request.room || "")})</span>
                    </div>
                    <span class="triage-severity ${insight.triageLevel === 'Immediate SOS' || insight.triageLevel === 'Urgent' ? 'severity-emergency' : 'severity-mild'}">
                        ● ${escapeHTML(insight.triageLevel || "Standard")}
                    </span>
                </div>

                <div style="background: var(--background); border: 1px solid var(--border); border-radius: var(--radius-md); padding: 12px;">
                    <span class="muted" style="font-size: 12px; font-weight: 700; text-transform: uppercase;">Reported Condition:</span>
                    <p style="margin: 4px 0 0 0; font-size: 13.5px;">${escapeHTML(request.description || "No description provided.")}</p>
                </div>

                <div>
                    <h4 style="font-size: 13.5px; margin-bottom: 6px; color: var(--primary);">🎒 Recommended Equipment / First-Aid Kit to Bring:</h4>
                    <ul style="padding-left: 20px; font-size: 13px; line-height: 1.5; margin: 0;">
                        ${kitList}
                    </ul>
                </div>

                <div>
                    <h4 style="font-size: 13.5px; margin-bottom: 6px; color: var(--text);">📋 Responder Protocol on Scene:</h4>
                    <ol style="padding-left: 20px; font-size: 13px; line-height: 1.5; margin: 0;">
                        ${actionList}
                    </ol>
                </div>

                <div style="background: var(--warning-light); color: var(--warning-dark); border-radius: var(--radius-md); padding: 10px 12px; font-size: 12.5px;">
                    ⚠️ <strong>Escalation Protocol:</strong> ${escapeHTML(insight.escalationAdvice || "Escalate to 108 if condition deteriorates.")}
                </div>
            </div>
        `;

        if (actionBtn && (request.status === "pending" || !request.status)) {
            actionBtn.style.display = "inline-block";
            actionBtn.textContent = "Accept & Dispatch Responder";
            actionBtn.onclick = () => {
                updateRequest(requestId, "accepted");
                closeAdminAiModal();
            };
        }
    } catch (err) {
        body.innerHTML = `
            <div style="text-align: center; padding: 20px;">
                <p style="color: var(--danger);">Unable to generate AI incident insight at this moment.</p>
                <p class="muted" style="font-size: 13px;">Follow standard REC campus first aid protocol.</p>
            </div>
        `;
    }
}

async function openAdminAiShiftReport() {
    const modal = document.getElementById("adminAiModal");
    const title = document.getElementById("adminAiModalTitle");
    const body = document.getElementById("adminAiModalBody");
    const actionBtn = document.getElementById("adminAiModalActionBtn");

    if (!modal || !body) return;

    if (title) title.textContent = "Executive Campus Incident Shift Briefing";
    if (actionBtn) actionBtn.style.display = "none";

    body.innerHTML = `
        <div style="text-align: center; padding: 24px;">
            <div style="font-size: 28px; animation: spin 1.5s linear infinite; display: inline-block;">✨</div>
            <h3 style="font-size: 15px; margin: 12px 0 4px 0;">Google Gemini AI compiling campus shift report...</h3>
            <p class="muted" style="font-size: 13px;">Analyzing all incident tickets, college hotspots, and priority cases.</p>
        </div>
    `;

    modal.classList.add("active");

    try {
        const report = await GeminiService.generateCampusShiftSummary(allAdminRequests);
        body.innerHTML = `
            <div class="ai-shift-report-content" style="font-size: 13.5px; line-height: 1.6; color: var(--text);">
                ${formatAdminAiMarkdown(report)}
            </div>
            <div style="margin-top: 14px; padding-top: 10px; border-top: 1px solid var(--border); font-size: 11.5px; color: var(--text-muted);">
                Generated by Google Gemini AI • REC MedAssist Command Center
            </div>
        `;
    } catch (err) {
        body.innerHTML = `<p style="color:var(--danger);">Failed to compile incident shift briefing.</p>`;
    }
}

function closeAdminAiModal() {
    const modal = document.getElementById("adminAiModal");
    if (modal) modal.classList.remove("active");
}

function formatAdminAiMarkdown(text) {
    if (!text) return "";
    let formatted = escapeHTML(text);
    formatted = formatted.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    formatted = formatted.replace(/### (.*?)\n/g, "<h3 style='font-size:15px;margin:12px 0 4px 0;color:var(--primary);'>$1</h3>");
    formatted = formatted.replace(/## (.*?)\n/g, "<h2 style='font-size:16px;margin:14px 0 6px 0;color:var(--primary);'>$1</h2>");
    formatted = formatted.replace(/^\s*[\-\*]\s+(.+)$/gm, "<li>$1</li>");
    formatted = formatted.replace(/(<li>.*<\/li>)/gs, "<ul style='padding-left:20px;margin:4px 0;'>$1</ul>");
    formatted = formatted.replace(/\n\n/g, "<br><br>").replace(/\n/g, "<br>");
    return formatted;
}