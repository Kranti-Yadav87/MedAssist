// ===============================================
// REC MedAssist - Medical Officer Portal
// Clinical Triage, Prescriptions & Medical History
// ===============================================

let currentMoUser = null;
let currentMoData = null;
let allMoRequests = [];
let allStudentProfiles = [];
let moQueueFilter = "all";
let moSearchQuery = "";
let studentSearchQuery = "";
let moAudioAlarmActive = true;
let audioContext = null;

// ===============================================
// AUDIO ALERT FOR INCOMING CLINICAL EMERGENCIES
// ===============================================

function initMoAudio() {
    const saved = localStorage.getItem("rec_mo_audio_alarm");
    moAudioAlarmActive = saved !== "false";
    updateMoAudioButton();
}

function updateMoAudioButton() {
    const btn = document.getElementById("moAudioAlarmToggle");
    if (!btn) return;
    if (moAudioAlarmActive) {
        btn.classList.add("active");
        btn.textContent = "🔔 Audio Alert: ON";
    } else {
        btn.classList.remove("active");
        btn.textContent = "🔕 Audio Alert: MUTED";
    }
}

function toggleMoAudioAlarm() {
    moAudioAlarmActive = !moAudioAlarmActive;
    localStorage.setItem("rec_mo_audio_alarm", moAudioAlarmActive ? "true" : "false");
    updateMoAudioButton();
    showToast("Audio Alert", moAudioAlarmActive ? "Emergency sound alerts enabled." : "Emergency sound alerts muted.", "info");
}

function playMoEmergencyChime() {
    if (!moAudioAlarmActive) return;
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioContext) audioContext = new AudioCtx();
        if (audioContext.state === "suspended") {
            audioContext.resume();
        }

        const now = audioContext.currentTime;
        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(880, now); // A5 note
        osc.frequency.exponentialRampToValueAtTime(587.33, now + 0.3); // D5 note

        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

        osc.connect(gain);
        gain.connect(audioContext.destination);

        osc.start(now);
        osc.stop(now + 0.35);
    } catch (e) {
        // Audio policy or silent
    }
}

// ===============================================
// AUTHENTICATION & DEMO SESSIONS
// ===============================================

function initDemoMedicalOfficerSession() {
    currentMoUser = {
        uid: "demo-mo-uid-7052183114",
        phoneNumber: "+917052183114",
        displayName: "Dr. S. K. Sharma"
    };

    currentMoData = {
        name: "Dr. S. K. Sharma",
        phone: "+917052183114",
        role: "MedicalOfficer",
        department: "Campus Health Centre",
        collegeId: "MCI-UP-48201",
        approvalStatus: "approved"
    };

    updateDoctorBadge();
    initMoAudio();
    showToast("Medical Officer Connected", "Dr. S. K. Sharma (CMO) session active.", "success");
    loadMoQueue();
    loadStudentMedicalProfiles();
}

function updateDoctorBadge() {
    const nameEl = document.getElementById("moDoctorName");
    const licEl = document.getElementById("moDoctorLicense");
    if (nameEl && currentMoData) {
        nameEl.textContent = currentMoData.name || "Dr. S. K. Sharma";
    }
    if (licEl && currentMoData) {
        licEl.textContent = `Medical Officer • Reg. ${currentMoData.collegeId || 'MCI-UP-48201'}`;
    }
}

auth.onAuthStateChanged(async (user) => {
    if (!user) {
        const storedRole = localStorage.getItem("medassist-user-role") || localStorage.getItem("medassist-demo-role");
        const storedPhone = (localStorage.getItem("medassist-user-phone") || "").replace(/\D/g, "");

        if (storedRole === "MedicalOfficer" || storedPhone === "7052183114") {
            initDemoMedicalOfficerSession();
            return;
        }

        window.location.href = "index.html";
        return;
    }

    try {
        currentMoUser = user;
        const cleanPhone = (user.phoneNumber || localStorage.getItem("medassist-user-phone") || "").replace(/\D/g, "").slice(-10);

        let userDoc = await db.collection("users").doc(user.uid).get();

        if (!userDoc.exists && cleanPhone === "7052183114") {
            const defaultMo = {
                name: "Dr. S. K. Sharma",
                email: user.email || "cmo@rec.ac.in",
                phone: `+917052183114`,
                role: "MedicalOfficer",
                department: "Health Centre & Dispensary",
                collegeId: "MCI-UP-48201",
                approvalStatus: "approved",
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            };
            try {
                await db.collection("users").doc(user.uid).set(defaultMo, { merge: true });
            } catch (e) {}
            currentMoData = defaultMo;
        } else if (userDoc.exists) {
            currentMoData = userDoc.data();
        } else {
            initDemoMedicalOfficerSession();
            return;
        }

        // Verify role authorization
        if (currentMoData.role !== "MedicalOfficer" && currentMoData.role !== "Admin") {
            showToast("Access Denied", "Your account is not authorized as a Medical Officer.", "error");
            setTimeout(() => {
                window.location.href = "dashboard.html";
            }, 1800);
            return;
        }

        if (currentMoData.approvalStatus !== "approved") {
            showToast("Pending Approval", "Your Medical Officer account is awaiting Admin approval.", "error");
            setTimeout(() => {
                window.location.href = "index.html";
            }, 1800);
            return;
        }

        updateDoctorBadge();
        initMoAudio();
        showToast("Clinical Portal Ready", `Welcome, ${currentMoData.name || "Doctor"}.`, "success");
        loadMoQueue();
        loadStudentMedicalProfiles();

    } catch (err) {
        console.error("MO Auth initialization error:", err);
        initDemoMedicalOfficerSession();
    }
});

function logoutMedicalOfficer() {
    try {
        auth.signOut();
    } catch (e) {}
    localStorage.removeItem("medassist-user-role");
    localStorage.removeItem("medassist-demo-role");
    localStorage.removeItem("medassist-user-phone");
    localStorage.removeItem("medassist-user-name");
    window.location.href = "index.html";
}

// ===============================================
// CLINICAL REVIEW QUEUE LISTENER & METRICS
// ===============================================

function loadMoQueue() {
    const container = document.getElementById("moQueueContainer");
    if (!container) return;

    db.collection("medical_requests")
        .orderBy("createdAt", "desc")
        .limit(200)
        .onSnapshot(
            (snapshot) => {
                if (snapshot.empty) {
                    allMoRequests = [];
                    updateMoStats();
                    renderMoQueue();
                    return;
                }

                let newUrgentCount = 0;
                const requests = [];

                snapshot.forEach((doc) => {
                    const data = doc.data() || {};
                    requests.push({ id: doc.id, ...data });

                    const status = data.status || "pending";
                    if (data.priority === "urgent" && (status === "pending" || status === "pending_mo_review")) {
                        newUrgentCount++;
                    }
                });

                // Trigger chime if there are new urgent pending clinical requests
                if (newUrgentCount > 0 && requests.length > allMoRequests.length) {
                    playMoEmergencyChime();
                }

                allMoRequests = requests;
                updateMoStats();
                renderMoQueue();
            },
            (err) => {
                console.error("Clinical queue listener error:", err);
                container.innerHTML = `
                    <div class="empty-state">
                        Unable to load clinical review queue. Please check network.
                    </div>
                `;
            }
        );
}

function updateMoStats() {
    let pendingCount = 0;
    let urgentCount = 0;
    let approvedCount = 0;
    let needInfoCount = 0;
    let rejectedCount = 0;

    allMoRequests.forEach((req) => {
        const s = req.status || "pending";
        if (s === "pending" || s === "pending_mo_review") {
            pendingCount++;
        }
        if (req.priority === "urgent") {
            urgentCount++;
        }
        if (s === "mo_approved" || req.moDecision === "approved") {
            approvedCount++;
        }
        if (s === "need_info" || req.moDecision === "need_info") {
            needInfoCount++;
        }
        if (s === "mo_rejected" || req.moDecision === "rejected") {
            rejectedCount++;
        }
    });

    const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    };

    setVal("statPendingMo", pendingCount);
    setVal("statUrgentMo", urgentCount);
    setVal("statApprovedMo", approvedCount);
    setVal("statNeedInfoMo", needInfoCount);

    setVal("countAllMo", allMoRequests.length);
    setVal("countUrgentMo", urgentCount);
    setVal("countPendingMo", pendingCount);
    setVal("countNeedInfoMo", needInfoCount);
    setVal("countApprovedMo", approvedCount);
    setVal("countRejectedMo", rejectedCount);
}

function filterMoQueue(filterKey, buttonEl) {
    moQueueFilter = filterKey;

    document.querySelectorAll("#clinicalQueueSection .filter-tab").forEach((btn) => {
        btn.classList.remove("active");
    });

    if (buttonEl) {
        buttonEl.classList.add("active");
    } else {
        const targetBtn = document.querySelector(`#clinicalQueueSection .filter-tab[data-filter="${filterKey}"]`);
        if (targetBtn) targetBtn.classList.add("active");
    }

    renderMoQueue();
}

function handleMoSearch(query) {
    moSearchQuery = (query || "").trim().toLowerCase();
    renderMoQueue();
}

// Keyboard shortcut '/' to search
document.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement.tagName !== "INPUT" && document.activeElement.tagName !== "TEXTAREA") {
        e.preventDefault();
        const searchInput = document.getElementById("moSearchInput");
        if (searchInput) searchInput.focus();
    }
});

// ===============================================
// RENDER CLINICAL QUEUE CARDS
// ===============================================

function renderMoQueue() {
    const container = document.getElementById("moQueueContainer");
    if (!container) return;

    let filtered = allMoRequests.filter((req) => {
        const s = req.status || "pending";

        // Tab filter
        if (moQueueFilter === "urgent") {
            if (req.priority !== "urgent") return false;
        } else if (moQueueFilter === "pending_mo_review") {
            if (s !== "pending" && s !== "pending_mo_review") return false;
        } else if (moQueueFilter === "need_info") {
            if (s !== "need_info" && req.moDecision !== "need_info") return false;
        } else if (moQueueFilter === "mo_approved") {
            if (s !== "mo_approved" && req.moDecision !== "approved") return false;
        } else if (moQueueFilter === "mo_rejected") {
            if (s !== "mo_rejected" && req.moDecision !== "rejected") return false;
        }

        // Text search filter
        if (moSearchQuery) {
            const haystack = [
                req.userName || "",
                req.collegeId || "",
                req.location || "",
                req.room || "",
                req.requestType || "",
                req.description || "",
                req.allergies || "",
                req.bloodGroup || "",
                req.moPrescription || "",
                req.moRemarks || ""
            ].join(" ").toLowerCase();

            if (!haystack.includes(moSearchQuery)) return false;
        }

        return true;
    });

    if (!filtered.length) {
        container.innerHTML = `
            <div class="empty-state">
                No clinical cases found matching current filters.
            </div>
        `;
        return;
    }

    container.innerHTML = filtered.map(createMoRequestCard).join("");
}

function createMoRequestCard(req) {
    const status = req.status || "pending";
    const isUrgent = req.priority === "urgent";
    const cleanPhone = (req.phone || "").replace(/\D/g, "").slice(-10);

    const date = req.createdAt?.toDate ? req.createdAt.toDate().toLocaleString("en-IN") : "Just now";

    let statusBadgeClass = "pending";
    let statusLabel = "Review Pending";

    if (status === "pending_mo_review") {
        statusBadgeClass = "pending";
        statusLabel = "Doctor Review Needed";
    } else if (status === "need_info" || req.moDecision === "need_info") {
        statusBadgeClass = "in-progress";
        statusLabel = "Info Requested from Student";
    } else if (status === "mo_approved" || req.moDecision === "approved") {
        statusBadgeClass = "resolved";
        statusLabel = "Approved & Prescribed";
    } else if (status === "mo_rejected" || req.moDecision === "rejected") {
        statusBadgeClass = "cancelled";
        statusLabel = "Declined / External Care";
    } else if (status === "resolved") {
        statusBadgeClass = "resolved";
        statusLabel = "Case Resolved";
    }

    const livePulse = `<span class="live-pulse ${status === 'resolved' ? 'resolved' : (isUrgent ? 'urgent' : '')}"></span>`;

    // Health badges
    const healthBadgesHTML = `
        <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:8px; margin-bottom:8px;">
            ${req.bloodGroup ? `<span class="health-profile-badge">🩸 Blood: ${escapeHTML(req.bloodGroup)}</span>` : ""}
            ${req.allergies ? `<span class="health-profile-badge" style="background:var(--danger-light);color:var(--danger);font-weight:700;">⚠️ Allergy: ${escapeHTML(req.allergies)}</span>` : ""}
            ${req.conditions ? `<span class="health-profile-badge" style="background:var(--info-light);color:var(--info);">📋 Condition: ${escapeHTML(req.conditions)}</span>` : ""}
            ${req.locationVerified ? `<span class="health-profile-badge" style="background:var(--success-light);color:var(--success);">📍 Location Verified by Staff</span>` : ""}
        </div>
    `;

    // Clinical review decision block (if reviewed)
    let reviewDetailsHTML = "";
    if (req.moDecision) {
        reviewDetailsHTML = `
            <div style="background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 10px 12px; margin-top: 10px; font-size: 13px;">
                <div style="display:flex; justify-content:space-between; margin-bottom: 4px;">
                    <strong style="color: var(--primary);">🩺 Clinical Decision: ${escapeHTML(formatTriageAction(req.moTriageAction))}</strong>
                    <small style="color: var(--muted);">${req.moDecidedAt?.toDate ? req.moDecidedAt.toDate().toLocaleTimeString("en-IN") : ""}</small>
                </div>
                ${req.moPrescription ? `<p style="margin: 4px 0;"><strong>Prescription:</strong> ${escapeHTML(req.moPrescription)}</p>` : ""}
                ${req.moRemarks ? `<p style="margin: 4px 0; color: var(--text-secondary);"><strong>Doctor Remarks:</strong> ${escapeHTML(req.moRemarks)}</p>` : ""}
                ${req.studentResponse ? `<p style="margin: 4px 0; background: var(--info-light); padding: 6px; border-radius: 4px; color: var(--info);"><strong>Student Clarification:</strong> ${escapeHTML(req.studentResponse)}</p>` : ""}
            </div>
        `;
    }

    return `
        <div class="admin-card ${isUrgent ? 'urgent' : ''}" id="card_${req.id}">
            <div class="admin-card-header">
                <div>
                    <h3>${escapeHTML(req.requestType || "Medical Assistance")}</h3>
                    <span class="status-badge ${statusBadgeClass}">
                        ${livePulse}
                        ${statusLabel}
                    </span>
                </div>
                ${isUrgent ? `<strong class="urgent-label">🚨 URGENT TRIAGE</strong>` : ""}
            </div>

            <div class="admin-card-body">
                <p><strong>Student:</strong> ${escapeHTML(req.userName || "Student")} • <small>${escapeHTML(req.collegeId || "-")}</small></p>
                <p><strong>Location:</strong> ${escapeHTML(req.location || "-")} ${req.room ? `• Room ${escapeHTML(req.room)}` : ""}</p>
                <p><strong>Symptoms / Request:</strong> ${escapeHTML(req.description || "No specific details provided")}</p>
                <p class="request-time">Submitted: ${escapeHTML(date)}</p>

                ${healthBadgesHTML}
                ${reviewDetailsHTML}

                ${cleanPhone ? `
                    <div class="contact-links" style="margin-top: 10px; display: flex; gap: 8px;">
                        <a href="tel:+91${cleanPhone}" class="btn-contact-action btn-call" title="Direct Phone Call">
                            <svg aria-hidden="true" style="width:14px;height:14px;"><use href="#icon-phone"></use></svg>
                            Call Student
                        </a>
                        <a href="https://wa.me/91${cleanPhone}?text=${encodeURIComponent(`Hello ${req.userName || 'Student'}, this is Dr. S. K. Sharma (Medical Officer) regarding your medical assistance request.`)}" target="_blank" rel="noopener noreferrer" class="btn-contact-action btn-whatsapp">
                            💬 WhatsApp
                        </a>
                        <button type="button" class="btn-contact-action" onclick="viewStudentFullProfile('${req.userId}', '${escapeHTML(req.userName || '')}')" style="background:var(--primary-light); color:var(--primary); border:1px solid var(--border);">
                            📁 View Health Card
                        </button>
                    </div>
                ` : ""}
            </div>

            <div class="admin-actions">
                <button onclick="openClinicalReviewModal('${req.id}')" class="admin-btn success" style="flex:1;">
                    🩺 ${req.moDecision ? 'Update Clinical Prescription' : 'Review & Prescribe'}
                </button>
                ${(status === 'mo_approved' || status === 'accepted') ? `
                    <button onclick="markCaseInfirmaryResolved('${req.id}')" class="admin-btn">
                        ✔ Mark Case Resolved
                    </button>
                ` : ""}
            </div>
        </div>
    `;
}

function formatTriageAction(actionKey) {
    switch (actionKey) {
        case "routine_meds": return "Routine Consultation & Medication";
        case "urgent_dispatch": return "Urgent First Aid Dispatch";
        case "infirmary_bed": return "Infirmary Bed Admission";
        case "external_hospital": return "District Hospital / Ambulance Referral";
        default: return actionKey || "Medical Consultation";
    }
}

// ===============================================
// CLINICAL REVIEW MODAL & DECISION SUBMISSION
// ===============================================

function openClinicalReviewModal(requestId) {
    const req = allMoRequests.find((r) => r.id === requestId);
    if (!req) return;

    const modal = document.getElementById("clinicalReviewModal");
    const reqIdInput = document.getElementById("reviewRequestId");
    const studentIdInput = document.getElementById("reviewStudentId");
    const summaryBox = document.getElementById("reviewPatientSummary");
    const allergyBox = document.getElementById("reviewAllergyAlert");
    const triageSelect = document.getElementById("reviewTriageAction");
    const presInput = document.getElementById("reviewPrescription");
    const remarksInput = document.getElementById("reviewRemarks");
    const promptInput = document.getElementById("reviewNeedInfoPrompt");

    reqIdInput.value = req.id;
    studentIdInput.value = req.userId || "";

    summaryBox.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:flex-start;">
            <div>
                <strong style="font-size:15px; color:var(--text);">${escapeHTML(req.userName || "Student")}</strong>
                <div style="font-size:12.5px; color:var(--text-secondary); margin-top:2px;">
                    Roll No: ${escapeHTML(req.collegeId || "-")} • Hostel: ${escapeHTML(req.location || "-")} ${req.room ? `(${escapeHTML(req.room)})` : ""}
                </div>
            </div>
            <span class="health-profile-badge" style="font-size:12px;">🩸 ${escapeHTML(req.bloodGroup || "Blood Group Unrecorded")}</span>
        </div>
        <div style="margin-top:10px; font-size:13px; line-height:1.4;">
            <strong>Reported Symptoms:</strong> ${escapeHTML(req.description || "General Medical Assistance")}
        </div>
    `;

    // Prominent Allergy Alert
    if (req.allergies && req.allergies.toLowerCase() !== "none") {
        allergyBox.style.display = "block";
        allergyBox.innerHTML = `⚠️ <strong>CRITICAL ALLERGY ALERT:</strong> Student has documented allergy to <u>${escapeHTML(req.allergies)}</u>. Do NOT prescribe contraindicated medications.`;
    } else {
        allergyBox.style.display = "none";
    }

    // Populate existing values
    if (req.moTriageAction) triageSelect.value = req.moTriageAction;
    else triageSelect.value = req.priority === "urgent" ? "urgent_dispatch" : "routine_meds";

    presInput.value = req.moPrescription || "";
    remarksInput.value = req.moRemarks || "";
    promptInput.value = req.needInfoPrompt || "";

    modal.classList.add("active");
}

function closeClinicalReviewModal() {
    const modal = document.getElementById("clinicalReviewModal");
    if (modal) modal.classList.remove("active");
}

async function submitClinicalDecision(decisionType) {
    const requestId = document.getElementById("reviewRequestId")?.value;
    const triageAction = document.getElementById("reviewTriageAction")?.value;
    const prescription = document.getElementById("reviewPrescription")?.value.trim() || "";
    const remarks = document.getElementById("reviewRemarks")?.value.trim() || "";
    const promptText = document.getElementById("reviewNeedInfoPrompt")?.value.trim() || "";

    if (!requestId) return;

    if (decisionType === "approved" && !prescription) {
        showToast("Prescription Required", "Please enter prescription and dosage details for the patient.", "error");
        document.getElementById("reviewPrescription")?.focus();
        return;
    }

    if (decisionType === "need_info" && !promptText && !remarks) {
        showToast("Clarification Required", "Please type the specific question or info needed from the student.", "error");
        document.getElementById("reviewNeedInfoPrompt")?.focus();
        return;
    }

    let nextStatus = "mo_approved";
    if (decisionType === "need_info") nextStatus = "need_info";
    if (decisionType === "rejected") nextStatus = "mo_rejected";

    const updatePayload = {
        status: nextStatus,
        moDecision: decisionType,
        moTriageAction: triageAction,
        moPrescription: prescription,
        moRemarks: decisionType === "need_info" ? (promptText || remarks) : remarks,
        needInfoPrompt: promptText,
        moDecidedAt: firebase.firestore.FieldValue.serverTimestamp(),
        moDoctorName: currentMoData?.name || "Dr. S. K. Sharma",
        moDoctorId: currentMoUser?.uid || "demo-mo",
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    try {
        await db.collection("medical_requests").doc(requestId).update(updatePayload);

        closeClinicalReviewModal();
        const successMsg = decisionType === "approved"
            ? "Prescription approved & recorded successfully."
            : (decisionType === "need_info" ? "Inquiry sent to student's dashboard." : "Request marked as declined / referred.");

        showToast("Clinical Decision Saved", successMsg, "success");

    } catch (err) {
        console.error("Clinical decision error:", err);
        // Fallback for demo mode
        const reqIdx = allMoRequests.findIndex(r => r.id === requestId);
        if (reqIdx !== -1) {
            allMoRequests[reqIdx] = {
                ...allMoRequests[reqIdx],
                ...updatePayload,
                moDecidedAt: { toDate: () => new Date() }
            };
            updateMoStats();
            renderMoQueue();
            closeClinicalReviewModal();
            showToast("Clinical Decision Saved", "Updated locally in demo mode.", "success");
        } else {
            showToast("Update Failed", "Unable to record decision. Check permissions.", "error");
        }
    }
}

async function markCaseInfirmaryResolved(requestId) {
    try {
        await db.collection("medical_requests").doc(requestId).update({
            status: "resolved",
            resolvedAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        showToast("Case Resolved", "Medical case marked as resolved in campus records.", "success");
    } catch (err) {
        console.error("Resolve case error:", err);
    }
}

// ===============================================
// STUDENT MEDICAL PROFILES & CLINICAL REPORTS
// ===============================================

function loadStudentMedicalProfiles() {
    const container = document.getElementById("studentRecordsContainer");
    if (!container) return;

    db.collection("users")
        .where("role", "==", "Student")
        .limit(100)
        .onSnapshot(
            async (snapshot) => {
                const profiles = [];

                for (const doc of snapshot.docs) {
                    const userData = doc.data() || {};
                    let medicalData = {};

                    try {
                        const medDoc = await db.collection("medical_profiles").doc(doc.id).get();
                        if (medDoc.exists) {
                            medicalData = medDoc.data() || {};
                        }
                    } catch (e) {}

                    profiles.push({
                        id: doc.id,
                        name: userData.name || "Student",
                        collegeId: userData.collegeId || "-",
                        department: userData.department || "-",
                        phone: userData.phone || "-",
                        bloodGroup: medicalData.bloodGroup || userData.bloodGroup || "",
                        allergies: medicalData.allergies || userData.allergies || "",
                        conditions: medicalData.conditions || userData.conditions || "",
                        emergencyContactName: medicalData.emergencyContactName || userData.emergencyContactName || "",
                        emergencyContactPhone: medicalData.emergencyContactPhone || userData.emergencyContactPhone || "",
                        reports: medicalData.reports || []
                    });
                }

                allStudentProfiles = profiles;
                renderStudentProfiles();
            },
            (err) => {
                console.error("Student records listener error:", err);
                container.innerHTML = `<div class="empty-state">Unable to load student medical records.</div>`;
            }
        );
}

function handleStudentHistorySearch(query) {
    studentSearchQuery = (query || "").trim().toLowerCase();
    renderStudentProfiles();
}

function renderStudentProfiles() {
    const container = document.getElementById("studentRecordsContainer");
    if (!container) return;

    let filtered = allStudentProfiles;
    if (studentSearchQuery) {
        filtered = filtered.filter((s) => {
            const haystack = [
                s.name,
                s.collegeId,
                s.department,
                s.bloodGroup,
                s.allergies,
                s.conditions
            ].join(" ").toLowerCase();
            return haystack.includes(studentSearchQuery);
        });
    }

    if (!filtered.length) {
        container.innerHTML = `<div class="empty-state">No matching student medical records found.</div>`;
        return;
    }

    container.innerHTML = filtered.map(createStudentProfileCard).join("");
}

function createStudentProfileCard(student) {
    const reportsCount = (student.reports && student.reports.length) || 0;
    const cleanPhone = (student.phone || "").replace(/\D/g, "").slice(-10);

    let reportsTimelineHTML = "";
    if (reportsCount > 0) {
        reportsTimelineHTML = `
            <div style="margin-top: 10px; border-top: 1px dashed var(--border); padding-top: 8px;">
                <strong style="font-size: 12px; color: var(--primary);">Verified Clinical Reports (${reportsCount}):</strong>
                <div style="display:flex; flex-direction:column; gap:6px; margin-top:6px; max-height:120px; overflow-y:auto;">
                    ${student.reports.slice(-3).reverse().map(rep => `
                        <div style="background:var(--surface); border:1px solid var(--border); border-radius:4px; padding:6px 8px; font-size:12px;">
                            <div style="display:flex; justify-content:space-between; color:var(--text);">
                                <strong>${escapeHTML(rep.type || 'Consultation')}</strong>
                                <small style="color:var(--muted);">${rep.date ? new Date(rep.date).toLocaleDateString("en-IN") : 'Recent'}</small>
                            </div>
                            <div style="color:var(--text-secondary); margin-top:2px;">
                                <strong>Dx:</strong> ${escapeHTML(rep.diagnosis || '-')}
                            </div>
                            ${rep.prescription ? `<div style="color:var(--primary); font-size:11.5px; margin-top:2px;">💊 ${escapeHTML(rep.prescription)}</div>` : ''}
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }

    return `
        <div class="admin-card" id="student_card_${student.id}">
            <div class="admin-card-header">
                <div>
                    <h3>${escapeHTML(student.name)}</h3>
                    <span class="status-badge resolved" style="font-size:11px;">
                        Roll No: ${escapeHTML(student.collegeId)}
                    </span>
                </div>
                ${student.bloodGroup ? `<span class="health-profile-badge" style="font-weight:700;">🩸 ${escapeHTML(student.bloodGroup)}</span>` : ''}
            </div>

            <div class="admin-card-body">
                <p><strong>Department:</strong> ${escapeHTML(student.department)}</p>
                <p><strong>Mobile:</strong> ${escapeHTML(student.phone)}</p>
                ${student.allergies ? `<p style="color:var(--danger);"><strong>Known Allergies:</strong> ⚠️ ${escapeHTML(student.allergies)}</p>` : '<p style="color:var(--muted);"><strong>Known Allergies:</strong> None reported</p>'}
                ${student.conditions ? `<p><strong>Chronic Conditions:</strong> ${escapeHTML(student.conditions)}</p>` : ''}
                ${student.emergencyContactPhone ? `<p><strong>Emergency Contact:</strong> ${escapeHTML(student.emergencyContactName || 'Kin')} (${escapeHTML(student.emergencyContactPhone)})</p>` : ''}

                ${reportsTimelineHTML}
            </div>

            <div class="admin-actions">
                <button type="button" class="admin-btn success" onclick="openAddReportModal('${student.id}', '${escapeHTML(student.name)}', '${escapeHTML(student.collegeId)}')">
                    ➕ Add Clinical Report
                </button>
                ${cleanPhone ? `
                    <a href="tel:+91${cleanPhone}" class="admin-btn" style="text-align:center; text-decoration:none;">
                        📞 Call
                    </a>
                ` : ''}
            </div>
        </div>
    `;
}

function viewStudentFullProfile(userId, studentName) {
    const studentHistorySearch = document.getElementById("studentHistorySearch");
    if (studentHistorySearch) {
        studentHistorySearch.value = studentName;
        handleStudentHistorySearch(studentName);
    }
    const section = document.getElementById("studentRecordsSection");
    if (section) section.scrollIntoView({ behavior: "smooth" });
}

// ===============================================
// ADD CLINICAL REPORT MODAL & APPEND TO FIRESTORE
// ===============================================

function openAddReportModal(userId, name, rollNo) {
    const modal = document.getElementById("addReportModal");
    const nameEl = document.getElementById("addReportStudentName");
    const targetIdInput = document.getElementById("reportTargetUserId");

    targetIdInput.value = userId;
    nameEl.textContent = `Student: ${name} (${rollNo})`;

    document.getElementById("reportDiagnosis").value = "";
    document.getElementById("reportPrescription").value = "";
    document.getElementById("reportDoctorNotes").value = "";

    modal.classList.add("active");
}

function closeAddReportModal() {
    const modal = document.getElementById("addReportModal");
    if (modal) modal.classList.remove("active");
}

async function submitAppendClinicalReport() {
    const targetUserId = document.getElementById("reportTargetUserId")?.value;
    const type = document.getElementById("reportType")?.value;
    const diagnosis = document.getElementById("reportDiagnosis")?.value.trim();
    const prescription = document.getElementById("reportPrescription")?.value.trim();
    const doctorNotes = document.getElementById("reportDoctorNotes")?.value.trim();

    if (!targetUserId || !diagnosis) {
        showToast("Diagnosis Required", "Please enter diagnosis details.", "error");
        return;
    }

    const reportRecord = {
        id: "rep_" + Date.now(),
        type: type,
        diagnosis: diagnosis,
        prescription: prescription,
        doctorNotes: doctorNotes,
        doctorName: currentMoData?.name || "Dr. S. K. Sharma",
        doctorId: currentMoUser?.uid || "demo-mo",
        date: new Date().toISOString()
    };

    try {
        const profileRef = db.collection("medical_profiles").doc(targetUserId);
        const profileDoc = await profileRef.get();

        if (profileDoc.exists) {
            await profileRef.update({
                reports: firebase.firestore.FieldValue.arrayUnion(reportRecord),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        } else {
            await profileRef.set({
                userId: targetUserId,
                reports: [reportRecord],
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
        }

        closeAddReportModal();
        showToast("Clinical Report Added", "Report appended to student health passport.", "success");

    } catch (err) {
        console.error("Save clinical report error:", err);
        // Local fallback
        const student = allStudentProfiles.find(s => s.id === targetUserId);
        if (student) {
            student.reports = student.reports || [];
            student.reports.push(reportRecord);
            renderStudentProfiles();
            closeAddReportModal();
            showToast("Report Added", "Added to session record.", "success");
        } else {
            showToast("Error", "Could not save clinical report.", "error");
        }
    }
}

// ===============================================
// PWA, THEME & UTILITY HELPERS
// ===============================================

function toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme") || "light";
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("medassist-theme", next);
}

function showToast(title, message, type = "info") {
    const container = document.getElementById("toastContainer");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
        <div class="toast-content">
            <strong>${escapeHTML(title)}</strong>
            <p>${escapeHTML(message)}</p>
        </div>
        <button class="toast-close" onclick="this.parentElement.remove()">×</button>
    `;

    container.appendChild(toast);
    setTimeout(() => {
        toast.classList.add("toast-fade-out");
        setTimeout(() => toast.remove(), 400);
    }, 4000);
}

function escapeHTML(str) {
    if (!str) return "";
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function openDownloadModal() {
    const m = document.getElementById("downloadModal");
    if (m) m.classList.add("active");
}

function closeDownloadModal() {
    const m = document.getElementById("downloadModal");
    if (m) m.classList.remove("active");
}

function openPrivacyModal() {
    showToast("Privacy Policy", "All student medical records and prescriptions are strictly confidential under REC campus healthcare compliance.", "info");
}

function openTermsModal() {
    showToast("Terms of Care", "Medical advice provided on REC MedAssist is authorized by campus medical officers for registered students and staff.", "info");
}
