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
let userPastReports = [];
let currentSelectedReportFile = null;
let currentSelectedReportDataUrl = "";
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

let currentTriageData = null;
let aiChatHistory = [];

function selectTriageSymptom(key) {
    const localData = TRIAGE_DATA[key];
    if (!localData) return;

    // Highlight chip
    document.querySelectorAll(".symptom-chip").forEach(chip => chip.classList.remove("active"));
    const activeChip = Array.from(document.querySelectorAll(".symptom-chip")).find(c =>
        c.getAttribute("onclick")?.includes(`'${key}'`)
    );
    if (activeChip) activeChip.classList.add("active");

    const input = document.getElementById("aiSymptomInput");
    if (input) input.value = localData.title;

    renderTriageResult(localData);

    // Optionally request richer AI advice in the background if online
    if (window.GeminiService && navigator.onLine) {
        showAiTriageLoadingBadge(true);
        GeminiService.analyzeTriageSymptom(localData.title)
            .then(aiData => {
                if (aiData) renderTriageResult(aiData);
            })
            .catch(err => {
                console.warn("Background AI triage refinement skipped:", err);
            })
            .finally(() => {
                showAiTriageLoadingBadge(false);
            });
    }
}

async function handleAiQuerySubmit() {
    const input = document.getElementById("aiSymptomInput");
    const query = (input?.value || "").trim();
    if (!query) {
        showToast("Please enter symptoms", "Type a symptom or medical question first.", "warning");
        if (input) input.focus();
        return;
    }

    const resultArea = document.getElementById("triageResultArea");
    if (!resultArea) return;

    // Deselect static chips
    document.querySelectorAll(".symptom-chip").forEach(chip => chip.classList.remove("active"));

    // Render loading state
    resultArea.style.display = "block";
    resultArea.innerHTML = `
        <div class="triage-result-card triage-loading-card">
            <div class="ai-loading-pulse">
                <div class="ai-sparkle-spin">
                    <svg aria-hidden="true" style="width:28px;height:28px;"><use href="#icon-sparkles"></use></svg>
                </div>
                <div>
                    <h3 style="font-size: 15px; margin: 0 0 4px 0;">Google Gemini AI is analyzing clinical severity...</h3>
                    <p class="muted" style="margin: 0; font-size: 13px;">Evaluating campus triage protocols, first-aid steps, and dispensary inventory.</p>
                </div>
            </div>
            <div class="ai-loading-bars">
                <div class="ai-shimmer-bar" style="width: 85%;"></div>
                <div class="ai-shimmer-bar" style="width: 65%;"></div>
                <div class="ai-shimmer-bar" style="width: 75%;"></div>
            </div>
        </div>
    `;

    const submitBtn = document.getElementById("aiQuerySubmitBtn");
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = `<span>Analyzing...</span>`;
    }

    try {
        let aiData;
        if (window.GeminiService) {
            aiData = await GeminiService.analyzeTriageSymptom(query);
        } else {
            aiData = GeminiService.localTriageFallback(query);
        }
        renderTriageResult(aiData, query);
    } catch (error) {
        console.error("AI Triage Error:", error);
        const fallback = window.GeminiService ? GeminiService.localTriageFallback(query) : null;
        if (fallback) {
            renderTriageResult(fallback, query);
            showToast("Offline / Fallback Triage", "Displayed local protocol guidelines.", "info");
        } else {
            resultArea.innerHTML = `
                <div class="triage-result-card" style="border-left: 4px solid var(--danger);">
                    <p>Unable to analyze symptom at this moment. If this is an urgent emergency, please call campus helplines immediately.</p>
                    <button class="triage-request-btn" onclick="openRequest('First Aid', 'urgent', '${escapeHTML(query)}')">Request First Aid Responder</button>
                </div>
            `;
        }
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = `<span>Analyze</span><svg aria-hidden="true" style="width: 14px; height: 14px;"><use href="#icon-sparkles"></use></svg>`;
        }
    }
}

function renderTriageResult(data, originalQuery = "") {
    currentTriageData = data;
    const resultArea = document.getElementById("triageResultArea");
    if (!resultArea || !data) return;

    const severityClass = `severity-${data.severity || 'moderate'}`;
    const severityLabel = data.severityLabel || (data.severity ? data.severity.toUpperCase() + ' Priority' : 'Moderate Priority');
    const isUrgentOrEmergency = data.severity === 'emergency' || data.severity === 'urgent';
    const requestPriority = isUrgentOrEmergency ? 'urgent' : 'normal';

    let dispensaryHtml = "";
    if (data.dispensaryMedicines && data.dispensaryMedicines.length) {
        dispensaryHtml = `
            <div class="triage-dispensary-box">
                <div class="triage-dispensary-header">
                    <svg aria-hidden="true" style="width:16px;height:16px;"><use href="#medical"></use></svg>
                    <strong>Campus Dispensary Stock Matches:</strong>
                </div>
                <div class="triage-dispensary-chips">
                    ${data.dispensaryMedicines.map(med => `
                        <span class="dispensary-match-pill" onclick="searchDispensaryItem('${escapeHTML(med)}')">
                            📦 ${escapeHTML(med)} <small>(Check stock)</small>
                        </span>
                    `).join("")}
                </div>
            </div>
        `;
    }

    const requestSummaryNote = `${data.title}. ${data.summary || ''} (AI Triage: ${severityLabel})`;

    resultArea.innerHTML = `
        <div class="triage-result-card">
            <div class="triage-result-header">
                <div>
                    <div style="display:flex; align-items:center; gap: 8px;">
                        <span class="ai-badge-mini">✨ Gemini Clinical Triage</span>
                        <span id="aiTriageRefiningBadge" style="display:none; font-size: 11px; color: var(--primary);">Updating...</span>
                    </div>
                    <h3 style="font-size: 17px; margin-top: 4px; margin-bottom: 3px; font-weight: 700;">${escapeHTML(data.title)}</h3>
                    <span class="muted" style="font-size: 13px;">Recommended Campus Service: <strong>${escapeHTML(data.service || "First Aid")}</strong></span>
                </div>
                <span class="triage-severity ${severityClass}">
                    ● ${escapeHTML(severityLabel)}
                </span>
            </div>

            ${data.summary ? `
                <div class="triage-clinical-summary">
                    <p>${escapeHTML(data.summary)}</p>
                </div>
            ` : ""}

            <div class="triage-advice-grid">
                <div class="advice-col dos">
                    <h4>✅ Immediate First-Aid Do's</h4>
                    <ul>
                        ${(data.dos || []).map(item => `<li>${escapeHTML(item)}</li>`).join("")}
                    </ul>
                </div>
                <div class="advice-col donts">
                    <h4>❌ Critical Don'ts</h4>
                    <ul>
                        ${(data.donts || []).map(item => `<li>${escapeHTML(item)}</li>`).join("")}
                    </ul>
                </div>
            </div>

            ${dispensaryHtml}

            <div class="triage-action-bar">
                <button
                    type="button"
                    class="triage-request-btn ${isUrgentOrEmergency ? 'urgent-dispatch-btn' : ''}"
                    onclick="openRequest('${escapeHTML(data.service || 'First Aid')}', '${requestPriority}', '${escapeHTML(requestSummaryNote)}')"
                >
                    <svg aria-hidden="true" style="width: 16px; height: 16px;"><use href="#medical"></use></svg>
                    <span>1-Tap Request ${escapeHTML(data.service || 'First Aid')} with AI Summary</span>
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

            <!-- Follow-up Assistant Query inside Triage -->
            <div class="triage-followup-bar">
                <input
                    type="text"
                    id="triageFollowUpInput"
                    placeholder="Ask Gemini a follow-up question about this condition..."
                    onkeydown="if(event.key === 'Enter') handleTriageFollowUpSubmit()"
                >
                <button type="button" class="btn-followup-send" onclick="handleTriageFollowUpSubmit()" title="Ask follow-up">
                    <svg aria-hidden="true" style="width: 14px; height: 14px;"><use href="#icon-sparkles"></use></svg>
                    <span>Ask</span>
                </button>
            </div>
            <div id="triageFollowUpResult" class="triage-followup-result" style="display: none;"></div>

            <div class="triage-ai-footer-note">
                ℹ️ <em>Emergency Triage Assessment by Google Gemini AI. Always consult the on-duty campus medical officer for formal medical diagnosis.</em>
            </div>
        </div>
    `;

    resultArea.style.display = "block";
    resultArea.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function showAiTriageLoadingBadge(show) {
    const badge = document.getElementById("aiTriageRefiningBadge");
    if (badge) badge.style.display = show ? "inline" : "none";
}

function searchDispensaryItem(itemName) {
    const dispInput = document.getElementById("dispensarySearchInput");
    const dispSection = document.getElementById("dispensarySection");
    if (dispInput) {
        dispInput.value = itemName.split(" ")[0]; // First keyword, e.g. Paracetamol or ORS
        if (typeof handleDispensarySearch === "function") {
            handleDispensarySearch(dispInput.value);
        }
    }
    if (dispSection) {
        dispSection.scrollIntoView({ behavior: "smooth" });
    }
}

async function handleTriageFollowUpSubmit() {
    const input = document.getElementById("triageFollowUpInput");
    const resultBox = document.getElementById("triageFollowUpResult");
    const question = (input?.value || "").trim();
    if (!question || !resultBox) return;

    resultBox.style.display = "block";
    resultBox.innerHTML = `
        <div style="display: flex; align-items: center; gap: 8px; color: var(--primary);">
            <div class="ai-sparkle-spin" style="width: 16px; height: 16px;">✨</div>
            <span>Gemini AI is generating clinical answer...</span>
        </div>
    `;

    try {
        const context = currentTriageData ? `Regarding: ${currentTriageData.title}. Question: ${question}` : question;
        const answer = await GeminiService.askGeminiMedicalAssistant(context);
        resultBox.innerHTML = `
            <div class="followup-answer-card">
                <strong>💡 AI Medical Guidance:</strong>
                <div style="margin-top: 6px; line-height: 1.5;">${formatAiMarkdown(answer)}</div>
            </div>
        `;
        if (input) input.value = "";
    } catch (err) {
        resultBox.innerHTML = `<p style="color: var(--danger); font-size: 13px;">Could not retrieve answer. Please ask the on-duty campus medical staff.</p>`;
    }
}

// ========================================
// AI REQUEST ENHANCER
// ========================================

async function enhanceCurrentRequestDescription() {
    const descInput = document.getElementById("requestDescription");
    const serviceName = selectedService || "First Aid";
    const rawVal = (descInput?.value || "").trim();

    if (!rawVal) {
        showToast("Enter brief details", "Type a few words about what happened first.", "warning");
        if (descInput) descInput.focus();
        return;
    }

    const btn = document.getElementById("enhanceDescriptionBtn");
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = `<span class="ai-sparkle-spin">✨</span> Enhancing...`;
    }

    try {
        const enhanced = await GeminiService.enhanceRequestDescription(rawVal, serviceName);
        if (descInput && enhanced) {
            descInput.value = enhanced;
            showToast("Description Enhanced", "Google Gemini structured your emergency details.", "success");
        }
    } catch (err) {
        showToast("AI Busy", "Could not enhance text at this time.", "info");
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = `<svg aria-hidden="true" style="width: 13px; height: 13px;"><use href="#icon-sparkles"></use></svg><span>✨ Enhance with AI</span>`;
        }
    }
}

// ========================================
// FLOATING GEMINI AI CONSULTANT MODAL
// ========================================

function toggleAiModal() {
    const modal = document.getElementById("aiChatModal");
    if (!modal) return;
    if (modal.classList.contains("active")) {
        closeAiModal();
    } else {
        openAiModal();
    }
}

function openAiModal() {
    const modal = document.getElementById("aiChatModal");
    if (modal) {
        modal.classList.add("active");
        setTimeout(() => {
            const input = document.getElementById("aiChatInput");
            if (input) input.focus();
        }, 150);
    }
}

function closeAiModal() {
    const modal = document.getElementById("aiChatModal");
    if (modal) modal.classList.remove("active");
}

function sendAiQuickPrompt(promptText) {
    const input = document.getElementById("aiChatInput");
    if (input) input.value = promptText;
    submitAiChatMessage();
}

async function submitAiChatMessage() {
    const input = document.getElementById("aiChatInput");
    const container = document.getElementById("aiChatMessages");
    const query = (input?.value || "").trim();
    if (!query || !container) return;

    // Append user bubble
    appendChatBubble("user", query);
    input.value = "";

    // Append typing indicator
    const typingId = "aiTypingIndicator_" + Date.now();
    const typingDiv = document.createElement("div");
    typingDiv.id = typingId;
    typingDiv.className = "ai-chat-bubble ai-bubble-model ai-typing";
    typingDiv.innerHTML = `
        <span class="typing-dot"></span>
        <span class="typing-dot"></span>
        <span class="typing-dot"></span>
        <span style="font-size: 11px; margin-left: 6px; color: var(--text-muted);">Gemini AI is thinking...</span>
    `;
    container.appendChild(typingDiv);
    container.scrollTop = container.scrollHeight;

    const sendBtn = document.getElementById("aiChatSendBtn");
    if (sendBtn) sendBtn.disabled = true;

    try {
        const response = await GeminiService.askGeminiMedicalAssistant(query, aiChatHistory);
        aiChatHistory.push({ role: "user", text: query });
        aiChatHistory.push({ role: "model", text: response });

        const typingEl = document.getElementById(typingId);
        if (typingEl) typingEl.remove();

        appendChatBubble("model", response);
    } catch (error) {
        const typingEl = document.getElementById(typingId);
        if (typingEl) typingEl.remove();

        const fallback = window.GeminiService ?
            GeminiService.generateConversationalMedicalResponse(query, aiChatHistory) :
            "Please rest in a safe area and request campus medical assistance or contact emergency helplines (112 / 108).";
        aiChatHistory.push({ role: "user", text: query });
        aiChatHistory.push({ role: "model", text: fallback });
        appendChatBubble("model", fallback);
    } finally {
        if (sendBtn) sendBtn.disabled = false;
        container.scrollTop = container.scrollHeight;
    }
}

function appendChatBubble(role, text) {
    const container = document.getElementById("aiChatMessages");
    if (!container) return;

    const div = document.createElement("div");
    div.className = `ai-chat-bubble ai-bubble-${role}`;

    if (role === "model") {
        div.innerHTML = `
            <div class="ai-bubble-avatar">
                <svg aria-hidden="true" style="width: 14px; height: 14px;"><use href="#icon-sparkles"></use></svg>
            </div>
            <div class="ai-bubble-content">
                ${formatAiMarkdown(text)}
            </div>
        `;
    } else {
        div.innerHTML = `<div class="ai-bubble-content">${escapeHTML(text)}</div>`;
    }

    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

function formatInlineAi(str) {
    if (!str) return "";
    // Bold: **text**
    str = str.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    // Italic: *text* (when not double-star)
    str = str.replace(/(^|[^\*])\*([^\*]+)\*([^\*]|$)/g, "$1<em>$2</em>$3");
    // Inline code: `code`
    str = str.replace(/`([^`]+)`/g, "<code>$1</code>");
    return str;
}

function formatAiMarkdown(text) {
    if (!text) return "";
    const lines = text.split("\n");
    let html = "";
    let inUl = false;
    let inOl = false;
    let inQuote = false;

    for (let i = 0; i < lines.length; i++) {
        const rawLine = lines[i];
        const trimmed = rawLine.trim();

        // Blockquotes: lines starting with >
        if (trimmed.startsWith(">")) {
            const quoteContent = trimmed.replace(/^>\s*/, "");
            if (inUl) { html += "</ul>"; inUl = false; }
            if (inOl) { html += "</ol>"; inOl = false; }
            if (!inQuote) {
                html += "<blockquote class=\"ai-quote\">";
                inQuote = true;
            }
            html += formatInlineAi(escapeHTML(quoteContent)) + "<br>";
            continue;
        } else if (inQuote) {
            html += "</blockquote>";
            inQuote = false;
        }

        // Headings: ###, ##, #
        const h3Match = trimmed.match(/^###\s+(.*)/);
        if (h3Match) {
            if (inUl) { html += "</ul>"; inUl = false; }
            if (inOl) { html += "</ol>"; inOl = false; }
            html += `<h4 class="ai-heading">${formatInlineAi(escapeHTML(h3Match[1]))}</h4>`;
            continue;
        }
        const h2Match = trimmed.match(/^##\s+(.*)/);
        if (h2Match) {
            if (inUl) { html += "</ul>"; inUl = false; }
            if (inOl) { html += "</ol>"; inOl = false; }
            html += `<h3 class="ai-heading">${formatInlineAi(escapeHTML(h2Match[1]))}</h3>`;
            continue;
        }
        const h1Match = trimmed.match(/^#\s+(.*)/);
        if (h1Match) {
            if (inUl) { html += "</ul>"; inUl = false; }
            if (inOl) { html += "</ol>"; inOl = false; }
            html += `<h3 class="ai-heading">${formatInlineAi(escapeHTML(h1Match[1]))}</h3>`;
            continue;
        }

        // Unordered lists: * or -
        const ulMatch = trimmed.match(/^[\*\-]\s+(.*)/);
        if (ulMatch) {
            if (inOl) { html += "</ol>"; inOl = false; }
            if (!inUl) { html += "<ul class=\"ai-list\">"; inUl = true; }
            html += `<li>${formatInlineAi(escapeHTML(ulMatch[1]))}</li>`;
            continue;
        }

        // Ordered lists: 1. 2. etc.
        const olMatch = trimmed.match(/^\d+\.\s+(.*)/);
        if (olMatch) {
            if (inUl) { html += "</ul>"; inUl = false; }
            if (!inOl) { html += "<ol class=\"ai-ordered-list\">"; inOl = true; }
            html += `<li>${formatInlineAi(escapeHTML(olMatch[1]))}</li>`;
            continue;
        }

        // Empty line
        if (trimmed === "") {
            if (inUl) { html += "</ul>"; inUl = false; }
            if (inOl) { html += "</ol>"; inOl = false; }
            continue;
        }

        // Regular paragraph text
        if (inUl) { html += "</ul>"; inUl = false; }
        if (inOl) { html += "</ol>"; inOl = false; }
        html += `<p class="ai-paragraph">${formatInlineAi(escapeHTML(trimmed))}</p>`;
    }

    if (inUl) html += "</ul>";
    if (inOl) html += "</ol>";
    if (inQuote) html += "</blockquote>";

    return html;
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
            const studentUserId = (currentUserData && currentUserData.uid) || localStorage.getItem("medassist-user-id") || currentUser.uid;
            await db.collection("medical_requests").add({
                userId: studentUserId,
                sessionUid: currentUser.uid,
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

    // Render student's uploaded past medical reports
    renderPassportUserReportsList();

    // Render verified reports if available
    const reportsSec = document.getElementById("passportVerifiedReportsSection");
    const reportsList = document.getElementById("passportReportsList");
    const reportsCount = document.getElementById("passportReportsCount");

    if (reportsSec && reportsList) {
        const reports = userHealthProfile.reports || [];
        if (reports.length > 0) {
            reportsSec.style.display = "block";
            if (reportsCount) reportsCount.textContent = `${reports.length} Verified Report${reports.length > 1 ? 's' : ''}`;
            reportsList.innerHTML = reports.map(r => `
                <div style="background:var(--surface); border:1px solid var(--border); border-radius:6px; padding:8px 10px; font-size:12px;">
                    <div style="display:flex; justify-content:space-between; font-weight:700; color:var(--text);">
                        <span>${escapeHTML(r.type || 'Clinical Report')}</span>
                        <small style="color:var(--muted);">${r.date ? new Date(r.date).toLocaleDateString('en-IN') : ''}</small>
                    </div>
                    <div style="margin-top:2px; color:var(--text-secondary);">
                        <strong>Dx:</strong> ${escapeHTML(r.diagnosis || '-')}
                    </div>
                    ${r.prescription ? `<div style="margin-top:2px; color:var(--primary);"><strong>Rx:</strong> ${escapeHTML(r.prescription)}</div>` : ''}
                    <div style="margin-top:2px; color:var(--muted); font-size:11px;">Doctor: ${escapeHTML(r.doctorName || 'Medical Officer')}</div>
                </div>
            `).join("");
        } else {
            reportsSec.style.display = "none";
        }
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

// ----------------------------------------
// PAST MEDICAL REPORTS & ALLERGY SCANS (CRUD)
// ----------------------------------------

function renderPassportUserReportsList() {
    const container = document.getElementById("passportUserReportsList");
    if (!container) return;

    if (!userPastReports || userPastReports.length === 0) {
        container.innerHTML = `
            <div style="text-align:center; padding:16px 10px; background:var(--surface-hover); border:1px dashed var(--border); border-radius:8px; color:var(--muted); font-size:12px;">
                No past medical reports uploaded yet.<br>
                <span style="font-size:11px;">Click <strong>+ Upload Report</strong> to add previous allergy tests, prescriptions, or scans (PDF, JPG, PNG).</span>
            </div>
        `;
        return;
    }

    container.innerHTML = userPastReports.map(rep => {
        const isPdf = (rep.fileType || "").includes("pdf") || (rep.fileData || "").startsWith("data:application/pdf");
        const categoryIcon = rep.category === "Allergy Report" ? "⚠️" : (rep.category === "Past Prescription" ? "💊" : (rep.category === "Diagnostic / Lab Test" ? "🔬" : (rep.category === "X-Ray / Scan" ? "🩻" : "📄")));

        return `
            <div style="background:var(--surface); border:1px solid var(--border); border-radius:6px; padding:10px 12px; font-size:12px; display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
                <div style="flex:1; min-width:0;">
                    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                        <span style="font-weight:700; color:var(--text); font-size:13px;">${categoryIcon} ${escapeHTML(rep.title)}</span>
                        <span class="status-badge" style="background:var(--primary-soft); color:var(--primary); font-size:10.5px; padding:1px 6px;">${escapeHTML(rep.category || 'Medical Record')}</span>
                        ${isPdf ? '<span class="status-badge" style="background:#fee2e2; color:#b91c1c; font-size:10px; padding:1px 5px;">PDF</span>' : '<span class="status-badge" style="background:#e0e7ff; color:#3730a3; font-size:10px; padding:1px 5px;">PHOTO</span>'}
                    </div>
                    ${rep.conditionTag ? `<div style="color:var(--danger); font-size:11.5px; margin-top:3px;"><strong>Allergy/Condition Tag:</strong> ⚠️ ${escapeHTML(rep.conditionTag)}</div>` : ''}
                    <div style="color:var(--text-secondary); font-size:11px; margin-top:2px;">
                        Date: ${escapeHTML(rep.reportDate || '-')} • File: ${escapeHTML(rep.fileName || 'scan')} ${rep.fileSize ? `(${escapeHTML(rep.fileSize)})` : ''}
                    </div>
                    ${rep.notes ? `<div style="color:var(--muted); font-size:11.5px; margin-top:4px; font-style:italic;">Notes: ${escapeHTML(rep.notes)}</div>` : ''}
                </div>
                <div style="display:flex; gap:6px; flex-shrink:0;">
                    <button type="button" class="admin-btn" style="padding:4px 8px; font-size:11px;" onclick="openDocumentViewerById('${rep.id}')" title="View Document">
                        👁️ View
                    </button>
                    <button type="button" class="admin-btn danger" style="padding:4px 8px; font-size:11px;" onclick="deletePastReport('${rep.id}')" title="Delete">
                        🗑️
                    </button>
                </div>
            </div>
        `;
    }).join("");
}

function populateRequestAttachedReportsDropdown() {
    const select = document.getElementById("requestAttachedReport");
    const warningHint = document.getElementById("requestAllergyWarningHint");
    if (!select) return;

    select.innerHTML = `<option value="">No past report attached</option>`;

    if (userPastReports && userPastReports.length > 0) {
        userPastReports.forEach(r => {
            const opt = document.createElement("option");
            opt.value = r.id;
            opt.textContent = `📎 [${r.category}] ${r.title} ${r.conditionTag ? `(${r.conditionTag})` : ''}`;
            select.appendChild(opt);
        });
    }

    if (warningHint) {
        const hasAllergies = (userHealthProfile.allergies && userHealthProfile.allergies.toLowerCase() !== "none") ||
                             userPastReports.some(r => r.category === "Allergy Report" || !!r.conditionTag);
        warningHint.style.display = hasAllergies ? "block" : "none";
    }
}

function openUploadPastReportModal() {
    const modal = document.getElementById("uploadPastReportModal");
    if (!modal) return;

    document.getElementById("pastReportTitle").value = "";
    document.getElementById("pastReportCategory").value = "Allergy Report";
    document.getElementById("pastReportDate").value = new Date().toISOString().split("T")[0];

    const condInput = document.getElementById("pastReportCondition");
    if (condInput) {
        condInput.value = (userHealthProfile.allergies && userHealthProfile.allergies.toLowerCase() !== "none") ? userHealthProfile.allergies : "";
    }

    document.getElementById("pastReportNotes").value = "";
    clearPastReportFile();

    modal.classList.add("active");
}

function closeUploadPastReportModal() {
    const modal = document.getElementById("uploadPastReportModal");
    if (modal) modal.classList.remove("active");
    clearPastReportFile();
}

function handlePastReportFileSelect(event) {
    const file = event?.target?.files?.[0];
    if (!file) return;

    // Check size limit: 5MB
    if (file.size > 5 * 1024 * 1024) {
        showToast("File Too Large", "Please select a file under 5MB.", "error");
        return;
    }

    currentSelectedReportFile = file;

    const isImage = file.type.startsWith("image/");
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

    if (!isImage && !isPdf) {
        showToast("Unsupported File", "Please upload a PDF or an image (JPG, PNG, WEBP).", "error");
        clearPastReportFile();
        return;
    }

    const reader = new FileReader();

    if (isImage) {
        reader.onload = (e) => {
            const rawDataUrl = e.target.result;
            // Use HTML5 Canvas to resize and compress image to avoid bloated storage
            const img = new Image();
            img.onload = () => {
                const maxDim = 1200;
                let w = img.width;
                let h = img.height;
                if (w > maxDim || h > maxDim) {
                    if (w > h) {
                        h = Math.round((h * maxDim) / w);
                        w = maxDim;
                    } else {
                        w = Math.round((w * maxDim) / h);
                        h = maxDim;
                    }
                }
                const canvas = document.createElement("canvas");
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0, w, h);
                currentSelectedReportDataUrl = canvas.toDataURL("image/jpeg", 0.82);

                // Update UI preview
                const thumb = document.getElementById("dropzoneThumb");
                const pdfIcon = document.getElementById("dropzonePdfIcon");
                if (thumb) {
                    thumb.src = currentSelectedReportDataUrl;
                    thumb.style.display = "block";
                }
                if (pdfIcon) pdfIcon.style.display = "none";
                showDropzonePreview(file.name, formatByteSize(currentSelectedReportDataUrl.length * 0.75));
            };
            img.src = rawDataUrl;
        };
        reader.readAsDataURL(file);
    } else {
        // PDF Document
        reader.onload = (e) => {
            currentSelectedReportDataUrl = e.target.result;
            const thumb = document.getElementById("dropzoneThumb");
            const pdfIcon = document.getElementById("dropzonePdfIcon");
            if (thumb) thumb.style.display = "none";
            if (pdfIcon) pdfIcon.style.display = "block";
            showDropzonePreview(file.name, formatByteSize(file.size));
        };
        reader.readAsDataURL(file);
    }
}

function showDropzonePreview(name, sizeStr) {
    const emptyBox = document.getElementById("dropzoneEmpty");
    const previewBox = document.getElementById("dropzonePreview");
    const nameEl = document.getElementById("dropzoneFileName");
    const sizeEl = document.getElementById("dropzoneFileSize");

    if (emptyBox) emptyBox.style.display = "none";
    if (previewBox) previewBox.style.display = "flex";
    if (nameEl) nameEl.textContent = name;
    if (sizeEl) sizeEl.textContent = sizeStr;
}

function clearPastReportFile() {
    currentSelectedReportFile = null;
    currentSelectedReportDataUrl = "";

    const fileInput = document.getElementById("pastReportFileInput");
    if (fileInput) fileInput.value = "";

    const emptyBox = document.getElementById("dropzoneEmpty");
    const previewBox = document.getElementById("dropzonePreview");
    const thumb = document.getElementById("dropzoneThumb");
    const pdfIcon = document.getElementById("dropzonePdfIcon");

    if (emptyBox) emptyBox.style.display = "block";
    if (previewBox) previewBox.style.display = "none";
    if (thumb) { thumb.src = ""; thumb.style.display = "none"; }
    if (pdfIcon) pdfIcon.style.display = "none";
}

function formatByteSize(bytes) {
    if (!bytes || bytes < 1024) return `${bytes || 0} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function handleSavePastReport() {
    const title = document.getElementById("pastReportTitle")?.value.trim();
    const category = document.getElementById("pastReportCategory")?.value;
    const reportDate = document.getElementById("pastReportDate")?.value;
    const conditionTag = document.getElementById("pastReportCondition")?.value.trim();
    const notes = document.getElementById("pastReportNotes")?.value.trim();
    const saveBtn = document.getElementById("savePastReportBtn");

    if (!title) {
        showToast("Title Required", "Please enter a title for this medical report.", "warning");
        document.getElementById("pastReportTitle")?.focus();
        return;
    }

    if (!currentSelectedReportDataUrl) {
        showToast("File Required", "Please select a PDF or photo of your medical report or allergy scan.", "warning");
        return;
    }

    if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = "Saving...";
    }

    const reportId = "urep_" + Date.now();
    const newReportRecord = {
        id: reportId,
        title: title,
        category: category,
        conditionTag: conditionTag,
        reportDate: reportDate,
        notes: notes,
        fileName: currentSelectedReportFile?.name || "medical_report",
        fileType: currentSelectedReportFile?.type || (currentSelectedReportDataUrl.startsWith("data:application/pdf") ? "application/pdf" : "image/jpeg"),
        fileSize: formatByteSize(currentSelectedReportFile?.size || (currentSelectedReportDataUrl.length * 0.75)),
        fileData: currentSelectedReportDataUrl,
        uploadedAt: new Date().toISOString()
    };

    userPastReports.unshift(newReportRecord);

    const targetUid = currentUser?.uid || "demo-student-uid-rec";

    // Save locally
    try {
        localStorage.setItem(`rec_user_past_reports_${targetUid}`, JSON.stringify(userPastReports));
    } catch (e) {
        console.warn("Local storage write notice:", e);
    }

    // Save to Firestore medical_profiles
    try {
        await db.collection("medical_profiles").doc(targetUid).set({
            userId: targetUid,
            name: currentUserData?.name || currentUser?.displayName || "Student",
            collegeId: currentUserData?.collegeId || "",
            userReports: firebase.firestore.FieldValue.arrayUnion(newReportRecord),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
    } catch (fsErr) {
        console.warn("Firestore userReports sync notice:", fsErr);
    }

    // If report has an allergy tag and health profile has none, offer to update health profile
    if (conditionTag && (!userHealthProfile.allergies || userHealthProfile.allergies.toLowerCase() === "none")) {
        userHealthProfile.allergies = conditionTag;
        const allergiesInput = document.getElementById("healthAllergies");
        if (allergiesInput) allergiesInput.value = conditionTag;
    }

    renderPassportUserReportsList();
    populateRequestAttachedReportsDropdown();
    closeUploadPastReportModal();

    if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = "Save to Health Passport";
    }

    showToast("Medical Report Saved", "Uploaded report added to your Health Passport.", "success");
}

async function deletePastReport(reportId) {
    if (!confirm("Are you sure you want to remove this medical report from your Health Passport?")) return;

    userPastReports = userPastReports.filter(r => r.id !== reportId);
    const targetUid = currentUser?.uid || "demo-student-uid-rec";

    try {
        localStorage.setItem(`rec_user_past_reports_${targetUid}`, JSON.stringify(userPastReports));
    } catch (e) {}

    try {
        await db.collection("medical_profiles").doc(targetUid).set({
            userId: targetUid,
            userReports: userPastReports,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
    } catch (e) {
        console.warn("Could not delete from Firestore:", e);
    }

    renderPassportUserReportsList();
    populateRequestAttachedReportsDropdown();
    showToast("Report Removed", "Document removed from your Health Passport.", "info");
}

// ----------------------------------------
// DOCUMENT VIEWER MODAL (PDF / IMAGE)
// ----------------------------------------

function openDocumentViewerById(reportId) {
    const report = userPastReports.find(r => r.id === reportId);
    if (!report) {
        showToast("Document Not Found", "Unable to open document.", "error");
        return;
    }
    openDocumentViewer(report);
}

function openDocumentViewer(report) {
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
            ${report.conditionTag ? `<span style="color:var(--danger);"><strong>Allergy / Condition:</strong> ⚠️ ${escapeHTML(report.conditionTag)}</span>` : ''}
            <span><strong>File:</strong> ${escapeHTML(report.fileName || 'scan')} ${report.fileSize ? `(${escapeHTML(report.fileSize)})` : ''}</span>
            ${report.notes ? `<div style="width:100%; color:var(--text-secondary); margin-top:3px;"><strong>Doctor / Patient Notes:</strong> ${escapeHTML(report.notes)}</div>` : ''}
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

async function saveMedicalPassport(event) {
    if (event) event.preventDefault();

    const blood = document.getElementById("healthBloodGroup")?.value.trim() || "";
    const name = document.getElementById("emergencyContactName")?.value.trim() || "";
    const phone = document.getElementById("emergencyContactPhone")?.value.trim() || "";
    const allergies = document.getElementById("healthAllergies")?.value.trim() || "";
    const conditions = document.getElementById("healthConditions")?.value.trim() || "";

    userHealthProfile = {
        ...userHealthProfile,
        bloodGroup: blood,
        emergencyContactName: name,
        emergencyContactPhone: phone,
        allergies: allergies,
        conditions: conditions
    };

    // Save to localStorage
    localStorage.setItem(`rec_health_passport_${currentUser?.uid}`, JSON.stringify(userHealthProfile));

    // Update in Firestore users collection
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

        // Also sync to medical_profiles collection for Medical Officer review
        try {
            await db.collection("medical_profiles").doc(currentUser.uid).set({
                userId: currentUser.uid,
                name: currentUserData?.name || currentUser.displayName || "",
                collegeId: currentUserData?.collegeId || "",
                bloodGroup: blood,
                emergencyContactName: name,
                emergencyContactPhone: phone,
                allergies: allergies,
                conditions: conditions,
                userReports: userPastReports,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
        } catch (mErr) {
            console.warn("Could not sync to medical_profiles:", mErr);
        }
    }

    updateHealthBadgeDisplay();
    populateRequestAttachedReportsDropdown();
    closeMedicalPassport();
    showToast("Medical ID Saved", "Your emergency health profile has been updated.", "success");
}

async function loadSavedHealthProfile() {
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

    // Load past reports from localStorage first for instant rendering
    const localPast = localStorage.getItem(`rec_user_past_reports_${currentUser.uid}`);
    if (localPast) {
        try { userPastReports = JSON.parse(localPast); } catch (e) {}
    }

    // Load verified reports & userReports from medical_profiles/{currentUser.uid}
    try {
        const medDoc = await db.collection("medical_profiles").doc(currentUser.uid).get();
        if (medDoc.exists) {
            const medData = medDoc.data() || {};
            if (medData.bloodGroup) userHealthProfile.bloodGroup = medData.bloodGroup;
            if (medData.allergies) userHealthProfile.allergies = medData.allergies;
            if (medData.conditions) userHealthProfile.conditions = medData.conditions;
            userHealthProfile.reports = medData.reports || [];
            if (Array.isArray(medData.userReports) && medData.userReports.length > 0) {
                userPastReports = medData.userReports;
                localStorage.setItem(`rec_user_past_reports_${currentUser.uid}`, JSON.stringify(userPastReports));
            }
        }
    } catch (e) {}

    updateHealthBadgeDisplay();
    populateRequestAttachedReportsDropdown();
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

    // Guarantee active Firebase Auth user session for database operations
    if (auth && !auth.currentUser) {
        const demoEmail = role === "Staff" ? "staff.demo@rec.ac.in" : "student.demo@rec.ac.in";
        const demoPass = role === "Staff" ? "DemoStaff@12345" : "DemoUser@12345";
        auth.signInWithEmailAndPassword(demoEmail, demoPass).then((cred) => {
            if (cred && cred.user) {
                currentUser = cred.user;
                db.collection("users").doc(cred.user.uid).set({
                    ...currentUserData,
                    uid: cred.user.uid,
                    approvalStatus: "approved",
                    role: role
                }, { merge: true }).catch(() => {});
            }
        }).catch(() => {
            auth.createUserWithEmailAndPassword(demoEmail, demoPass).then((cred) => {
                if (cred && cred.user) {
                    currentUser = cred.user;
                    db.collection("users").doc(cred.user.uid).set({
                        ...currentUserData,
                        uid: cred.user.uid,
                        approvalStatus: "approved",
                        role: role
                    }, { merge: true }).catch(() => {});
                }
            }).catch(() => {});
        });
    }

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

    if (auth && !auth.currentUser) {
        auth.signInWithEmailAndPassword("admin.demo@rec.ac.in", "DemoAdmin@12345").then((cred) => {
            if (cred && cred.user) {
                currentUser = cred.user;
                db.collection("users").doc(cred.user.uid).set({
                    ...currentUserData,
                    uid: cred.user.uid,
                    approvalStatus: "approved",
                    role: "Admin"
                }, { merge: true }).catch(() => {});
            }
        }).catch(() => {
            auth.createUserWithEmailAndPassword("admin.demo@rec.ac.in", "DemoAdmin@12345").then((cred) => {
                if (cred && cred.user) {
                    currentUser = cred.user;
                    db.collection("users").doc(cred.user.uid).set({
                        ...currentUserData,
                        uid: cred.user.uid,
                        approvalStatus: "approved",
                        role: "Admin"
                    }, { merge: true }).catch(() => {});
                }
            }).catch(() => {});
        });
    }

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

function initDemoMedicalOfficerSessionOnDashboard() {
    currentUser = {
        uid: "demo-mo-uid-rec",
        email: "cmo@rec.ac.in",
        displayName: "Dr. S. K. Sharma (Medical Officer)"
    };
    currentUserData = {
        name: localStorage.getItem("medassist-user-name") || "Dr. S. K. Sharma (Medical Officer)",
        email: "cmo@rec.ac.in",
        role: "MedicalOfficer",
        collegeId: "MCI-UP-48201",
        department: "Health Centre & Dispensary",
        phone: "+91 7052183114",
        bloodGroup: "O+",
        approvalStatus: "approved",
        uid: "demo-mo-uid-rec"
    };

    if (auth && typeof auth.signInWithEmailAndPassword === "function") {
        auth.signInWithEmailAndPassword("mo.demo@rec.ac.in", "DemoDoctor@12345").then((res) => {
            if (res && res.user) currentUser = res.user;
        }).catch(() => {});
    }

    initNetworkMonitor();
    renderDispensaryItems();
    applyMoDashboardView();
}

function applyMoDashboardView() {
    const userName = document.getElementById("userName");
    const userRole = document.getElementById("userRole");
    if (userName) userName.textContent = currentUserData.name || "Dr. S. K. Sharma";
    if (userRole) userRole.textContent = "Medical Officer";

    document.body.classList.add("role-staff", "role-mo");

    const docBtn = document.getElementById("clinicalPortalNavBtn");
    if (docBtn) {
        docBtn.style.setProperty("display", "inline-flex", "important");
    }
    const cmdBtn = document.getElementById("commandCenterNavBtn");
    if (cmdBtn) {
        cmdBtn.style.setProperty("display", "none", "important");
    }

    loadManageRequests();
    loadMyRequests();
    showToast("Dispensary & Services", "Viewing campus dispensary & services as Medical Officer.", "info");
}


auth.onAuthStateChanged(async (user) => {
    const isExplicitDemo = localStorage.getItem("medassist-is-demo") === "true";
    const demoRole = localStorage.getItem("medassist-demo-role");
    const storedUserId = localStorage.getItem("medassist-user-id");
    const storedRole = localStorage.getItem("medassist-user-role");
    const storedPhone = (localStorage.getItem("medassist-user-phone") || "").replace(/\D/g, "").slice(-10);
    const storedName = localStorage.getItem("medassist-user-name");

    if (!user) {
        // Fallback strictly for explicit 1-Tap Demo evaluation mode
        if (isExplicitDemo && demoRole) {
            if (demoRole === "Admin") {
                initDemoAdminSessionOnDashboard();
                return;
            } else if (demoRole === "Student" || demoRole === "Staff") {
                initDemoStudentSession(demoRole);
                return;
            } else if (demoRole === "MedicalOfficer") {
                initDemoMedicalOfficerSessionOnDashboard();
                return;
            }
        }
        window.location.href = "index.html";
        return;
    }

    currentUser = user;
    initNetworkMonitor();
    renderDispensaryItems();

    try {
        const cleanPhone = (user.phoneNumber || storedPhone || "").replace(/\D/g, "").slice(-10);

        let userDoc = null;

        // 1. Check by stored registered user ID (from login)
        if (storedUserId) {
            try {
                const candidate = await db.collection("users").doc(storedUserId).get();
                if (candidate.exists) {
                    const cData = candidate.data();
                    const cPhone = (cData.phone || "").replace(/\D/g, "").slice(-10);
                    if (!cleanPhone || !cPhone || cPhone === cleanPhone) {
                        userDoc = candidate;
                    }
                }
            } catch (e) {}
        }

        // 2. Check direct UID document
        if (!userDoc) {
            try {
                const uidDoc = await db.collection("users").doc(user.uid).get();
                if (uidDoc.exists) {
                    const uData = uidDoc.data();
                    if (uData.linkedUid) {
                        try {
                            const linkedDoc = await db.collection("users").doc(uData.linkedUid).get();
                            if (linkedDoc.exists) userDoc = linkedDoc;
                        } catch (le) {}
                    }
                    if (!userDoc) {
                        const uPhone = (uData.phone || "").replace(/\D/g, "").slice(-10);
                        if (!cleanPhone || !uPhone || uPhone === cleanPhone) {
                            userDoc = uidDoc;
                        }
                    }
                }
            } catch (e) {}
        }

        // 3. Check 1-to-1 phone index
        if (!userDoc && cleanPhone) {
            try {
                const phoneIdx = await db.collection("phone_index").doc(cleanPhone).get();
                if (phoneIdx.exists && phoneIdx.data().uid) {
                    const candidate = await db.collection("users").doc(phoneIdx.data().uid).get();
                    if (candidate.exists) userDoc = candidate;
                }
            } catch (e) {}
        }

        // 4. Check users collection by phone query
        if (!userDoc && cleanPhone) {
            try {
                const snap = await db.collection("users").where("phone", "==", `+91${cleanPhone}`).limit(1).get();
                if (!snap.empty) userDoc = snap.docs[0];
            } catch (e) {}
        }

        // 5. Evaluate profile or strictly gated demo evaluation profile
        if (userDoc && userDoc.exists) {
            currentUserData = userDoc.data();
            if (!currentUserData.uid) {
                currentUserData.uid = userDoc.id;
            }
            if (userDoc.id !== user.uid) {
                db.collection("users").doc(user.uid).set({
                    ...currentUserData,
                    uid: user.uid,
                    linkedUid: userDoc.id,
                    approvalStatus: currentUserData.approvalStatus
                }, { merge: true }).catch(() => {});
            }
        } else {
            // Strictly check for predefined evaluation demo accounts
            const isDemoAdmin = (cleanPhone === "8787260787" || (user.email && (user.email.toLowerCase() === "yadavkranti921@gmail.com" || user.email.toLowerCase() === "admin.demo@rec.ac.in")));
            const isDemoStaff = (cleanPhone === "9453310413" || (user.email && (user.email.toLowerCase() === "staff@rec.ac.in" || user.email.toLowerCase() === "staff.demo@rec.ac.in")));
            const isDemoStudent = (cleanPhone === "8318024748" || (user.email && (user.email.toLowerCase() === "student@rec.ac.in" || user.email.toLowerCase() === "student.demo@rec.ac.in")));
            const isDemoMo = (cleanPhone === "7052183114" || (user.email && (user.email.toLowerCase() === "mo.demo@rec.ac.in" || user.email.toLowerCase() === "cmo@rec.ac.in")));

            if (isDemoAdmin) {
                currentUserData = {
                    name: storedName || "Kranti Yadav (Admin)",
                    email: user.email || "yadavkranti921@gmail.com",
                    role: "Admin",
                    collegeId: "ADMIN001",
                    department: "Medical Command",
                    phone: `+91${cleanPhone || "8787260787"}`,
                    bloodGroup: "O+",
                    approvalStatus: "approved",
                    uid: user.uid,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                };
            } else if (isDemoMo) {
                currentUserData = {
                    name: storedName || "Dr. S. K. Sharma (Medical Officer)",
                    email: user.email || "cmo@rec.ac.in",
                    role: "MedicalOfficer",
                    collegeId: "MCI-UP-48201",
                    department: "Health Centre & Dispensary",
                    phone: `+91${cleanPhone || "7052183114"}`,
                    bloodGroup: "O+",
                    approvalStatus: "approved",
                    uid: user.uid,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                };
            } else if (isDemoStaff) {
                currentUserData = {
                    name: storedName || "Vinay Kumar (Staff)",
                    email: user.email || "staff@rec.ac.in",
                    role: "Staff",
                    collegeId: "STAFF042",
                    department: "Health Center",
                    phone: `+91${cleanPhone || "9453310413"}`,
                    bloodGroup: "B+",
                    approvalStatus: "approved",
                    uid: user.uid,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                };
            } else if (isDemoStudent) {
                currentUserData = {
                    name: storedName || "Ayushka Yadav (Student)",
                    email: user.email || "student@rec.ac.in",
                    role: "Student",
                    collegeId: "REC/CSE/2022/042",
                    department: "CSE",
                    phone: `+91${cleanPhone || "8318024748"}`,
                    bloodGroup: "B+",
                    approvalStatus: "approved",
                    uid: user.uid,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                };
            } else if (storedName && storedPhone) {
                // Client-side registered user profile fallback (preserves actual registered name)
                currentUserData = {
                    uid: storedUserId || user.uid,
                    name: storedName,
                    role: storedRole || "Student",
                    collegeId: localStorage.getItem("medassist-user-college-id") || "",
                    department: localStorage.getItem("medassist-user-department") || "",
                    phone: `+91${cleanPhone || storedPhone}`,
                    bloodGroup: localStorage.getItem("medassist-user-blood-group") || "B+",
                    approvalStatus: localStorage.getItem("medassist-approval-status") || "approved"
                };
            } else {
                showToast("Account Not Found", "No registered account found. Please register first.", "error", 5000);
                await auth.signOut();
                setTimeout(() => { window.location.href = "index.html"; }, 1200);
                return;
            }
        }

        // Validate allowed roles: Student, Staff, Admin, and MedicalOfficer
        if (!["Student", "Staff", "Admin", "MedicalOfficer"].includes(currentUserData.role)) {
            await auth.signOut();
            window.location.href = "index.html";
            return;
        }

        // Admin and MedicalOfficer accounts are always approved
        if (currentUserData.role === "Admin" || currentUserData.role === "MedicalOfficer") {
            currentUserData.approvalStatus = "approved";
        }

        // Approval Check for non-admins
        if (currentUserData.role !== "Admin" && currentUserData.role !== "MedicalOfficer") {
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

            if (currentUserData.approvalStatus !== "approved" && cleanPhone !== "8787260787") {
                showToast("Account Inactive", "Your account is not approved yet.", "error", 5000);
                await auth.signOut();
                setTimeout(() => { window.location.href = "index.html"; }, 1500);
                return;
            }
        }

        // Populate Dashboard User Info with verified real registered name
        const userName = document.getElementById("userName");
        const userRole = document.getElementById("userRole");

        if (userName) {
            userName.textContent =
                currentUserData.name ||
                storedName ||
                user.displayName ||
                (currentUserData.role === "Admin" ? "Administrator" : (currentUserData.role === "MedicalOfficer" ? "Medical Officer" : "Student"));
        }

        if (userRole) {
            userRole.textContent =
                currentUserData.role === "MedicalOfficer" ? "Medical Officer" : (currentUserData.role || "Student");
        }

        // Load Student Medical Profile
        loadSavedHealthProfile();

        // Enable staff, MO and admin tools / Command Center switcher
        document.body.classList.toggle(
            "role-staff",
            currentUserData.role === "Staff" || currentUserData.role === "Admin" || currentUserData.role === "MedicalOfficer"
        );
        document.body.classList.toggle(
            "role-admin",
            currentUserData.role === "Admin"
        );
        document.body.classList.toggle(
            "role-mo",
            currentUserData.role === "MedicalOfficer"
        );

        // Configure portal switch buttons for current role
        const docBtn = document.getElementById("clinicalPortalNavBtn");
        const cmdBtn = document.getElementById("commandCenterNavBtn");

        if (currentUserData.role === "MedicalOfficer") {
            if (docBtn) docBtn.style.setProperty("display", "inline-flex", "important");
            if (cmdBtn) cmdBtn.style.setProperty("display", "none", "important");
        } else if (currentUserData.role === "Staff") {
            if (cmdBtn) cmdBtn.style.setProperty("display", "inline-flex", "important");
            if (docBtn) docBtn.style.setProperty("display", "none", "important");
        } else if (currentUserData.role === "Admin") {
            if (cmdBtn) cmdBtn.style.setProperty("display", "inline-flex", "important");
            if (docBtn) docBtn.style.setProperty("display", "inline-flex", "important");
        }

        if (currentUserData.role === "Staff" || currentUserData.role === "Admin" || currentUserData.role === "MedicalOfficer") {
            loadManageRequests();
        }

        // Load user's request history
        loadMyRequests();

        if (currentUserData.role === "Admin") {
            showToast("Dispensary & Services", "Viewing campus services as Administrator.", "info");
        } else if (currentUserData.role === "MedicalOfficer") {
            showToast("Dispensary & Services", `Viewing campus dispensary & services as Medical Officer.`, "info");
        }

    } catch (error) {
        console.error("Dashboard authentication error:", error);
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
    populateRequestAttachedReportsDropdown();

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

    // Retrieve attached past medical report (if student selected one)
    const attachedReportSelect = document.getElementById("requestAttachedReport");
    const attachedReportId = attachedReportSelect?.value || "";
    let attachedReport = null;
    if (attachedReportId && userPastReports.length > 0) {
        const found = userPastReports.find(r => r.id === attachedReportId);
        if (found) {
            attachedReport = {
                id: found.id,
                title: found.title,
                category: found.category || "Medical Report",
                conditionTag: found.conditionTag || "",
                reportDate: found.reportDate || "",
                notes: found.notes || "",
                fileName: found.fileName || "report",
                fileType: found.fileType || "application/pdf",
                fileSize: found.fileSize || "",
                fileData: found.fileData || ""
            };
        }
    }

    try {
        const studentUserId = (currentUserData && currentUserData.uid) || localStorage.getItem("medassist-user-id") || currentUser.uid;
        await db.collection("medical_requests").add({
            userId: studentUserId,
            sessionUid: currentUser.uid,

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

            attachedReport: attachedReport || null,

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

    const targetUserId = (currentUserData && currentUserData.uid) || localStorage.getItem("medassist-user-id") || currentUser.uid;

    db.collection("medical_requests")
        .where("userId", "==", targetUserId)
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

    // DOCTOR'S PRESCRIPTION & ADVICE BANNER
    const moPrescriptionHTML = request.moPrescription ? `
        <div class="mo-prescription-banner" style="margin-top:12px; background:var(--primary-light); border:1px solid var(--primary-glow); border-radius:var(--radius-md); padding:12px 14px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                <div>
                    <span style="font-size:11px; text-transform:uppercase; letter-spacing:0.05em; font-weight:800; color:var(--primary);">
                        🩺 MEDICAL OFFICER CLINICAL ORDER
                    </span>
                    <strong style="display:block; font-size:13.5px; color:var(--text); margin-top:2px;">
                        ${escapeHTML(request.moDoctorName || "Dr. S. K. Sharma (CMO)")}
                    </strong>
                </div>
                <span class="health-profile-badge" style="background:var(--success-light); color:var(--success); font-weight:700;">
                    ✔ Prescribed
                </span>
            </div>
            <div style="margin-top:8px; font-size:13px; line-height:1.5; color:var(--text);">
                <strong>Prescription & Dosage:</strong>
                <div style="background:var(--surface); border:1px solid var(--border); border-radius:6px; padding:8px 10px; margin-top:4px; font-family:monospace; font-size:12.5px;">
                    ${escapeHTML(request.moPrescription)}
                </div>
            </div>
            ${request.moRemarks ? `
                <div style="margin-top:6px; font-size:12.5px; color:var(--text-secondary);">
                    <strong>Doctor's Advice:</strong> ${escapeHTML(request.moRemarks)}
                </div>
            ` : ""}
        </div>
    ` : "";

    // NEED INFO INQUIRY BOX
    const needInfoHTML = (status === 'need_info') ? `
        <div class="need-info-action-box" style="margin-top:12px; background:var(--info-light); border:1px solid var(--info); border-radius:var(--radius-md); padding:12px 14px;">
            <div style="display:flex; align-items:center; gap:6px; color:var(--info); font-weight:700; font-size:13px;">
                💬 Doctor Requested Clarification
            </div>
            <p style="margin-top:4px; font-size:13px; color:var(--text);">
                "${escapeHTML(request.needInfoPrompt || request.moRemarks || "Please provide further details on your symptoms.")}"
            </p>
            <div style="margin-top:8px; display:flex; gap:6px;">
                <input
                    type="text"
                    id="studentReply_${request.id}"
                    placeholder="Type your response to the doctor here..."
                    style="flex:1; padding:8px 10px; border-radius:6px; border:1px solid var(--border); background:var(--surface); color:var(--text); font-size:13px;"
                >
                <button
                    type="button"
                    class="primary-btn"
                    style="padding:8px 14px; font-size:12.5px; border-radius:6px;"
                    onclick="submitStudentClarification('${request.id}')"
                >
                    Reply
                </button>
            </div>
        </div>
    ` : "";

    const studentResponseHTML = request.studentResponse ? `
        <div style="margin-top:8px; font-size:12.5px; background:var(--primary-soft); padding:6px 10px; border-radius:6px; color:var(--text-secondary);">
            <strong>Your Clarification to Doctor:</strong> ${escapeHTML(request.studentResponse)}
        </div>
    ` : "";

    const attachedReportHTML = request.attachedReport ? `
        <div style="margin-top:10px; background:var(--surface); border:1px solid var(--border); border-radius:6px; padding:8px 10px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <div style="font-size:12px; display:flex; align-items:center; gap:6px; min-width:0;">
                <span>📎</span>
                <strong style="color:var(--text); white-space:nowrap;">Attached Report:</strong>
                <span style="color:var(--text-secondary); text-overflow:ellipsis; overflow:hidden; white-space:nowrap;">${escapeHTML(request.attachedReport.title)}</span>
                <span class="status-badge" style="font-size:10px; padding:1px 5px; flex-shrink:0;">${escapeHTML(request.attachedReport.category || 'Record')}</span>
            </div>
            <button type="button" class="admin-btn" style="padding:3px 8px; font-size:11px; flex-shrink:0;" onclick="openDocumentViewerById('${request.attachedReport.id}')">
                👁️ View
            </button>
        </div>
    ` : "";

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
                ${attachedReportHTML}
                ${moPrescriptionHTML}
                ${needInfoHTML}
                ${studentResponseHTML}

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
            key: "pending_mo_review",
            label: "Doctor Review"
        },
        {
            key: "mo_approved",
            label: "Prescribed"
        },
        {
            key: "in_progress",
            label: "En Route"
        },
        {
            key: "resolved",
            label: "Resolved"
        }
    ];

    const statusOrder = {
        pending: 1,
        pending_mo_review: 2,
        need_info: 2,
        mo_approved: 3,
        accepted: 3,
        in_progress: 4,
        resolved: 5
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
            return "Pending Dispatch";

        case "pending_mo_review":
            return "Doctor Review Pending";

        case "need_info":
            return "Clarification Requested";

        case "mo_approved":
            return "Approved & Prescribed";

        case "mo_rejected":
            return "Review Declined";

        case "accepted":
            return "Accepted & Assigned";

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
        case "mo_approved":
            return "resolved";

        case "mo_rejected":
            return "cancelled";

        case "need_info":
            return "in-progress";

        case "pending_mo_review":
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
                ${data.locationVerified ? `<span class="health-profile-badge" style="background:var(--success-light);color:var(--success);margin-bottom:6px;display:inline-block;">📍 Location Verified on Ground</span>` : ""}

                ${data.moDecision ? `
                    <div style="background:var(--primary-light); border:1px solid var(--primary-glow); border-radius:6px; padding:8px 10px; margin-top:8px; font-size:12.5px;">
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <strong style="color:var(--primary);">🩺 Doctor's Decision: ${escapeHTML(formatRequestStatus(data.status))}</strong>
                            <small style="color:var(--muted);">${escapeHTML(data.moDoctorName || 'Medical Officer')}</small>
                        </div>
                        ${data.moPrescription ? `<p style="margin:4px 0 0; color:var(--text); font-family:monospace;"><strong>Rx:</strong> ${escapeHTML(data.moPrescription)}</p>` : ''}
                        ${data.moRemarks ? `<p style="margin:2px 0 0; color:var(--text-secondary);"><strong>Advice:</strong> ${escapeHTML(data.moRemarks)}</p>` : ''}
                    </div>
                ` : ""}

                ${contactLinksHTML}

            </div>

            <div class="admin-actions">

                ${
                    status === "pending"
                        ? `
                            <button onclick="forwardRequestToDoctor('${id}')" class="admin-btn" style="background:var(--primary); color:#fff;">
                                🩺 Forward to Doctor (MO)
                            </button>

                            ${!data.locationVerified ? `
                                <button onclick="verifyStudentLocation('${id}')" class="admin-btn">
                                    📍 Verify Location
                                </button>
                            ` : ""}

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
                    status === "pending_mo_review"
                        ? `
                            <span style="font-size: 12px; color: var(--warning-dark); font-weight: 700; align-self: center; padding: 4px 8px;">
                                🩺 Sent to Doctor for Clinical Review
                            </span>

                            ${!data.locationVerified ? `
                                <button onclick="verifyStudentLocation('${id}')" class="admin-btn">
                                    📍 Verify Location
                                </button>
                            ` : ""}

                            <button onclick="updateManagedRequestStatus('${id}', 'in_progress')" class="admin-btn">
                                Assist Student In-Person
                            </button>
                        `
                        : ""
                }

                ${
                    status === "mo_approved"
                        ? `
                            <button onclick="updateManagedRequestStatus('${id}', 'in_progress')" class="admin-btn accept-btn" style="background:var(--primary); color:#fff;">
                                🚑 Dispatch Prescribed Medication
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

async function forwardRequestToDoctor(requestId) {
    try {
        await db.collection("medical_requests").doc(requestId).update({
            status: "pending_mo_review",
            forwardedToMoAt: firebase.firestore.FieldValue.serverTimestamp(),
            forwardedBy: currentUser?.uid || "staff",
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        showToast("Forwarded to Doctor", "Request submitted to Medical Officer clinical queue.", "success");
    } catch (err) {
        console.error("Forward to doctor error:", err);
        showToast("Error", "Could not forward to Medical Officer.", "error");
    }
}

async function verifyStudentLocation(requestId) {
    try {
        await db.collection("medical_requests").doc(requestId).update({
            locationVerified: true,
            locationVerifiedAt: firebase.firestore.FieldValue.serverTimestamp(),
            locationVerifiedBy: currentUser?.uid || "staff",
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        showToast("Location Verified", "Hostel / room location verified on-ground.", "success");
    } catch (err) {
        console.error("Verify location error:", err);
        showToast("Error", "Could not verify location.", "error");
    }
}

async function submitStudentClarification(requestId) {
    const input = document.getElementById(`studentReply_${requestId}`);
    const text = input ? input.value.trim() : "";
    if (!text) {
        showToast("Response Required", "Please enter your reply to the Medical Officer.", "error");
        if (input) input.focus();
        return;
    }

    try {
        await db.collection("medical_requests").doc(requestId).update({
            studentResponse: text,
            studentResponseAt: firebase.firestore.FieldValue.serverTimestamp(),
            status: "pending_mo_review",
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        showToast("Clarification Sent", "Your response was sent to the Medical Officer.", "success");
    } catch (err) {
        console.error("Submit clarification error:", err);
        showToast("Error", "Could not send clarification.", "error");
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

// ========================================
// 1ST YEAR FRESHERS ROLL NUMBER UPDATE
// ========================================

async function updateStudentRollNumber(newRoll) {
    if (!newRoll || newRoll.trim().length < 4) {
        showToast("Invalid Roll Number", "Please enter a valid university roll number.", "warning");
        return;
    }
    const targetUid = (currentUserData && currentUserData.uid) || (currentUser && currentUser.uid);
    if (!targetUid) return;

    try {
        const cleanRoll = newRoll.trim();
        await db.collection("users").doc(targetUid).update({
            rollNumber: cleanRoll,
            collegeId: cleanRoll,
            isFresher: false,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        if (currentUserData) {
            currentUserData.rollNumber = cleanRoll;
            currentUserData.collegeId = cleanRoll;
            currentUserData.isFresher = false;
        }

        localStorage.setItem("medassist-user-college-id", cleanRoll);
        showToast("Roll Number Updated", `Official University Roll Number ${cleanRoll} saved successfully!`, "success");
    } catch (e) {
        console.error("Roll number update error:", e);
        showToast("Update Failed", "Unable to update roll number at this time.", "error");
    }
}
