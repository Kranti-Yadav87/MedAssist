// ===============================================
// REC MedAssist - Medical Officer Portal
// Clinical Triage, Prescriptions & Medical History
// ===============================================

let currentMoUser = null;
let currentMoData = null;
let allMoRequests = [];
let allStudentProfiles = [];
const medicalProfileCache = new Map();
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

    btn.classList.toggle("active", moAudioAlarmActive);
    btn.innerHTML = `<svg class="icon" aria-hidden="true"><use href="#icon-alert"></use></svg> Audio Alert: ${moAudioAlarmActive ? "ON" : "MUTED"}`;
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
// AUTHENTICATION & ROLE VERIFICATION
// ===============================================

function updateDoctorBadge() {
    const nameEl = document.getElementById("moDoctorName");
    const licEl = document.getElementById("moDoctorLicense");
    if (nameEl && currentMoData) {
        nameEl.textContent = currentMoData.name || "Medical Officer";
    }
    if (licEl && currentMoData) {
        licEl.textContent = `Medical Officer • Reg. ${currentMoData.collegeId || "Not provided"}`;
    }
}

window.addEventListener("pageshow", (event) => {
    if (event.persisted && !auth.currentUser) window.location.replace("index.html");
});

function getPortalForRole(role) {
    if (role === "Admin") return "admin.html";
    if (role === "MedicalOfficer") return null;
    if (role === "Student" || role === "Staff") return "dashboard.html";
    return null;
}

auth.onAuthStateChanged(async (user) => {
    if (!user) {
        window.location.replace("index.html");
        return;
    }

    try {
        currentMoUser = user;
        let profileDoc = await db.collection("users").doc(user.uid).get();
        const storedUserId = localStorage.getItem("medassist-user-id");
        const verifiedPhone = user.phoneNumber || "";

        if (!profileDoc.exists && storedUserId && storedUserId !== user.uid) {
            const candidate = await db.collection("users").doc(storedUserId).get();
            if (candidate.exists && candidate.data().phone === verifiedPhone) profileDoc = candidate;
        }
        if (!profileDoc.exists && verifiedPhone) {
            const cleanPhone = verifiedPhone.replace(/\D/g, "").slice(-10);
            let indexDoc = await db.collection("phone_index").doc(verifiedPhone).get();
            if (!indexDoc.exists) {
                try { indexDoc = await db.collection("phone_index").doc(cleanPhone).get(); } catch (_) {}
            }
            if (indexDoc.exists && indexDoc.data().uid) {
                const candidate = await db.collection("users").doc(indexDoc.data().uid).get();
                if (candidate.exists && candidate.data().phone === verifiedPhone) profileDoc = candidate;
            }
        }

        if (!profileDoc.exists) throw new Error("No Medical Officer profile is linked to this verified phone number.");
        currentMoData = profileDoc.data();
        if (currentMoData.role !== "MedicalOfficer" || currentMoData.approvalStatus !== "approved") {
            const portal = getPortalForRole(currentMoData.role);
            if (portal) {
                window.location.replace(portal);
                return;
            }
            throw new Error("Approved Medical Officer or Administrator access is required.");
        }

        updateDoctorBadge();
        initMoAudio();
        loadMoQueue();
        loadStudentMedicalProfiles();
        migrateLegacyRoleData();
        document.body.classList.remove("auth-pending");
        document.getElementById("authLoadingState")?.remove();
    } catch (error) {
        console.error("MO authentication error:", error);
        const state = document.getElementById("authLoadingState");
        if (state) {
            state.querySelector("[data-auth-status]").textContent =
                error.message || "Could not verify portal access.";
            state.classList.add("is-error");
            const retry = state.querySelector("button");
            if (retry) retry.hidden = false;
        }
    }
});

async function logoutMedicalOfficer() {
    try {
        const keysToRemove = [
            "medassist-user-id",
            "medassist-session-uid",
            "medassist-user-role",
            "medassist-user-name",
            "medassist-user-phone",
            "medassist-user-college-id",
            "medassist-user-department",
            "medassist-user-blood-group",
            "medassist-approval-status"
        ];
        keysToRemove.forEach((key) => localStorage.removeItem(key));
        sessionStorage.clear();
        await auth.signOut();
    } catch (e) {
        console.error("MO logout error:", e);
    } finally {
        window.location.replace("index.html");
    }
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
            async (snapshot) => {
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

                await Promise.all(requests.map(async (request) => {
                    try {
                        let medicalData = medicalProfileCache.get(request.userId);
                        if (!medicalData && request.userId) {
                            const profileDoc = await db.collection("medical_profiles").doc(request.userId).get();
                            medicalData = profileDoc.exists ? profileDoc.data() || {} : {};
                            medicalProfileCache.set(request.userId, medicalData);
                        }
                        const reviewDoc = await db.collection("clinical_reviews").doc(request.id).get();
                        if (reviewDoc.exists) {
                            request.description = reviewDoc.data()?.description || request.description || "";
                        }
                        request.bloodGroup = medicalData?.bloodGroup || request.bloodGroup || "";
                        request.allergies = medicalData?.allergies || request.allergies || "";
                        request.conditions = medicalData?.conditions || request.conditions || "";
                    } catch (error) {
                        console.error(`Medical profile loading failed for request ${request.id}:`, error);
                    }
                }));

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

async function migrateLegacyClinicalData(request) {
    const clinicalFields = [
        "moDecision", "moPrescription", "moRemarks", "moTriageAction", "moDecidedAt",
        "moDoctorName", "moDoctorId", "needInfoPrompt", "attachedReport", "description",
        "studentResponse", "studentResponseAt"
    ];
    const profileFields = {
        bloodGroup: "bloodGroup",
        allergies: "allergies",
        emergencyContact: "emergencyContactPhone"
    };
    const legacyReview = {};
    clinicalFields.forEach((field) => {
        if (request[field] !== undefined && request[field] !== null) legacyReview[field] = request[field];
    });

    if (Object.keys(legacyReview).length) {
        const reviewRef = db.collection("clinical_reviews").doc(request.id);
        const reviewDoc = await reviewRef.get();
        const existing = reviewDoc.exists ? reviewDoc.data() || {} : {};
        const missingFields = {};
        Object.entries(legacyReview).forEach(([field, value]) => {
            if (existing[field] === undefined || existing[field] === null) missingFields[field] = value;
        });
        if (!reviewDoc.exists) {
            missingFields.requestId = request.id;
            missingFields.userId = request.userId || "";
            missingFields.sessionUid = request.sessionUid || "";
        }
        if (Object.keys(missingFields).length) {
            await reviewRef.set(missingFields, { merge: true });
        }
    }

    const profileData = {};
    Object.entries(profileFields).forEach(([requestField, profileField]) => {
        if (request[requestField]) profileData[profileField] = request[requestField];
    });
    if (request.userId && Object.keys(profileData).length) {
        const profileRef = db.collection("medical_profiles").doc(request.userId);
        const profileDoc = await profileRef.get();
        const existing = profileDoc.exists ? profileDoc.data() || {} : {};
        Object.keys(profileData).forEach((field) => {
            if (existing[field]) delete profileData[field];
        });
        if (Object.keys(profileData).length) {
            await profileRef.set({ userId: request.userId, ...profileData }, { merge: true });
        }
    }

    const fieldsToRemove = [...clinicalFields, ...Object.keys(profileFields)]
        .filter((field) => request[field] !== undefined);
    if (fieldsToRemove.length || request.clinicalDataSeparated !== true) {
        const updates = { clinicalDataSeparated: true };
        fieldsToRemove.forEach((field) => {
            updates[field] = firebase.firestore.FieldValue.delete();
        });
        await db.collection("medical_requests").doc(request.id).update(updates);
    }
    return profileData;
}

async function migrateLegacyUserMedicalData(userDoc) {
    const userData = userDoc.data() || {};
    const profileRef = db.collection("medical_profiles").doc(userDoc.id);
    const profileDoc = await profileRef.get();
    let medicalData = profileDoc.exists ? profileDoc.data() || {} : {};
    const medicalFields = [
        "bloodGroup", "allergies", "conditions", "emergencyContactName", "emergencyContactPhone"
    ];
    const migration = {};
    const legacyFieldsPresent = [];
    medicalFields.forEach((field) => {
        if (userData[field] !== undefined) legacyFieldsPresent.push(field);
        if (!medicalData[field] && userData[field]) migration[field] = userData[field];
    });
    if (Object.keys(migration).length) {
        await profileRef.set({ userId: userDoc.id, ...migration }, { merge: true });
        medicalData = { ...medicalData, ...migration, userId: userDoc.id };
    }
    if (legacyFieldsPresent.length || userData.medicalDataSeparated !== true) {
        const updates = { medicalDataSeparated: true };
        legacyFieldsPresent.forEach((field) => {
            updates[field] = firebase.firestore.FieldValue.delete();
        });
        await userDoc.ref.update(updates);
    }
    medicalProfileCache.set(userDoc.id, medicalData);
    return medicalData;
}

async function migrateLegacyRoleData() {
    const migrationKey = "medassist-role-data-migrated-v1";
    if (localStorage.getItem(migrationKey) === "true") return;

    let failedMigrations = 0;
    const migrateCollection = async (collectionName, migrateDocument) => {
        let lastDocument = null;
        while (true) {
            let query = db.collection(collectionName)
                .orderBy(firebase.firestore.FieldPath.documentId())
                .limit(200);
            if (lastDocument) query = query.startAfter(lastDocument);
            const snapshot = await query.get();
            if (snapshot.empty) return;

            await Promise.all(snapshot.docs.map(async (document) => {
                try {
                    await migrateDocument(document);
                } catch (error) {
                    failedMigrations++;
                    console.error(`Role data migration failed for ${collectionName}/${document.id}:`, error);
                }
            }));
            lastDocument = snapshot.docs[snapshot.docs.length - 1];
            if (snapshot.size < 200) return;
        }
    };

    try {
        await migrateCollection("medical_requests", async (document) => {
            await migrateLegacyClinicalData({ id: document.id, ...document.data() });
        });
        await migrateCollection("users", migrateLegacyUserMedicalData);
        if (failedMigrations) {
            showToast("Some Legacy Records Need Review", `${failedMigrations} records could not be separated. Check the Medical Officer console.`, "warning", 7000);
        } else {
            localStorage.setItem(migrationKey, "true");
            showToast("Role Access Ready", "Legacy clinical details are now stored separately from operational requests.", "success");
        }
    } catch (error) {
        console.error("Role data migration could not continue:", error);
        showToast("Legacy Data Migration Incomplete", "Some existing records could not be separated. Check the connection and Medical Officer console.", "error", 7000);
    }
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
        if (s === "mo_approved") {
            approvedCount++;
        }
        if (s === "need_info") {
            needInfoCount++;
        }
        if (s === "mo_rejected") {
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
            if (s !== "need_info") return false;
        } else if (moQueueFilter === "mo_approved") {
            if (s !== "mo_approved") return false;
        } else if (moQueueFilter === "mo_rejected") {
            if (s !== "mo_rejected") return false;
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
                req.bloodGroup || ""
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
    } else if (status === "need_info") {
        statusBadgeClass = "in-progress";
        statusLabel = "Info Requested from Student";
    } else if (status === "mo_approved") {
        statusBadgeClass = "resolved";
        statusLabel = "Approved & Prescribed";
    } else if (status === "mo_rejected") {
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
            ${req.bloodGroup ? `<span class="health-profile-badge"><svg class="icon icon-danger" aria-hidden="true"><use href="#icon-droplet"></use></svg> Blood: ${escapeHTML(req.bloodGroup)}</span>` : ""}
            ${req.allergies ? `<span class="health-profile-badge" style="background:var(--danger-light);color:var(--danger);font-weight:700;"><svg class="icon icon-danger" aria-hidden="true"><use href="#icon-alert"></use></svg> Allergy: ${escapeHTML(req.allergies)}</span>` : ""}
            ${req.conditions ? `<span class="health-profile-badge" style="background:var(--info-light);color:var(--info);"><svg class="icon" aria-hidden="true"><use href="#icon-clipboard"></use></svg> Condition: ${escapeHTML(req.conditions)}</span>` : ""}
            ${req.locationVerified ? `<span class="health-profile-badge" style="background:var(--success-light);color:var(--success);"><svg class="icon icon-success" aria-hidden="true"><use href="#icon-location"></use></svg> Location Verified</span>` : ""}
        </div>
    `;

    // Attached past medical report / allergy scan (if student uploaded/attached one)
    let attachedReportBadgeHTML = "";
    if (req.attachedReport) {
        attachedReportBadgeHTML = `
            <div style="margin-top: 8px; background: var(--surface); border: 1px solid var(--border); border-radius: 6px; padding: 7px 10px; display: flex; justify-content: space-between; align-items: center; gap: 8px;">
                <div style="font-size: 12px; display: flex; align-items: center; gap: 6px; min-width: 0;">
                    <svg class="icon" aria-hidden="true"><use href="#icon-paperclip"></use></svg>
                    <strong style="color: var(--text); white-space: nowrap;">Past Medical Report:</strong>
                    <span style="color: var(--text-secondary); text-overflow: ellipsis; overflow: hidden; white-space: nowrap;">${escapeHTML(req.attachedReport.title)}</span>
                    <span class="status-badge" style="font-size: 10px; padding: 1px 5px; flex-shrink: 0;">${escapeHTML(req.attachedReport.category || 'Record')}</span>
                </div>
                <button type="button" class="admin-btn" style="padding: 3px 8px; font-size: 11px; flex-shrink: 0;" onclick='openMoDocumentViewer(${JSON.stringify(req.attachedReport)})'>
                    <svg class="icon" aria-hidden="true"><use href="#icon-eye"></use></svg> View Scan
                </button>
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
                ${isUrgent ? `<strong class="urgent-label"><svg class="icon icon-danger" aria-hidden="true"><use href="#icon-alert"></use></svg> URGENT TRIAGE</strong>` : ""}
            </div>

            <div class="admin-card-body">
                <p><strong>Student:</strong> ${escapeHTML(req.userName || "Student")} • <small>${escapeHTML(req.collegeId || "-")}</small></p>
                <p><strong>Location:</strong> ${escapeHTML(req.location || "-")} ${req.room ? `• Room ${escapeHTML(req.room)}` : ""}</p>
                <p><strong>Symptoms / Request:</strong> ${escapeHTML(req.description || "No specific details provided")}</p>
                <p class="request-time">Submitted: ${escapeHTML(date)}</p>

                ${healthBadgesHTML}
                ${attachedReportBadgeHTML}
                ${cleanPhone ? `
                    <div class="contact-links" style="margin-top: 10px; display: flex; gap: 8px;">
                        <a href="tel:+91${cleanPhone}" class="btn-contact-action btn-call" title="Direct Phone Call">
                            <svg aria-hidden="true" style="width:14px;height:14px;"><use href="#icon-phone"></use></svg>
                            Call Student
                        </a>
                        <a href="https://wa.me/91${cleanPhone}?text=${encodeURIComponent(`Hello ${req.userName || 'Student'}, this is the Medical Officer regarding your medical assistance request.`)}" target="_blank" rel="noopener noreferrer" class="btn-contact-action btn-whatsapp">
                            <svg class="icon" aria-hidden="true"><use href="#icon-chat"></use></svg> WhatsApp
                        </a>
                        <button type="button" class="btn-contact-action" onclick="viewStudentFullProfile('${req.userId}', '${escapeHTML(req.userName || '')}')" style="background:var(--primary-light); color:var(--primary); border:1px solid var(--border);">
                            <svg class="icon" aria-hidden="true"><use href="#icon-id-card"></use></svg> View Health Card
                        </button>
                    </div>
                ` : ""}
            </div>

            <div class="admin-actions">
                <button onclick="openClinicalReviewModal('${req.id}')" class="admin-btn success" style="flex:1;">
                    <svg class="icon" aria-hidden="true"><use href="#icon-stethoscope"></use></svg> ${["mo_approved", "need_info", "mo_rejected"].includes(status) ? "Update Clinical Review" : "Review & Prescribe"}
                </button>
                ${(status === 'mo_approved' || status === 'accepted') ? `
                    <button onclick="markCaseInfirmaryResolved('${req.id}')" class="admin-btn">
                        <svg class="icon icon-success" aria-hidden="true"><use href="#icon-check"></use></svg> Mark Case Resolved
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

async function openClinicalReviewModal(requestId) {
    const request = allMoRequests.find((r) => r.id === requestId);
    if (!request) return;

    let clinicalData = {};
    let medicalData = {};
    try {
        const reads = [
            db.collection("clinical_reviews").doc(requestId).get(),
            request.userId ? db.collection("medical_profiles").doc(request.userId).get() : Promise.resolve(null)
        ];
        const [reviewDoc, profileDoc] = await Promise.all(reads);
        if (reviewDoc?.exists) clinicalData = reviewDoc.data() || {};
        if (profileDoc?.exists) medicalData = profileDoc.data() || {};
        if (Object.keys(clinicalData).length === 0) {
            clinicalData = request;
            await migrateLegacyClinicalData(request);
        }
    } catch (error) {
        console.error("Clinical review details loading error:", error);
        showToast("Unable to Load Clinical Record", "Refresh and try opening this request again.", "error");
        return;
    }
    const req = {
        ...request,
        ...clinicalData,
        bloodGroup: medicalData.bloodGroup || request.bloodGroup || "",
        allergies: medicalData.allergies || request.allergies || ""
    };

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
            <span class="health-profile-badge" style="font-size:12px; display:inline-flex; align-items:center; gap:4px;"><svg class="icon icon-danger"><use href="#icon-droplet"></use></svg> ${escapeHTML(req.bloodGroup || "Blood Group Unrecorded")}</span>
        </div>
        <div style="margin-top:10px; font-size:13px; line-height:1.4;">
            <strong>Reported Symptoms:</strong> ${escapeHTML(req.description || "General Medical Assistance")}
        </div>
        ${req.studentResponse ? `
            <div style="margin-top:8px; padding:8px 10px; background:var(--info-light); border-radius:6px; font-size:12.5px;">
                <strong>Student Clarification:</strong> ${escapeHTML(req.studentResponse)}
            </div>
        ` : ""}
    `;

    // Prominent Allergy Alert
    if (req.allergies && req.allergies.toLowerCase() !== "none") {
        allergyBox.style.display = "block";
        allergyBox.innerHTML = `<svg class="icon icon-danger" style="margin-right:4px;"><use href="#icon-alert"></use></svg> <strong>CRITICAL ALLERGY ALERT:</strong> Student has documented allergy to <u>${escapeHTML(req.allergies)}</u>. Do NOT prescribe contraindicated medications.`;
    } else {
        allergyBox.style.display = "none";
    }

    // Populate existing values
    if (req.moTriageAction) triageSelect.value = req.moTriageAction;
    else triageSelect.value = req.priority === "urgent" ? "urgent_dispatch" : "routine_meds";

    presInput.value = req.moPrescription || "";
    remarksInput.value = req.moRemarks || "";
    promptInput.value = req.needInfoPrompt || "";

    // Render attached & historical reports for clinical review
    const reportsSec = document.getElementById("reviewAttachedReportsSection");
    const reportsList = document.getElementById("reviewAttachedReportsList");
    const reportsCount = document.getElementById("reviewAttachedReportsCount");

    let combinedDocs = [];
    if (req.attachedReport) {
        combinedDocs.push({ ...req.attachedReport, isDirectlyAttached: true });
    }

    renderMoReviewReportsList(combinedDocs, reportsSec, reportsList, reportsCount);

    if (req.userId) {
        db.collection("medical_profiles").doc(req.userId).get().then((docSnap) => {
            if (docSnap.exists) {
                const data = docSnap.data() || {};
                const userReports = data.userReports || [];
                userReports.forEach((ur) => {
                    if (!combinedDocs.some(d => d.id === ur.id)) {
                        combinedDocs.push({ ...ur, isDirectlyAttached: false });
                    }
                });
                renderMoReviewReportsList(combinedDocs, reportsSec, reportsList, reportsCount);
            }
        }).catch((e) => {
            console.warn("Could not fetch student past reports:", e);
        });
    }

    modal.classList.add("active");
}

function renderMoReviewReportsList(docs, secEl, listEl, countEl) {
    if (!secEl || !listEl) return;
    if (!docs || docs.length === 0) {
        secEl.style.display = "none";
        return;
    }

    secEl.style.display = "block";
    if (countEl) countEl.textContent = `${docs.length} Document${docs.length > 1 ? 's' : ''}`;

    listEl.innerHTML = docs.map((doc) => {
        const isPdf = (doc.fileType || "").includes("pdf") || (doc.fileData || "").startsWith("data:application/pdf");
        const categoryIconSvg = doc.category === "Allergy Report"
            ? '<svg class="icon icon-danger" style="margin-right:4px;"><use href="#icon-alert"></use></svg>'
            : (doc.category === "Past Prescription"
                ? '<svg class="icon" style="margin-right:4px;"><use href="#icon-pill"></use></svg>'
                : (doc.category === "Diagnostic / Lab Test"
                    ? '<svg class="icon" style="margin-right:4px;"><use href="#icon-stethoscope"></use></svg>'
                    : (doc.category === "X-Ray / Scan"
                        ? '<svg class="icon" style="margin-right:4px;"><use href="#icon-clipboard"></use></svg>'
                        : '<svg class="icon" style="margin-right:4px;"><use href="#icon-file-text"></use></svg>')));

        return `
            <div style="background:var(--surface-hover); border:${doc.isDirectlyAttached ? '1.5px solid var(--primary)' : '1px solid var(--border)'}; border-radius:6px; padding:9px 12px; font-size:12.5px; display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                <div style="flex:1; min-width:0;">
                    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                        ${doc.isDirectlyAttached ? '<span style="background:var(--primary); color:#fff; font-size:10px; font-weight:800; padding:1px 6px; border-radius:10px;">ATTACHED TO THIS REQUEST</span>' : ''}
                        <strong style="color:var(--text); font-size:13px; display:inline-flex; align-items:center;">${categoryIconSvg}${escapeHTML(doc.title)}</strong>
                        <span class="status-badge" style="font-size:10px; padding:1px 5px;">${escapeHTML(doc.category || 'Record')}</span>
                        ${isPdf ? '<span class="status-badge" style="background:#fee2e2; color:#b91c1c; font-size:10px; padding:1px 5px;">PDF</span>' : '<span class="status-badge" style="background:#e0e7ff; color:#3730a3; font-size:10px; padding:1px 5px;">PHOTO</span>'}
                    </div>
                    ${doc.conditionTag ? `<div style="color:var(--danger); font-size:11.5px; margin-top:3px; display:inline-flex; align-items:center; gap:4px;"><svg class="icon icon-danger"><use href="#icon-alert"></use></svg> <strong>Allergy/Condition Tag:</strong> ${escapeHTML(doc.conditionTag)}</div>` : ''}
                    <div style="color:var(--text-secondary); font-size:11px; margin-top:2px;">
                        Date: ${escapeHTML(doc.reportDate || '-')} • File: ${escapeHTML(doc.fileName || 'scan')} ${doc.fileSize ? `(${escapeHTML(doc.fileSize)})` : ''}
                    </div>
                    ${doc.notes ? `<div style="color:var(--muted); font-size:11.5px; margin-top:3px; font-style:italic;">Student Notes: ${escapeHTML(doc.notes)}</div>` : ''}
                </div>
                <button type="button" class="admin-btn" style="padding:4px 10px; font-size:11.5px; flex-shrink:0; display:inline-flex; align-items:center; gap:4px;" onclick='openMoDocumentViewer(${JSON.stringify(doc)})'>
                    <svg class="icon"><use href="#icon-eye"></use></svg> View Document
                </button>
            </div>
        `;
    }).join("");
}

function openMoDocumentViewer(report) {
    if (!report) return;
    const modal = document.getElementById("documentViewerModal");
    const titleEl = document.getElementById("docViewerTitle");
    const catEl = document.getElementById("docViewerCategory");
    const metaEl = document.getElementById("docViewerMeta");
    const contentEl = document.getElementById("docViewerContent");
    const downloadBtn = document.getElementById("docViewerDownloadBtn");

    if (!modal) return;

    if (titleEl) titleEl.textContent = report.title || "Medical Report";
    if (catEl) catEl.textContent = report.category || "MEDICAL DOCUMENT";

    if (metaEl) {
        metaEl.innerHTML = `
            <span><strong>Date:</strong> ${escapeHTML(report.reportDate || '-')}</span>
            ${report.conditionTag ? `<span style="color:var(--danger); display:inline-flex; align-items:center; gap:4px;"><svg class="icon icon-danger"><use href="#icon-alert"></use></svg> <strong>Allergy / Condition:</strong> ${escapeHTML(report.conditionTag)}</span>` : ''}
            <span><strong>File:</strong> ${escapeHTML(report.fileName || 'scan')} ${report.fileSize ? `(${escapeHTML(report.fileSize)})` : ''}</span>
            ${report.notes ? `<div style="width:100%; color:var(--text-secondary); margin-top:3px;"><strong>Student Notes:</strong> ${escapeHTML(report.notes)}</div>` : ''}
        `;
    }

    if (downloadBtn) {
        downloadBtn.href = report.fileData || "#";
        const safeName = (report.title || "medical_report").replace(/[^a-zA-Z0-9_-]/g, "_");
        const ext = (report.fileType || "").includes("pdf") ? ".pdf" : ".jpg";
        downloadBtn.download = report.fileName || (safeName + ext);
    }

    if (contentEl) {
        const isPdf = (report.fileType || "").includes("pdf") || (report.fileData || "").startsWith("data:application/pdf");
        if (isPdf) {
            contentEl.innerHTML = `
                <iframe src="${report.fileData}" style="width:100%; height:60vh; border:none; border-radius:6px; background:#fff;" title="${escapeHTML(report.title)}"></iframe>
            `;
        } else {
            contentEl.innerHTML = `
                <img src="${report.fileData}" alt="${escapeHTML(report.title)}" style="max-width:100%; max-height:60vh; object-fit:contain; border-radius:6px; box-shadow:0 4px 16px rgba(0,0,0,0.4);">
            `;
        }
    }

    modal.classList.add("active");
}

function closeDocumentViewerModal() {
    const modal = document.getElementById("documentViewerModal");
    if (modal) modal.classList.remove("active");
    const contentEl = document.getElementById("docViewerContent");
    if (contentEl) contentEl.innerHTML = "";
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

    const reviewPayload = {
        requestId,
        userId: document.getElementById("reviewStudentId")?.value || "",
        sessionUid: allMoRequests.find((request) => request.id === requestId)?.sessionUid || "",
        moDecision: decisionType,
        moTriageAction: triageAction,
        moPrescription: prescription,
        moRemarks: decisionType === "need_info" ? (promptText || remarks) : remarks,
        needInfoPrompt: promptText,
        moDecidedAt: firebase.firestore.FieldValue.serverTimestamp(),
        moDoctorName: currentMoData?.name || "Medical Officer",
        moDoctorId: currentMoUser?.uid || "",
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    try {
        const batch = db.batch();
        batch.set(db.collection("clinical_reviews").doc(requestId), reviewPayload, { merge: true });
        batch.update(db.collection("medical_requests").doc(requestId), {
            status: nextStatus,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        await batch.commit();

        closeClinicalReviewModal();
        const successMsg = decisionType === "approved"
            ? "Prescription approved & recorded successfully."
            : (decisionType === "need_info" ? "Inquiry sent to student's dashboard." : "Request marked as declined / referred.");

        showToast("Clinical Decision Saved", successMsg, "success");

    } catch (err) {
        console.error("Clinical decision error:", err);
        showToast("Update Failed", "The clinical decision was not saved to Firebase. Check your connection and account permissions, then try again.", "error");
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
                let medicalProfileLoadFailed = false;

                for (const doc of snapshot.docs) {
                    const userData = doc.data() || {};
                    let medicalData = {};
                    try {
                        const medDoc = await db.collection("medical_profiles").doc(doc.id).get();
                        if (medDoc.exists) medicalData = medDoc.data() || {};
                    } catch (error) {
                        medicalProfileLoadFailed = true;
                        console.error(`Medical profile loading failed for ${doc.id}:`, error);
                    }

                    profiles.push({
                        id: doc.id,
                        name: userData.name || "Student",
                        collegeId: userData.collegeId || "-",
                        department: userData.department || "-",
                        phone: userData.phone || "-",
                        bloodGroup: medicalData.bloodGroup || "",
                        allergies: medicalData.allergies || "",
                        conditions: medicalData.conditions || "",
                        emergencyContactName: medicalData.emergencyContactName || "",
                        emergencyContactPhone: medicalData.emergencyContactPhone || "",
                        reports: medicalData.reports || [],
                        userReports: medicalData.userReports || []
                    });
                }

                if (medicalProfileLoadFailed) {
                    showToast("Medical Profiles Unavailable", "Some student health details could not be loaded. Check the connection and permissions.", "warning");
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
                            ${rep.prescription ? `<div style="color:var(--primary); font-size:11.5px; margin-top:2px;"><svg class="icon icon-sm" aria-hidden="true"><use href="#icon-pill"></use></svg> ${escapeHTML(rep.prescription)}</div>` : ''}
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }

    // Student-uploaded past medical records / allergy scans
    let userReportsHTML = "";
    if (student.userReports && student.userReports.length > 0) {
        userReportsHTML = `
            <div style="margin-top: 10px; border-top: 1px dashed var(--border); padding-top: 8px;">
                <strong style="font-size: 12px; color: var(--danger);"><svg class="icon" aria-hidden="true"><use href="#icon-file-text"></use></svg> Student-Uploaded Past Reports &amp; Allergy Scans (${student.userReports.length}):</strong>
                <div style="display:flex; flex-direction:column; gap:6px; margin-top:6px; max-height:130px; overflow-y:auto;">
                    ${student.userReports.map(rep => `
                        <div style="background:var(--surface); border:1px solid var(--border); border-radius:4px; padding:6px 8px; font-size:12px; display:flex; justify-content:space-between; align-items:center;">
                            <div style="flex:1; min-width:0;">
                                <div style="font-weight:700; color:var(--text); text-overflow:ellipsis; overflow:hidden; white-space:nowrap;">${escapeHTML(rep.title)}</div>
                                <div style="color:var(--text-secondary); font-size:11px;">
                                    ${escapeHTML(rep.category || 'Record')} ${rep.conditionTag ? `• <svg class="icon icon-sm icon-danger" aria-hidden="true"><use href="#icon-alert"></use></svg> ${escapeHTML(rep.conditionTag)}` : ''} • ${escapeHTML(rep.reportDate || '-')}
                                </div>
                            </div>
                            <button type="button" class="admin-btn" style="padding:2px 8px; font-size:11px; flex-shrink:0;" onclick='openMoDocumentViewer(${JSON.stringify(rep)})'>
                                <svg class="icon" aria-hidden="true"><use href="#icon-eye"></use></svg> View
                            </button>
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
                ${student.bloodGroup ? `<span class="health-profile-badge" style="font-weight:700;"><svg class="icon icon-danger" aria-hidden="true"><use href="#icon-droplet"></use></svg> ${escapeHTML(student.bloodGroup)}</span>` : ''}
            </div>

            <div class="admin-card-body">
                <p><strong>Department:</strong> ${escapeHTML(student.department)}</p>
                <p><strong>Mobile:</strong> ${escapeHTML(student.phone)}</p>
                ${student.allergies ? `<p style="color:var(--danger); display:flex; align-items:center; gap:5px;"><strong>Known Allergies:</strong> <svg class="icon icon-danger" aria-hidden="true"><use href="#icon-alert"></use></svg> ${escapeHTML(student.allergies)}</p>` : '<p style="color:var(--muted);"><strong>Known Allergies:</strong> None reported</p>'}
                ${student.conditions ? `<p><strong>Chronic Conditions:</strong> ${escapeHTML(student.conditions)}</p>` : ''}
                ${student.emergencyContactPhone ? `<p><strong>Emergency Contact:</strong> ${escapeHTML(student.emergencyContactName || 'Kin')} (${escapeHTML(student.emergencyContactPhone)})</p>` : ''}
                ${reportsTimelineHTML}
                ${userReportsHTML}
            </div>

            <div class="admin-actions">
                <button type="button" class="admin-btn success" onclick="openAddReportModal('${student.id}', '${escapeHTML(student.name)}', '${escapeHTML(student.collegeId)}')">
                    <svg class="icon" aria-hidden="true"><use href="#icon-file-text"></use></svg> Add Clinical Report
                </button>
                ${cleanPhone ? `
                    <a href="tel:+91${cleanPhone}" class="admin-btn" style="text-align:center; text-decoration:none;">
                        <svg class="icon" aria-hidden="true"><use href="#icon-phone"></use></svg> Call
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
        doctorName: currentMoData?.name || "Medical Officer",
        doctorId: currentMoUser?.uid || "",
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

let deferredInstallPrompt = null;

window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
});

async function triggerPwaInstall() {
    if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const { outcome } = await deferredInstallPrompt.userChoice;
        console.log("PWA install outcome:", outcome);
        deferredInstallPrompt = null;
        closeDownloadModal();
    } else {
        openDownloadModal();
    }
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
