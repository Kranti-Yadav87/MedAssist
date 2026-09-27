// ========================================
// REC MedAssist - Student & Staff Dashboard (Pro Edition)
// ========================================

let currentUser = null;
let currentUserData = null;
let userHealthProfile = {
    bloodGroup: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    allergies: "",
    conditions: ""
};
let selectedService = "";
let requestSubmitting = false;

// ========================================
// TOAST NOTIFICATION SYSTEM
// ========================================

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

    // Trigger enter animation
    requestAnimationFrame(() => {
        toast.classList.add("show");
    });

    const timer = setTimeout(() => {
        toast.classList.remove("show");
        setTimeout(() => toast.remove(), 350);
    }, duration);

    toast.addEventListener("mouseenter", () => clearTimeout(timer));
}

// ========================================
// WEB AUDIO SOUND SYNTHESIZER
// ========================================

function playAudioBeep(freq = 880, duration = 0.15, type = "sine") {
    try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + duration);
    } catch (e) {
        // Audio playback restricted until user gesture
    }
}

// ========================================
// OFFLINE / ONLINE DETECTION
// ========================================

function initNetworkMonitor() {
    const banner = document.getElementById("offlineBanner");
    function updateOnlineStatus() {
        if (!navigator.onLine) {
            if (banner) banner.classList.add("active");
            showToast("Offline Mode", "Network lost. Emergency helpline numbers (112 / 108) are active.", "warning");
        } else {
            if (banner) banner.classList.remove("active");
            showToast("Online", "Connected to campus network.", "success", 2500);
        }
    }
    window.addEventListener("online", updateOnlineStatus);
    window.addEventListener("offline", updateOnlineStatus);
    if (!navigator.onLine && banner) banner.classList.add("active");
}

// ========================================
// STUDENT COORDINATORS (Emergency Call)
// ========================================

const STUDENT_COORDINATORS = [
    {
        name: "Kranti Yadav",
        role: "Student Coordinator",
        phone: "8787260787"
    },
    {
        name: "Vinay Kumar",
        role: "Student Coordinator",
        phone: "9453310413"
    }
];

// ========================================
// CAMPUS DISPENSARY INVENTORY DIRECTORY
// ========================================

const DISPENSARY_INVENTORY = [
    { name: "Paracetamol 500mg", type: "Pain & Fever Tablet", stock: "in", info: "Packets available at counter" },
    { name: "ORS Electrolyte Powder", type: "Rehydration Sachet", stock: "in", info: "Multiple sachets ready" },
    { name: "Betadine Antiseptic Solution", type: "Wound Cleanser (100ml)", stock: "in", info: "Dressing station" },
    { name: "Sterile Gauze & Bandage", type: "First Aid Dressing", stock: "in", info: "Rolls & cotton swabs ready" },
    { name: "Salbutamol Inhaler (100mcg)", type: "Asthma Emergency", stock: "in", info: "Health centre emergency kit" },
    { name: "Digene / Gelusil", type: "Antacid Tablets", stock: "in", info: "Acidity & heartburn relief" },
    { name: "Volini Pain Relief Spray", type: "Sprain & Muscle Relief", stock: "low", info: "Limited stock available" },
    { name: "Burnol Antiseptic Cream", type: "Burn Relief Ointment", stock: "in", info: "Minor burn application" },
    { name: "Digital Pulse Oximeter", type: "SpO2 & Pulse Check", stock: "in", info: "Available at desk" },
    { name: "BP Monitor (Sphygmomanometer)", type: "Blood Pressure Vitals", stock: "in", info: "Duty room checkup" }
];

function renderDispensaryItems(items = DISPENSARY_INVENTORY) {
    const grid = document.getElementById("dispensaryGrid");
    if (!grid) return;

    if (!items.length) {
        grid.innerHTML = '<p class="muted" style="grid-column: 1 / -1; text-align: center; padding: 20px;">No matching medicines found in dispensary stock.</p>';
        return;
    }

    grid.innerHTML = items.map(item => `
        <div class="inventory-card">
            <div>
                <h4>${escapeHTML(item.name)}</h4>
                <p>${escapeHTML(item.type)} • <span class="muted">${escapeHTML(item.info)}</span></p>
            </div>
            <span class="stock-pill ${item.stock === 'in' ? 'stock-in' : 'stock-low'}">
                ${item.stock === 'in' ? 'In Stock' : 'Low Stock'}
            </span>
        </div>
    `).join("");
}

function filterDispensaryItems(query) {
    const q = (query || "").trim().toLowerCase();
    if (!q) {
        renderDispensaryItems(DISPENSARY_INVENTORY);
        return;
    }
    const filtered = DISPENSARY_INVENTORY.filter(item =>
        item.name.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q) ||
        item.info.toLowerCase().includes(q)
    );
    renderDispensaryItems(filtered);
}

// ========================================
// MEDASSIST AI - SYMPTOM TRIAGE KNOWLEDGE
// ========================================

const TRIAGE_DATA = {
    bleeding: {
        title: "Severe Bleeding / Open Wound",
        severity: "urgent",
        severityLabel: "Urgent Priority",
        service: "Wound Dressing",
        dos: [
            "Apply continuous, firm direct pressure with a sterile gauze or clean cloth.",
            "Elevate the injured limb above heart level to slow down blood flow.",
            "Keep the patient calm, seated or lying down to prevent shock."
        ],
        donts: [
            "Do NOT remove embedded objects (e.g. glass shards); stabilize around them.",
            "Do NOT use dirty rags or touch the open wound with unwashed hands."
        ]
    },
    burn: {
        title: "Thermal or Chemical Burn",
        severity: "urgent",
        severityLabel: "Urgent Priority",
        service: "First Aid",
        dos: [
            "Immediately hold the burn under cool, gentle running water for 10-15 minutes.",
            "Gently remove tight jewellery or rings before swelling starts.",
            "Cover loosely with a clean, dry, non-stick dressing."
        ],
        donts: [
            "NEVER apply ice, toothpaste, butter, or oil to a burn.",
            "Do NOT pop or puncture blisters under any circumstances."
        ]
    },
    fever: {
        title: "High Fever with Chills / Body Ache",
        severity: "mild",
        severityLabel: "Moderate Priority",
        service: "Fever / Minor Illness",
        dos: [
            "Rest in a well-ventilated room with light, breathable clothing.",
            "Hydrate continuously with room-temperature water or ORS electrolytes.",
            "Apply cool wet sponging on forehead and neck if temperature exceeds 101°F."
        ],
        donts: [
            "Do NOT take heavy unprescribed antibiotics without consultation.",
            "Avoid wrapping in multiple heavy blankets when shivering."
        ]
    },
    asthma: {
        title: "Asthma Attack / Acute Shortness of Breath",
        severity: "emergency",
        severityLabel: "Emergency Priority",
        service: "Emergency Assistance",
        dos: [
            "Help the person sit upright immediately; do NOT let them lie flat.",
            "Assist them with 2-4 puffs of their Salbutamol inhaler with spacer.",
            "Loosen collar buttons, neckties, and tight belts.",
            "Keep surrounding crowds away to ensure optimal fresh air flow."
        ],
        donts: [
            "Do NOT leave the person alone.",
            "Do NOT give oral medicines or water while struggling to breathe."
        ]
    },
    fainting: {
        title: "Fainting / Syncope / Sudden Dizziness",
        severity: "urgent",
        severityLabel: "Urgent Priority",
        service: "First Aid",
        dos: [
            "Position the person flat on their back and elevate legs ~12 inches.",
            "Check for normal breathing and loosen tight clothing around neck.",
            "If vomiting occurs, turn them onto their side (recovery position)."
        ],
        donts: [
            "Do NOT try to stand them up immediately after regaining consciousness.",
            "Do NOT give water or food until fully alert and seated safely."
        ]
    },
    sprain: {
        title: "Suspected Fracture / Severe Joint Sprain",
        severity: "urgent",
        severityLabel: "Urgent Support",
        service: "Minor Injury",
        dos: [
            "Follow the R.I.C.E protocol: Rest, Ice pack (wrapped in cloth), Compression, Elevation.",
            "Immobilize the limb and keep weight off the joint completely.",
            "Request wheelchair or stretcher assistance for transport to medical centre."
        ],
        donts: [
            "Do NOT attempt to force or straighten a deformed bone or dislocated joint.",
            "Do NOT massage or apply deep heat to an acutely swollen sprain."
        ]
    },
    vomiting: {
        title: "Severe Vomiting / Food Poisoning",
        severity: "mild",
        severityLabel: "Moderate Priority",
        service: "Vomiting / Nausea",
        dos: [
            "Rest the stomach for 20-30 minutes following an episode of vomiting.",
            "Take small, slow sips of ORS solution, electrolyte water, or clear broth.",
            "Sit in an upright or inclined posture to reduce nausea."
        ],
        donts: [
            "Do NOT gulp large volumes of liquid at once.",
            "Avoid dairy products, caffeine, and spicy or fried hostel food."
        ]
    },
    dehydration: {
        title: "Heat Exhaustion / Dehydration",
        severity: "urgent",
        severityLabel: "Urgent Priority",
        service: "First Aid",
        dos: [
            "Move immediately to a cool, shaded, air-conditioned or ventilated room.",
            "Sip cool water with ORS or glucose slowly.",
            "Loosen outer clothing and sponge arms/neck with a damp cloth."
        ],
        donts: [
            "Do NOT drink ice-cold water rapidly, which can cause severe stomach cramps.",
            "Do NOT continue physical exertion in direct sunlight."
        ]
    }
};

function selectTriageSymptom(key) {
    const data = TRIAGE_DATA[key];
    if (!data) return;

    // Highlight chip
    document.querySelectorAll(".symptom-chip").forEach(chip => chip.classList.remove("active"));
    const activeChip = Array.from(document.querySelectorAll(".symptom-chip")).find(c =>
        c.getAttribute("onclick")?.includes(`'${key}'`)
    );
    if (activeChip) activeChip.classList.add("active");

    const resultArea = document.getElementById("triageResultArea");
    if (!resultArea) return;

    const severityClass = `severity-${data.severity}`;

    resultArea.innerHTML = `
        <div class="triage-result-card">
            <div class="triage-result-header">
                <div>
                    <h3 style="font-size: 16px; margin-bottom: 2px;">${escapeHTML(data.title)}</h3>
                    <span class="muted" style="font-size: 12.5px;">Recommended service: <strong>${escapeHTML(data.service)}</strong></span>
                </div>
                <span class="triage-severity ${severityClass}">
                    ● ${escapeHTML(data.severityLabel)}
                </span>
            </div>

            <div class="triage-advice-grid">
                <div class="advice-col dos">
                    <h4>✅ Immediate Do's</h4>
                    <ul>
                        ${data.dos.map(item => `<li>${escapeHTML(item)}</li>`).join("")}
                    </ul>
                </div>
                <div class="advice-col donts">
                    <h4>❌ Critical Don'ts</h4>
                    <ul>
                        ${data.donts.map(item => `<li>${escapeHTML(item)}</li>`).join("")}
                    </ul>
                </div>
            </div>

            <div class="triage-action-bar">
                <button
                    type="button"
                    class="triage-request-btn"
                    onclick="openRequest('${escapeHTML(data.service)}', '${data.severity === 'emergency' ? 'urgent' : 'normal'}', '${escapeHTML(data.title)}')"
                >
                    <svg aria-hidden="true" style="width: 16px; height: 16px;"><use href="#medical"></use></svg>
                    <span>Request ${escapeHTML(data.service)} Now</span>
                </button>
                <button
                    type="button"
                    class="secondary-btn"
                    style="padding: 10px 16px; font-size: 13px;"
                    onclick="document.getElementById('dispensarySection')?.scrollIntoView({behavior: 'smooth'})"
                >
                    Check Dispensary Medicines
                </button>
            </div>
        </div>
    `;

    resultArea.style.display = "block";
}

// ========================================
// 1-TAP SOS EMERGENCY COUNTDOWN SYSTEM
// ========================================

let sosInterval = null;
let sosRemaining = 5;

function startSosCountdown() {
    sosRemaining = 5;
    const timerNum = document.getElementById("sosTimerNumber");
    if (timerNum) timerNum.textContent = "5";

    const modal = document.getElementById("sosCountdownModal");
    if (modal) modal.classList.add("active");

    playAudioBeep(880, 0.2, "triangle");

    if (sosInterval) clearInterval(sosInterval);

    sosInterval = setInterval(() => {
        sosRemaining--;
        if (timerNum) timerNum.textContent = String(sosRemaining);
        playAudioBeep(700 + (5 - sosRemaining) * 100, 0.12, "triangle");

        if (sosRemaining <= 0) {
            clearInterval(sosInterval);
            sosInterval = null;
            dispatchInstantSos();
        }
    }, 1000);
}

function cancelSosCountdown() {
    if (sosInterval) {
        clearInterval(sosInterval);
        sosInterval = null;
    }
    const modal = document.getElementById("sosCountdownModal");
    if (modal) modal.classList.remove("active");
    showToast("SOS Alert Cancelled", "Emergency alert was cancelled.", "info", 3000);
}

async function dispatchInstantSos() {
    const modal = document.getElementById("sosCountdownModal");
    if (modal) modal.classList.remove("active");

    showToast("Emergency Dispatched", "Campus coordinators and emergency team alerted!", "error", 6000);
    playAudioBeep(1100, 0.4, "sawtooth");

    // Open coordinator call modal for immediate phone support
    openEmergency();

    // Auto-create urgent emergency request in Firestore
    if (currentUser && currentUserData) {
        try {
            await db.collection("medical_requests").add({
                userId: currentUser.uid,
                userName: currentUserData.name || currentUser.displayName || "User",
                collegeId: currentUserData.collegeId || "",
                phone: currentUserData.phone || "",
                role: currentUserData.role || "Student",
                bloodGroup: userHealthProfile.bloodGroup || currentUserData.bloodGroup || "",
                allergies: userHealthProfile.allergies || currentUserData.allergies || "",
                emergencyContact: userHealthProfile.emergencyContactPhone || currentUserData.emergencyContactPhone || "",
                requestType: "Emergency Assistance",
                location: "Hostel / Academic Area (SOS 1-Tap Trigger)",
                room: "Immediate Location Tracking Requested",
                description: "CRITICAL 1-TAP SOS TRIGGERED. Immediate responder dispatch required.",
                priority: "urgent",
                status: "pending",
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            loadMyRequests();
        } catch (e) {
            console.error("SOS Firestore error:", e);
        }
    }
}

// ========================================
// STUDENT MEDICAL ID (HEALTH PASSPORT)
// ========================================

function openMedicalPassport() {
    const modal = document.getElementById("medicalPassportModal");
    if (!modal) return;

    // Prepopulate
    const contactName = document.getElementById("emergencyContactName");
    const contactPhone = document.getElementById("emergencyContactPhone");
    const allergies = document.getElementById("healthAllergies");
    const conditions = document.getElementById("healthConditions");

    if (contactName) contactName.value = userHealthProfile.emergencyContactName || "";
    if (contactPhone) contactPhone.value = userHealthProfile.emergencyContactPhone || "";
    if (allergies) allergies.value = userHealthProfile.allergies || "";
    if (conditions) conditions.value = userHealthProfile.conditions || "";

    if (userHealthProfile.bloodGroup) {
        selectBloodGroup(userHealthProfile.bloodGroup);
    }

    modal.classList.add("active");
}

function closeMedicalPassport() {
    const modal = document.getElementById("medicalPassportModal");
    if (modal) modal.classList.remove("active");
}

function selectBloodGroup(group) {
    const input = document.getElementById("healthBloodGroup");
    if (input) input.value = group;

    document.querySelectorAll(".blood-btn").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.blood === group);
    });
}

async function saveMedicalPassport(event) {
    if (event) event.preventDefault();

    const blood = document.getElementById("healthBloodGroup")?.value.trim() || "";
    const name = document.getElementById("emergencyContactName")?.value.trim() || "";
    const phone = document.getElementById("emergencyContactPhone")?.value.trim() || "";
    const allergies = document.getElementById("healthAllergies")?.value.trim() || "";
    const conditions = document.getElementById("healthConditions")?.value.trim() || "";

    userHealthProfile = {
        bloodGroup: blood,
        emergencyContactName: name,
        emergencyContactPhone: phone,
        allergies: allergies,
        conditions: conditions
    };

    // Save to localStorage
    localStorage.setItem(`rec_health_passport_${currentUser?.uid}`, JSON.stringify(userHealthProfile));

    // Update in Firestore
    if (currentUser) {
        try {
            await db.collection("users").doc(currentUser.uid).update({
                bloodGroup: blood,
                emergencyContactName: name,
                emergencyContactPhone: phone,
                allergies: allergies,
                conditions: conditions,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        } catch (e) {
            console.warn("Could not save health passport to Firestore directly:", e);
        }
    }

    updateHealthBadgeDisplay();
    closeMedicalPassport();
    showToast("Medical ID Saved", "Your emergency health profile has been updated.", "success");
}

function loadSavedHealthProfile() {
    if (!currentUser) return;

    // First try localStorage
    const local = localStorage.getItem(`rec_health_passport_${currentUser.uid}`);
    if (local) {
        try {
            userHealthProfile = { ...userHealthProfile, ...JSON.parse(local) };
        } catch (e) {}
    }

    // Merge with Firestore profile if present
    if (currentUserData) {
        if (currentUserData.bloodGroup) userHealthProfile.bloodGroup = currentUserData.bloodGroup;
        if (currentUserData.emergencyContactName) userHealthProfile.emergencyContactName = currentUserData.emergencyContactName;
        if (currentUserData.emergencyContactPhone) userHealthProfile.emergencyContactPhone = currentUserData.emergencyContactPhone;
        if (currentUserData.allergies) userHealthProfile.allergies = currentUserData.allergies;
        if (currentUserData.conditions) userHealthProfile.conditions = currentUserData.conditions;
    }

    updateHealthBadgeDisplay();
}

function updateHealthBadgeDisplay() {
    const badge = document.getElementById("requestHealthBadge");
    const badgeText = document.getElementById("requestHealthBadgeText");
    if (!badge || !badgeText) return;

    if (userHealthProfile.bloodGroup || userHealthProfile.allergies) {
        const parts = [];
        if (userHealthProfile.bloodGroup) parts.push(`Blood: ${userHealthProfile.bloodGroup}`);
        if (userHealthProfile.allergies) parts.push(`Allergies: ${userHealthProfile.allergies}`);
        badgeText.textContent = `Medical ID Attached: ${parts.join(" • ")}`;
        badge.style.display = "inline-flex";
    } else {
        badge.style.display = "none";
    }
}

// ========================================
// MY REQUESTS - FILTER STATE
// ========================================

let allMyRequests = [];
let myRequestsFilter = "all";

// ========================================
// AUTHENTICATION & USER PROFILE
// ========================================

function initDemoStudentSession(role = "Student") {
    currentUser = {
        uid: "demo-student-uid-rec",
        email: "student@rec.ac.in",
        displayName: localStorage.getItem("medassist-demo-name") || (role === "Staff" ? "Vinay Kumar (Staff)" : "Ayushka Yadav (Student)")
    };
    currentUserData = {
        name: currentUser.displayName,
        email: role === "Staff" ? "staff@rec.ac.in" : "student@rec.ac.in",
        role: role,
        collegeId: role === "Staff" ? "STAFF042" : "REC/CSE/2022/042",
        department: role === "Staff" ? "Health Center" : "CSE",
        phone: role === "Staff" ? "+91 9453310413" : "+91 8318024748",
        bloodGroup: "B+",
        allergies: "None reported",
        conditions: "None",
        emergencyContactPhone: "+91 7052183114",
        approvalStatus: "approved"
    };

    initNetworkMonitor();
    renderDispensaryItems();

    const userName = document.getElementById("userName");
    const userRole = document.getElementById("userRole");
    if (userName) userName.textContent = currentUserData.name;
    if (userRole) userRole.textContent = currentUserData.role;

    loadSavedHealthProfile();
    document.body.classList.toggle("role-staff", role === "Staff");
    if (role === "Staff") loadManageRequests();
    showToast("Portal Active", `Welcome back, ${currentUserData.name}!`, "success");
    loadMyRequests();
}

function initDemoAdminSessionOnDashboard() {
    currentUser = {
        uid: "demo-admin-uid-rec",
        email: "yadavkranti921@gmail.com",
        displayName: localStorage.getItem("medassist-user-name") || "Kranti Yadav (Admin)"
    };
    currentUserData = {
        name: currentUser.displayName,
        email: "yadavkranti921@gmail.com",
        role: "Admin",
        collegeId: "ADMIN001",
        department: "Medical Command",
        phone: "+91 8787260787",
        bloodGroup: "O+",
        allergies: "None reported",
        conditions: "None",
        emergencyContactPhone: "+91 9453310413",
        approvalStatus: "approved"
    };

    initNetworkMonitor();
    renderDispensaryItems();

    const userName = document.getElementById("userName");
    const userRole = document.getElementById("userRole");
    if (userName) userName.textContent = currentUserData.name;
    if (userRole) userRole.textContent = "Admin";

    loadSavedHealthProfile();
    document.body.classList.add("role-admin", "role-staff");
    loadManageRequests();
    loadMyRequests();
    showToast("Dispensary Portal", `Viewing as Administrator: ${currentUserData.name}`, "info");
}

auth.onAuthStateChanged(async (user) => {
    if (!user) {
        // Fallback for direct demo testing
        const demoRole = localStorage.getItem("medassist-demo-role") || localStorage.getItem("medassist-user-role");
        if (demoRole === "Admin") {
            initDemoAdminSessionOnDashboard();
            return;
        } else if (demoRole === "Student" || demoRole === "Staff") {
            initDemoStudentSession(demoRole);
            return;
        }
        window.location.href = "index.html";
        return;
    }

    currentUser = user;
    initNetworkMonitor();
    renderDispensaryItems();

    try {
        const cleanPhone = (user.phoneNumber || localStorage.getItem("medassist-user-phone") || "").replace(/\D/g, "").slice(-10);
        const storedRole = localStorage.getItem("medassist-user-role") || localStorage.getItem("medassist-demo-role");

        let userDoc = await db
            .collection("users")
            .doc(user.uid)
            .get();

        if (!userDoc.exists) {
            // Check stored target user ID
            const storedUserId = localStorage.getItem("medassist-user-id");
            if (storedUserId && storedUserId !== user.uid) {
                try {
                    const candidate = await db.collection("users").doc(storedUserId).get();
                    if (candidate.exists) userDoc = candidate;
                } catch (e) {}
            }
        }

        if (!userDoc.exists && cleanPhone) {
            // Check phone index
            try {
                const phoneIdx = await db.collection("phone_index").doc(cleanPhone).get();
                if (phoneIdx.exists && phoneIdx.data().uid) {
                    const candidate = await db.collection("users").doc(phoneIdx.data().uid).get();
                    if (candidate.exists) userDoc = candidate;
                }
            } catch (e) {}
        }

        if (!userDoc.exists) {
            let foundDoc = null;
            if (cleanPhone) {
                try {
                    const snap = await db.collection("users").where("phone", "==", `+91${cleanPhone}`).limit(1).get();
                    if (!snap.empty) foundDoc = snap.docs[0].data();
                } catch (e) {}
            }

            if (foundDoc) {
                currentUserData = foundDoc;
            } else {
                const isDemoAdmin = cleanPhone === "8787260787" || storedRole === "Admin" || (user.email && user.email.toLowerCase() === "yadavkranti921@gmail.com");
                const isDemoStaff = cleanPhone === "9453310413" || storedRole === "Staff" || (user.email && user.email.toLowerCase() === "staff@rec.ac.in");
                const isDemoStudent = cleanPhone === "8318024748" || storedRole === "Student" || (user.email && user.email.toLowerCase() === "student@rec.ac.in");

                if (isDemoAdmin) {
                    currentUserData = {
                        name: localStorage.getItem("medassist-user-name") || "Kranti Yadav (Admin)",
                        email: user.email || "yadavkranti921@gmail.com",
                        role: "Admin",
                        collegeId: "ADMIN001",
                        department: "Medical Command",
                        phone: `+91${cleanPhone || "8787260787"}`,
                        bloodGroup: "O+",
                        approvalStatus: "approved",
                        createdAt: firebase.firestore.FieldValue.serverTimestamp()
                    };
                } else if (isDemoStaff) {
                    currentUserData = {
                        name: localStorage.getItem("medassist-user-name") || "Vinay Kumar (Staff)",
                        email: user.email || "staff@rec.ac.in",
                        role: "Staff",
                        collegeId: "STAFF042",
                        department: "Health Center",
                        phone: `+91${cleanPhone || "9453310413"}`,
                        bloodGroup: "B+",
                        approvalStatus: "approved",
                        createdAt: firebase.firestore.FieldValue.serverTimestamp()
                    };
                } else if (isDemoStudent) {
                    currentUserData = {
                        name: localStorage.getItem("medassist-user-name") || "Ayushka Yadav (Student)",
                        email: user.email || "student@rec.ac.in",
                        role: "Student",
                        collegeId: "REC/CSE/2022/042",
                        department: "CSE",
                        phone: `+91${cleanPhone || "8318024748"}`,
                        bloodGroup: "B+",
                        approvalStatus: "approved",
                        createdAt: firebase.firestore.FieldValue.serverTimestamp()
                    };
                } else {
                    showToast("Account Not Found", "No registered account found. Please register first.", "error", 5000);
                    await auth.signOut();
                    setTimeout(() => { window.location.href = "index.html"; }, 1200);
                    return;
                }
            }
        } else {
            currentUserData = userDoc.data();
        }

        // Validate allowed roles: Student, Staff, and Admin
        if (!["Student", "Staff", "Admin"].includes(currentUserData.role)) {
            await auth.signOut();
            window.location.href = "index.html";
            return;
        }

        // Admin accounts are always approved
        if (currentUserData.role === "Admin") {
            currentUserData.approvalStatus = "approved";
        }

        // Demo student auto-approval safeguard
        if (user.email === "student@rec.ac.in" && currentUserData.approvalStatus !== "approved") {
            currentUserData.approvalStatus = "approved";
            try {
                await db.collection("users").doc(user.uid).update({ approvalStatus: "approved" });
            } catch (e) {}
        }

        // Approval Check for non-admins
        if (currentUserData.role !== "Admin") {
            if (currentUserData.approvalStatus === "pending") {
                showToast("Approval Pending", "Your account is awaiting Admin approval.", "warning", 6000);
                await auth.signOut();
                setTimeout(() => { window.location.href = "index.html"; }, 1500);
                return;
            }

            if (currentUserData.approvalStatus === "rejected") {
                showToast("Account Rejected", "Your registration was rejected by Admin.", "error", 6000);
                await auth.signOut();
                setTimeout(() => { window.location.href = "index.html"; }, 1500);
                return;
            }

            if (currentUserData.approvalStatus !== "approved") {
                await auth.signOut();
                window.location.href = "index.html";
                return;
            }
        }

        // Populate Dashboard User Info
        const userName = document.getElementById("userName");
        const userRole = document.getElementById("userRole");

        if (userName) {
            userName.textContent =
                currentUserData.name ||
                user.displayName ||
                (currentUserData.role === "Admin" ? "Administrator" : "User");
        }

        if (userRole) {
            userRole.textContent =
                currentUserData.role || "Student";
        }

        // Load Student Medical Profile
        loadSavedHealthProfile();

        // Enable staff and admin tools / Command Center switcher
        document.body.classList.toggle(
            "role-staff",
            currentUserData.role === "Staff" || currentUserData.role === "Admin"
        );
        document.body.classList.toggle(
            "role-admin",
            currentUserData.role === "Admin"
        );

        if (currentUserData.role === "Staff" || currentUserData.role === "Admin") {
            loadManageRequests();
        }

        // Load user's request history
        loadMyRequests();

        if (currentUserData.role === "Admin") {
            showToast("Dispensary & Services", "Viewing campus services as Administrator.", "info");
        }

    } catch (error) {
        console.error("Dashboard authentication error:", error);
        const demoRole = localStorage.getItem("medassist-demo-role") || localStorage.getItem("medassist-user-role");
        if (demoRole === "Admin") {
            initDemoAdminSessionOnDashboard();
            return;
        } else if (demoRole === "Staff" || demoRole === "Student") {
            initDemoStudentSession(demoRole);
            return;
        }
        showToast("Session Error", "Unable to load your account. Please log in again.", "error");
        try {
            await auth.signOut();
        } catch (e) {}
        window.location.href = "index.html";
    }
});

// ========================================
// ========================================
// OPEN MEDICAL REQUEST MODAL
// ========================================

function openRequest(service, priority = "normal", symptomNote = "") {
    selectedService = service;

    const modal = document.getElementById("requestModal");
    const selectedServiceElement =
        document.getElementById("selectedService");
    const descriptionInput =
        document.getElementById("requestDescription");

    if (!modal) {
        return;
    }

    if (selectedServiceElement) {
        selectedServiceElement.textContent = service;
    }

    if (descriptionInput) {
        descriptionInput.value = symptomNote ? `Symptom reported: ${symptomNote}. ` : "";
    }

    updateHealthBadgeDisplay();

    modal.classList.add("active");

    setTimeout(() => {
        const locationInput =
            document.getElementById("requestLocation");

        if (locationInput) {
            locationInput.focus();
        }
    }, 100);
}

// ========================================
// EMERGENCY REQUEST
// ========================================
// For a serious / urgent situation the fastest
// path is a direct phone call, so the Emergency
// button opens a call-first modal instead of
// jumping straight into the request form.
// ========================================

function openEmergency() {
    const modal = document.getElementById("emergencyModal");

    if (!modal) {
        // Fallback in case the modal markup isn't present
        openRequest("Emergency Assistance", "urgent");
        return;
    }

    renderCoordinatorCallList();

    modal.classList.add("active");
}

function renderCoordinatorCallList() {
    const list = document.getElementById("coordinatorCallList");

    if (!list) {
        return;
    }

    list.innerHTML = STUDENT_COORDINATORS
        .map(
            (coordinator) => `
                <a
                    href="tel:${escapeHTML(coordinator.phone)}"
                    class="coordinator-call-btn"
                >
                    <span class="coordinator-call-icon">
                        <svg aria-hidden="true">
                            <use href="#phone"></use>
                        </svg>
                    </span>

                    <span>
                        <strong>${escapeHTML(coordinator.name)}</strong>
                        <span>
                            Call ${escapeHTML(coordinator.role)}
                        </span>
                    </span>
                </a>
            `
        )
        .join("");
}

function closeEmergencyOptions() {
    const modal = document.getElementById("emergencyModal");

    if (modal) {
        modal.classList.remove("active");
    }
}

function proceedToEmergencyRequest() {
    closeEmergencyOptions();
    openRequest("Emergency Assistance", "urgent");
}

// ========================================
// CLOSE REQUEST MODAL
// ========================================

function closeRequest() {
    const modal = document.getElementById("requestModal");

    if (!modal) {
        return;
    }

    modal.classList.remove("active");

    selectedService = "";

    const form = document.getElementById("requestForm");

    if (form) {
        form.reset();
    }

    const selectedServiceElement =
        document.getElementById("selectedService");

    if (selectedServiceElement) {
        selectedServiceElement.textContent = "";
    }

    const message =
        document.getElementById("requestMessage");

    if (message) {
        message.textContent = "";
        message.style.display = "none";
    }
}

// ========================================
// SUBMIT MEDICAL REQUEST
// ========================================

async function submitMedicalRequest() {
    if (requestSubmitting) {
        return;
    }

    if (!currentUser || !currentUserData) {
        showToast("Error", "Your account information is not ready. Please refresh the page.", "error");
        return;
    }

    if (!selectedService) {
        showToast("Service Required", "Please select a medical service.", "warning");
        return;
    }

    const locationInput =
        document.getElementById("requestLocation");

    const roomInput =
        document.getElementById("requestRoom");

    const descriptionInput =
        document.getElementById("requestDescription");

    const location =
        locationInput?.value.trim() || "";

    const room =
        roomInput?.value.trim() || "";

    const description =
        descriptionInput?.value.trim() || "";

    // --------------------------------
    // Validation
    // --------------------------------

    if (!location) {
        showToast("Location Required", "Please select your current campus location.", "warning");
        locationInput?.focus();
        return;
    }

    if (!room) {
        showToast("Room Required", "Please enter your room / block / exact location.", "warning");
        roomInput?.focus();
        return;
    }

    if (!description) {
        showToast("Description Required", "Please briefly describe your medical requirement.", "warning");
        descriptionInput?.focus();
        return;
    }

    if (description.length < 5) {
        showToast("More Details Needed", "Please provide a little more info about your requirement.", "warning");
        descriptionInput?.focus();
        return;
    }

    requestSubmitting = true;

    const submitButton =
        document.querySelector(
            "#requestModal button[type='submit']"
        );

    const originalButtonText =
        submitButton?.textContent || "Submit Request";

    if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = "Submitting...";
    }

    // --------------------------------
    // Emergency / Ambulance Priority
    // --------------------------------

    const urgentServices = [
        "Emergency Assistance",
        "Ambulance"
    ];

    const isUrgent =
        urgentServices.includes(selectedService);

    try {
        await db.collection("medical_requests").add({
            userId: currentUser.uid,

            userName:
                currentUserData.name ||
                currentUser.displayName ||
                "User",

            collegeId:
                currentUserData.collegeId || "",

            phone:
                currentUserData.phone || "",

            role:
                currentUserData.role || "Student",

            bloodGroup:
                userHealthProfile.bloodGroup ||
                currentUserData.bloodGroup ||
                "",

            allergies:
                userHealthProfile.allergies ||
                currentUserData.allergies ||
                "",

            emergencyContact:
                userHealthProfile.emergencyContactPhone ||
                currentUserData.emergencyContactPhone ||
                "",

            requestType: selectedService,

            location: location,

            room: room,

            description: description,

            priority:
                isUrgent ? "urgent" : "normal",

            status: "pending",

            createdAt:
                firebase.firestore.FieldValue.serverTimestamp(),

            updatedAt:
                firebase.firestore.FieldValue.serverTimestamp()
        });

        // --------------------------------
        // Success Toast & UI Update
        // --------------------------------

        closeRequest();

        if (isUrgent) {
            playAudioBeep(880, 0.3, "sawtooth");
            showToast(
                "Emergency Request Dispatched",
                "Campus coordinators alerted. For life-threatening emergencies, call 112/108 immediately.",
                "error",
                7000
            );
        } else {
            playAudioBeep(659, 0.2, "sine");
            showToast(
                "Request Submitted",
                "Medical assistance request registered. Track status in My Requests.",
                "success"
            );
        }

        // --------------------------------
        // Refresh request history
        // --------------------------------

        loadMyRequests();

    } catch (error) {
        console.error(
            "Medical request submission error:",
            error
        );

        let message =
            "Unable to submit your request. Please try again.";

        if (
            error.code === "permission-denied" ||
            error.message
                ?.toLowerCase()
                .includes("permission")
        ) {
            message =
                "Request submission was blocked by database security rules.";
        }

        showToast("Submission Failed", message, "error");

    } finally {
        requestSubmitting = false;

        if (submitButton) {
            submitButton.disabled = false;
            submitButton.textContent =
                originalButtonText;
        }
    }
}

// ========================================
// MY REQUESTS - LIVE HISTORY
// ========================================

function loadMyRequests() {
    if (!currentUser) {
        return;
    }

    const container =
        document.getElementById("myRequestsContainer");

    if (!container) {
        // The HTML section will be added in the
        // next dashboard.html update.
        return;
    }

    container.innerHTML = `
        <div class="request-loading">
            Loading your requests...
        </div>
    `;

    db.collection("medical_requests")
        .where("userId", "==", currentUser.uid)
        .limit(100)
        .onSnapshot(
            (snapshot) => {
                if (snapshot.empty) {
                    container.innerHTML = `
                        <div class="empty-request-state">
                            <div class="empty-request-icon">
                                <svg aria-hidden="true">
                                    <use href="#medical"></use>
                                </svg>
                            </div>

                            <h3>No requests yet</h3>

                            <p>
                                Your medical assistance requests
                                will appear here.
                            </p>
                        </div>
                    `;

                    return;
                }

                const requests = [];
                let cancelledLocalList = [];
                try {
                    cancelledLocalList = JSON.parse(localStorage.getItem("rec_cancelled_requests") || "[]");
                } catch(e) {}

                snapshot.forEach((doc) => {
                    const data = doc.data() || {};
                    const isCancelled = cancelledLocalList.includes(doc.id) || data.status === "cancelled";
                    requests.push({
                        id: doc.id,
                        ...data,
                        status: isCancelled ? "cancelled" : (data.status || "pending")
                    });
                });

                // --------------------------------
                // Sort newest first
                // --------------------------------
                requests.sort((a, b) => {
                    const aTime =
                        a.createdAt?.toMillis?.() || 0;

                    const bTime =
                        b.createdAt?.toMillis?.() || 0;

                    return bTime - aTime;
                });

                allMyRequests = requests;

                renderMyRequests();
            },

            (error) => {
                console.error(
                    "My requests loading error:",
                    error
                );

                container.innerHTML = `
                    <div class="empty-request-state">
                        <h3>Unable to load requests</h3>
                        <p>
                            Please refresh the page and try again.
                        </p>
                    </div>
                `;
            }
        );
}

// ========================================
// RENDER / FILTER MY REQUESTS
// ========================================

function renderMyRequests() {
    const container =
        document.getElementById("myRequestsContainer");

    if (!container) {
        return;
    }

    const filtered =
        myRequestsFilter === "all"
            ? allMyRequests
            : allMyRequests.filter(
                  (request) =>
                      (request.status || "pending") ===
                      myRequestsFilter
              );

    if (!allMyRequests.length) {
        container.innerHTML = `
            <div class="empty-request-state">
                <div class="empty-request-icon">
                    <svg aria-hidden="true">
                        <use href="#medical"></use>
                    </svg>
                </div>

                <h3>No requests yet</h3>

                <p>
                    Your medical assistance requests
                    will appear here.
                </p>
            </div>
        `;

        return;
    }

    if (!filtered.length) {
        container.innerHTML = `
            <div class="empty-request-state">
                <h3>No requests in this category</h3>
                <p>Try a different filter above.</p>
            </div>
        `;

        return;
    }

    container.innerHTML =
        filtered
            .map(createMyRequestCard)
            .join("");
}

function filterMyRequests(filter, buttonEl) {
    myRequestsFilter = filter;

    document
        .querySelectorAll(".filter-tab")
        .forEach((tab) => tab.classList.remove("active"));

    if (buttonEl) {
        buttonEl.classList.add("active");
    }

    renderMyRequests();
}

// ========================================
// CREATE STUDENT REQUEST CARD
// ========================================

function createMyRequestCard(request) {
    const status =
        request.status || "pending";

    const priority =
        request.priority || "normal";

    const service =
        escapeHTML(
            request.requestType ||
            "Medical Assistance"
        );

    const location =
        escapeHTML(
            request.location ||
            "Location not specified"
        );

    const room =
        escapeHTML(
            request.room ||
            ""
        );

    const description =
        escapeHTML(
            request.description ||
            ""
        );

    const date =
        formatRequestDate(
            request.createdAt
        );

    const statusText =
        formatRequestStatus(status);

    const statusClass =
        getStatusClass(status);

    const priorityHTML =
        priority === "urgent"
            ? `
                <span class="request-priority urgent">
                    Urgent
                </span>
            `
            : "";

    const healthBadgesHTML = (request.bloodGroup || request.allergies)
        ? `
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
                ${request.bloodGroup ? `<span class="health-profile-badge">🩸 Blood: ${escapeHTML(request.bloodGroup)}</span>` : ""}
                ${request.allergies ? `<span class="health-profile-badge" style="background:var(--danger-light);color:var(--danger);">⚠️ Allergy: ${escapeHTML(request.allergies)}</span>` : ""}
            </div>
        `
        : "";

    const cancelBtnHTML = (status === 'pending')
        ? `
            <div class="request-card-actions">
                <button type="button" class="btn-cancel-req" onclick="cancelMyRequest('${request.id}')">
                    ✕ Cancel Request
                </button>
            </div>
        `
        : "";

    const livePulseDot = `<span class="live-pulse ${status === 'resolved' ? 'resolved' : (priority === 'urgent' ? 'urgent' : '')}"></span>`;

    return `
        <article class="my-request-card">

            <div class="my-request-header">

                <div class="my-request-title">
                    <h3>${service}</h3>

                    ${priorityHTML}
                </div>

                <span class="request-status ${statusClass}">
                    ${livePulseDot}
                    ${statusText}
                </span>

            </div>

            <div class="my-request-details">

                <div class="request-detail">
                    <span class="request-detail-label">
                        Location
                    </span>

                    <span class="request-detail-value">
                        ${location}
                        ${room ? ` • ${room}` : ""}
                    </span>
                </div>

                ${
                    description
                        ? `
                        <div class="request-detail">
                            <span class="request-detail-label">
                                Description
                            </span>

                            <span class="request-detail-value">
                                ${description}
                            </span>
                        </div>
                        `
                        : ""
                }

                ${healthBadgesHTML}

                <div class="request-detail">
                    <span class="request-detail-label">
                        Submitted
                    </span>

                    <span class="request-detail-value">
                        ${date}
                    </span>
                </div>

            </div>

            ${createRequestProgress(status)}

            ${cancelBtnHTML}

        </article>
    `;
}

// ========================================
// CUSTOM CONFIRMATION MODAL HELPER
// ========================================

function showConfirmationModal({ title, message, confirmText = "Confirm", confirmType = "danger", onConfirm }) {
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
                <button type="button" class="btn-modal-cancel" id="confirmModalCancelBtn">Keep Request</button>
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

// ========================================
// CANCEL STUDENT REQUEST (SERVER-FIRST INTEGRITY)
// ========================================

async function cancelMyRequest(requestId) {
    showConfirmationModal({
        title: "Cancel Medical Request",
        message: "Are you sure you want to withdraw this pending medical assistance request? This action cannot be undone.",
        confirmText: "Yes, Cancel Request",
        confirmType: "danger",
        onConfirm: async () => {
            showToast("Cancelling Request...", "Contacting server to withdraw request...", "info");

            try {
                // 1. Await Firestore update FIRST before changing local state
                await db.collection("medical_requests").doc(requestId).update({
                    status: "cancelled",
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                });

                // 2. Only on confirmed Firestore success, update local state
                const req = allMyRequests.find(r => r.id === requestId);
                if (req) {
                    req.status = "cancelled";
                }

                try {
                    const cancelledList = JSON.parse(localStorage.getItem("rec_cancelled_requests") || "[]");
                    if (!cancelledList.includes(requestId)) {
                        cancelledList.push(requestId);
                        localStorage.setItem("rec_cancelled_requests", JSON.stringify(cancelledList));
                    }
                } catch (e) {}

                renderMyRequests();
                showToast("Request Cancelled", "Your request has been successfully cancelled on the server.", "info");

            } catch (err) {
                console.error("Cancel request failed on Firestore:", err);
                showToast("Cancellation Failed", "Could not withdraw request on server. Please check your connection and try again.", "error");
            }
        }
    });
}

// ========================================
// REQUEST STATUS PROGRESS
// ========================================

function createRequestProgress(status) {
    if (status === "cancelled") {
        return `
            <div class="request-cancelled-box">
                <span class="cancelled-badge">✕ Request Cancelled</span>
                <p class="muted" style="font-size:12px; margin-top:4px;">This emergency / medical assistance request was withdrawn by the student.</p>
            </div>
        `;
    }

    const steps = [
        {
            key: "pending",
            label: "Submitted"
        },
        {
            key: "accepted",
            label: "Accepted"
        },
        {
            key: "in_progress",
            label: "In Progress"
        },
        {
            key: "resolved",
            label: "Resolved"
        }
    ];

    const statusOrder = {
        pending: 1,
        accepted: 2,
        in_progress: 3,
        resolved: 4
    };

    const currentOrder =
        statusOrder[status] || 1;

    return `
        <div class="request-progress">

            ${steps
                .map((step, index) => {
                    const stepOrder =
                        statusOrder[step.key];

                    const active =
                        currentOrder >= stepOrder
                            ? "active"
                            : "";

                    return `
                        <div class="progress-step ${active}">
                            <span class="progress-dot"></span>

                            <span class="progress-label">
                                ${step.label}
                            </span>
                        </div>

                        ${
                            index < steps.length - 1
                                ? `
                                    <span class="progress-line ${
                                        currentOrder >
                                        stepOrder
                                            ? "active"
                                            : ""
                                    }"></span>
                                `
                                : ""
                        }
                    `;
                })
                .join("")}

        </div>
    `;
}

// ========================================
// STATUS HELPERS
// ========================================

function formatRequestStatus(status) {
    switch (status) {
        case "cancelled":
            return "Cancelled";

        case "pending":
            return "Pending";

        case "accepted":
            return "Accepted";

        case "in_progress":
            return "In Progress";

        case "resolved":
            return "Resolved";

        default:
            return "Pending";
    }
}

function getStatusClass(status) {
    switch (status) {
        case "cancelled":
            return "cancelled";

        case "accepted":
            return "accepted";

        case "in_progress":
            return "in-progress";

        case "resolved":
            return "resolved";

        case "pending":
        default:
            return "pending";
    }
}

// ========================================
// DATE FORMATTER
// ========================================

function formatRequestDate(timestamp) {
    if (!timestamp) {
        return "Just now";
    }

    try {
        const date =
            timestamp.toDate
                ? timestamp.toDate()
                : new Date(timestamp);

        if (Number.isNaN(date.getTime())) {
            return "Recently";
        }

        return date.toLocaleString(
            "en-IN",
            {
                day: "2-digit",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit"
            }
        );

    } catch (error) {
        return "Recently";
    }
}

// ========================================
// HTML ESCAPING
// ========================================

function escapeHTML(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// ========================================
// STAFF - MANAGE STUDENT REQUESTS
// ========================================
// Firestore rules let an approved Staff user
// read every request and update only its
// status / updatedAt / updatedBy fields.
// ========================================

function loadManageRequests() {
    const container =
        document.getElementById("manageRequestsContainer");

    if (!container) {
        return;
    }

    db.collection("medical_requests")
        .orderBy("createdAt", "desc")
        .limit(150)
        .onSnapshot(
            (snapshot) => {
                if (snapshot.empty) {
                    container.innerHTML = `
                        <div class="empty-state">
                            No medical requests found.
                        </div>
                    `;
                    return;
                }

                let html = "";

                snapshot.forEach((doc) => {
                    html += createManageRequestCard(
                        doc.id,
                        doc.data()
                    );
                });

                container.innerHTML = html;
            },
            (error) => {
                console.error(
                    "Manage requests listener error:",
                    error
                );

                container.innerHTML = `
                    <div class="empty-state">
                        Unable to load requests.
                    </div>
                `;
            }
        );
}

function createManageRequestCard(id, data) {
    const status = data.status || "pending";
    const isUrgent = data.priority === "urgent";

    const date =
        data.createdAt && data.createdAt.toDate
            ? data.createdAt.toDate().toLocaleString("en-IN")
            : "Just now";

    const cleanPhone = (data.phone || "").replace(/\D/g, "").slice(-10);

    const healthBadgesHTML = (data.bloodGroup || data.allergies || data.emergencyContact)
        ? `
            <div style="display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px; margin-bottom: 6px;">
                ${data.bloodGroup ? `<span class="health-profile-badge">🩸 Blood: ${escapeHTML(data.bloodGroup)}</span>` : ""}
                ${data.allergies ? `<span class="health-profile-badge" style="background:var(--danger-light);color:var(--danger);">⚠️ Allergy: ${escapeHTML(data.allergies)}</span>` : ""}
                ${data.emergencyContact ? `<span class="health-profile-badge" style="background:var(--warning-light);color:var(--warning-dark);">📞 Kin: ${escapeHTML(data.emergencyContact)}</span>` : ""}
            </div>
        `
        : "";

    const contactLinksHTML = cleanPhone
        ? `
            <div class="contact-links" style="margin-top: 10px; display: flex; gap: 8px;">
                <a href="tel:+91${cleanPhone}" class="btn-contact-action btn-call" title="Direct Phone Call">
                    <svg aria-hidden="true" style="width:14px;height:14px;"><use href="#icon-phone"></use></svg>
                    Call Student
                </a>
                <a
                    href="https://wa.me/91${cleanPhone}?text=${encodeURIComponent(`Hello ${data.userName || 'Student'}, this is REC MedAssist Coordinator regarding your ${data.requestType || 'medical request'}.`)}"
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
        <div class="admin-card ${isUrgent ? "urgent" : ""}">

            <div class="admin-card-header">

                <div>
                    <h3>${escapeHTML(data.requestType || "Medical Assistance")}</h3>

                    <span class="status-badge ${escapeHTML(status)}">
                        ${livePulse}
                        ${escapeHTML(formatRequestStatus(status))}
                    </span>
                </div>

                ${isUrgent ? `<strong class="urgent-label">🚨 URGENT</strong>` : ""}

            </div>

            <div class="admin-card-body">

                <p><strong>Student:</strong> ${escapeHTML(data.userName || "Unknown")}</p>
                <p><strong>College ID:</strong> ${escapeHTML(data.collegeId || "-")}</p>
                <p><strong>Phone:</strong> ${escapeHTML(data.phone || "-")}</p>
                <p><strong>Location:</strong> ${escapeHTML(data.location || "-")}</p>
                <p><strong>Room / Area:</strong> ${escapeHTML(data.room || "-")}</p>
                <p><strong>Description:</strong> ${escapeHTML(data.description || "-")}</p>
                <p class="request-time">${escapeHTML(date)}</p>

                ${healthBadgesHTML}
                ${contactLinksHTML}

            </div>

            <div class="admin-actions">

                ${
                    status === "pending"
                        ? `
                            <button onclick="updateManagedRequestStatus('${id}', 'accepted')" class="admin-btn accept-btn">
                                Accept & Dispatch
                            </button>

                            <button onclick="updateManagedRequestStatus('${id}', 'in_progress')" class="admin-btn">
                                In Progress
                            </button>
                        `
                        : ""
                }

                ${
                    status === "accepted"
                        ? `
                            <button onclick="updateManagedRequestStatus('${id}', 'in_progress')" class="admin-btn">
                                Mark En Route / In Progress
                            </button>
                        `
                        : ""
                }

                ${
                    status !== "resolved"
                        ? `
                            <button onclick="updateManagedRequestStatus('${id}', 'resolved')" class="admin-btn success resolve-btn">
                                ✔ Mark Resolved
                            </button>
                        `
                        : `
                            <span style="font-size: 12px; color: var(--success); font-weight: 700;">Case Resolved</span>
                        `
                }

            </div>

        </div>
    `;
}

async function updateManagedRequestStatus(requestId, status) {
    try {
        await db.collection("medical_requests").doc(requestId).update({
            status,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedBy: currentUser.uid
        });
        showToast("Request Updated", `Request marked as "${formatRequestStatus(status)}".`, "success");
    } catch (error) {
        console.error("Update request error:", error);
        showToast("Update Failed", "Unable to update this request.", "error");
    }
}

// ========================================
// DARK MODE TOGGLE
// ========================================

function initTheme() {
    const saved = localStorage.getItem("medassist-theme");

    if (saved === "dark" || saved === "light") {
        document.documentElement.setAttribute("data-theme", saved);
    }
}

function toggleTheme() {
    const isDark =
        document.documentElement.getAttribute("data-theme") === "dark";

    const next = isDark ? "light" : "dark";

    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("medassist-theme", next);
}

// ========================================
// LOGOUT
// ========================================

async function logoutUser() {
    try {
        localStorage.removeItem("medassist-demo-role");
        localStorage.removeItem("medassist-user-role");
        localStorage.removeItem("medassist-demo-name");
        localStorage.removeItem("medassist-user-name");
        localStorage.removeItem("medassist-user-phone");
        localStorage.removeItem("medassist-user-college-id");
        sessionStorage.clear();
        await auth.signOut();
    } catch (error) {
        console.error("Logout error:", error);
    } finally {
        window.location.href = "index.html";
    }
}

// ========================================
// MODAL EVENTS
// ========================================

document.addEventListener(
    "DOMContentLoaded",
    () => {

        initTheme();

        const modal =
            document.getElementById("requestModal");

        if (modal) {

            // --------------------------------
            // Close when clicking outside
            // --------------------------------
            modal.addEventListener(
                "click",
                (event) => {
                    if (event.target === modal) {
                        closeRequest();
                    }
                }
            );
        }

        const emergencyModal = document.getElementById("emergencyModal");
        if (emergencyModal) {
            emergencyModal.addEventListener("click", (event) => {
                if (event.target === emergencyModal) {
                    closeEmergencyOptions();
                }
            });
        }

        const sosModal = document.getElementById("sosCountdownModal");
        if (sosModal) {
            sosModal.addEventListener("click", (event) => {
                if (event.target === sosModal) {
                    cancelSosCountdown();
                }
            });
        }

        const passportModal = document.getElementById("medicalPassportModal");
        if (passportModal) {
            passportModal.addEventListener("click", (event) => {
                if (event.target === passportModal) {
                    closeMedicalPassport();
                }
            });
        }

        // --------------------------------
        // Escape key closes any open modal
        // --------------------------------
        document.addEventListener("keydown", (event) => {
            if (event.key !== "Escape") {
                return;
            }

            if (modal && modal.classList.contains("active")) {
                closeRequest();
            }

            if (emergencyModal && emergencyModal.classList.contains("active")) {
                closeEmergencyOptions();
            }

            if (sosModal && sosModal.classList.contains("active")) {
                cancelSosCountdown();
            }

            if (passportModal && passportModal.classList.contains("active")) {
                closeMedicalPassport();
            }
        });

        // --------------------------------
        // Mobile bottom nav active state
        // --------------------------------
        document
            .querySelectorAll(".bottom-nav-item[href]")
            .forEach((link) => {
                link.addEventListener("click", () => {
                    document
                        .querySelectorAll(".bottom-nav-item")
                        .forEach((item) =>
                            item.classList.remove("active")
                        );

                    link.classList.add("active");
                });
            });
    }
);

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