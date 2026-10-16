/**
 * REC MedAssist - Google Gemini AI Medical Service
 * 
 * Powered by Google Gemini Generative AI
 * Provides intelligent 24/7 campus clinical triage, symptom analysis,
 * first-aid guidance, dispensary stock matching, and responder incident insights.
 */

const GEMINI_CONFIG = {
    apiKey: "AQ.Ab8RN6K4WmxCNyrKO4fVsXab9GmO_A9EO109t4TFaFKPcttb6A",
    models: ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash"],
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/models"
};

const REC_CAMPUS_CONTEXT = `
You are the Official AI Medical Assistant of REC MedAssist (Rajkiya Engineering College Campus Healthcare).
Your purpose is to provide immediate, safe, supportive, and actionable campus medical guidance to engineering college students, faculty, and emergency coordinators.

Campus Resources Available:
- Campus Dispensary & Health Centre: open 24/7 for first aid, dressings, and basic medications.
- Available stock: Paracetamol 500mg (fever/pain), ORS Electrolyte Powder (dehydration/heat stroke), Betadine Antiseptic Solution (wounds), Sterile Gauze & Bandage, Salbutamol Inhaler 100mcg (asthma), Digene/Gelusil (antacid/acidity), Volini Pain Spray (sprains/strains), Burnol Cream (minor burns).
- Campus Medical Services: "First Aid", "Wound Dressing", "Doctor Consultation", "Fever / Minor Illness", "Ambulance", "Wheelchair", "Stretcher", "Emergency Assistance".
- Emergency Helplines: National Emergency 112, Ambulance 108, Campus Student Coordinators: Kranti Yadav (8787260787), Vinay Kumar (9453310413).

Clinical Guidelines:
1. Prioritize immediate safety and life preservation first.
2. For severe conditions (unconsciousness, severe breathing distress, heavy bleeding, chest pain, head trauma), immediately instruct the user to call campus emergency / 108 and stay with the patient.
3. Provide step-by-step first-aid DO's and critical DON'Ts.
4. Recommend the most appropriate REC MedAssist campus service.
5. If suitable, mention OTC campus dispensary items they can request or pick up.
6. Always maintain a calm, reassuring, professional medical tone. Include a clear disclaimer that AI provides emergency first-aid triage, not a substitute for formal physician diagnosis.
`;

const GeminiService = {
    /**
     * Executes a Gemini API request with automatic model fallback
     */
    async callGemini(contents, systemInstruction = REC_CAMPUS_CONTEXT, responseMimeType = null) {
        if (!navigator.onLine) {
            throw new Error("Offline: No active network connection");
        }

        let lastError = null;
        for (const model of GEMINI_CONFIG.models) {
            try {
                const url = `${GEMINI_CONFIG.baseUrl}/${model}:generateContent?key=${encodeURIComponent(GEMINI_CONFIG.apiKey)}`;
                
                const body = {
                    contents: Array.isArray(contents) ? contents : [{ parts: [{ text: contents }] }]
                };

                if (systemInstruction) {
                    body.systemInstruction = {
                        parts: [{ text: systemInstruction }]
                    };
                }

                if (responseMimeType) {
                    body.generationConfig = {
                        responseMimeType: responseMimeType
                    };
                }

                const response = await fetch(url, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "x-goog-api-key": GEMINI_CONFIG.apiKey
                    },
                    body: JSON.stringify(body)
                });

                if (!response.ok) {
                    const errData = await response.json().catch(() => ({}));
                    const errMsg = errData.error?.message || `HTTP ${response.status} ${response.statusText}`;
                    console.warn(`[GeminiService] Model ${model} returned error:`, errMsg);
                    lastError = new Error(errMsg);
                    continue; // Try next fallback model
                }

                const data = await response.json();
                const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
                if (!text) {
                    throw new Error("Empty response received from Gemini API");
                }
                return text;
            } catch (err) {
                console.warn(`[GeminiService] Attempt with model ${model} failed:`, err.message);
                lastError = err;
            }
        }

        throw lastError || new Error("Failed to contact Gemini API across all models");
    },

    /**
     * Analyzes student symptoms into structured clinical triage
     */
    async analyzeTriageSymptom(symptomText) {
        const prompt = `Analyze this college student symptom or medical situation:
"${symptomText}"

Provide a JSON object response with the following schema:
{
  "title": "Short descriptive title of the condition (e.g. Ankle Sprain / Soft Tissue Strain)",
  "severity": "mild" | "moderate" | "urgent" | "emergency",
  "severityLabel": "Mild Priority" | "Moderate Priority" | "Urgent Priority" | "Emergency Priority",
  "service": "First Aid" | "Wound Dressing" | "Doctor Consultation" | "Fever / Minor Illness" | "Ambulance" | "Wheelchair" | "Stretcher" | "Emergency Assistance",
  "summary": "1-2 sentence plain-language clinical assessment for the student.",
  "dos": ["3 to 4 concise, immediate first-aid action steps"],
  "donts": ["2 to 3 critical things they must NOT do"],
  "dispensaryMedicines": ["Name of relevant dispensary item(s) if applicable, e.g. 'Volini Pain Spray', 'ORS', 'Paracetamol'"],
  "responderNotes": "Brief tip for student medical coordinators attending this case."
}

Return ONLY valid JSON.`;

        try {
            const rawResponse = await this.callGemini(prompt, REC_CAMPUS_CONTEXT, "application/json");
            const cleaned = rawResponse.replace(/```json/gi, "").replace(/```/g, "").trim();
            const parsed = JSON.parse(cleaned);
            return parsed;
        } catch (error) {
            console.warn("[GeminiService] Falling back to local triage due to:", error);
            return this.localTriageFallback(symptomText);
        }
    },

    /**
     * Freeform conversational medical assistant for questions
     */
    async askGeminiMedicalAssistant(query, chatHistory = []) {
        try {
            const contents = [];
            
            // Append previous turns
            if (chatHistory && chatHistory.length) {
                chatHistory.slice(-6).forEach(item => {
                    contents.push({
                        role: item.role === "user" ? "user" : "model",
                        parts: [{ text: item.text }]
                    });
                });
            }

            contents.push({
                role: "user",
                parts: [{ text: query }]
            });

            const response = await this.callGemini(contents, REC_CAMPUS_CONTEXT);
            return response;
        } catch (error) {
            console.error("[GeminiService] Medical assistant query failed:", error);
            throw error;
        }
    },

    /**
     * Enhances a student's brief request into a structured clinical note
     */
    async enhanceRequestDescription(rawText, serviceName) {
        const prompt = `A college student is submitting a campus medical assistance request.
Service requested: "${serviceName || 'First Aid'}"
Student's initial note: "${rawText || 'Need help'}"

Generate a clear, professional 2-3 sentence emergency summary describing:
1. Symptoms and onset
2. Location/assistance required
3. Any immediate precautions

Keep it concise and ready to be read by campus first-aid coordinators.`;

        try {
            const result = await this.callGemini(prompt, REC_CAMPUS_CONTEXT);
            return result.trim();
        } catch (err) {
            return rawText;
        }
    },

    /**
     * Generates responder clinical insights for the Admin Command Center
     */
    async generateAdminIncidentInsight(requestItem) {
        const prompt = `Campus Incident Report for Coordinator Review:
- Student: ${requestItem.userName || "Student"} (${requestItem.userRole || "Student"})
- Service Requested: ${requestItem.service || "First Aid"}
- Priority: ${requestItem.priority || "normal"}
- Campus Location: ${requestItem.location || "On Campus"}
- Student Description: ${requestItem.description || "No details provided"}

Generate a JSON object for the responding medical team:
{
  "triageLevel": "Routine" | "Moderate" | "Urgent" | "Immediate SOS",
  "recommendedKit": ["List of 3-4 specific items to carry from dispensary, e.g. 'Crape bandage', 'Ice pack', 'BP monitor'"],
  "actionPlan": ["2-3 step instructions for the coordinator upon arriving at the scene"],
  "escalationAdvice": "When to immediately call off-campus 108 ambulance or doctor."
}

Return ONLY valid JSON.`;

        try {
            const rawResponse = await this.callGemini(prompt, REC_CAMPUS_CONTEXT, "application/json");
            const cleaned = rawResponse.replace(/```json/gi, "").replace(/```/g, "").trim();
            return JSON.parse(cleaned);
        } catch (error) {
            console.warn("[GeminiService] Responder insight fallback:", error);
            return {
                triageLevel: requestItem.priority === "urgent" ? "Urgent" : "Routine",
                recommendedKit: ["Standard Campus First Aid Box", "Sterile Dressing & Bandages", "Antiseptic Solution"],
                actionPlan: [
                    "Reach student's location immediately and verify vitals.",
                    "Administer required first-aid protocol.",
                    "If pain or instability persists, escort to Campus Health Centre."
                ],
                escalationAdvice: "Call 108 if patient exhibits severe respiratory distress, unresponsiveness, or heavy bleeding."
            };
        }
    },

    /**
     * Generates an executive campus medical shift summary for administrators
     */
    async generateCampusShiftSummary(requestsList) {
        const summaryText = requestsList.map(r => 
            `- [${r.service}] Priority: ${r.priority}, Location: ${r.location}, Status: ${r.status}, Notes: ${r.description || 'None'}`
        ).join("\n");

        const prompt = `Campus Medical Command Center Incident Log:
Total Active Requests: ${requestsList.length}

Recent Requests:
${summaryText || "No active requests logged."}

Generate a concise, professional executive shift handover report with:
1. Incident Overview (total cases, high-priority emergencies)
2. Campus Hotspots (hostels, academic blocks, or grounds with multiple incidents)
3. Action Items & Inventory replenishment recommendations for campus health staff.`;

        try {
            return await this.callGemini(prompt, REC_CAMPUS_CONTEXT);
        } catch (error) {
            return `### Campus Incident Overview\nTotal recorded incidents: ${requestsList.length}.\nAll coordinators are advised to monitor pending tickets and verify first aid stock in the campus health centre.`;
        }
    },

    /**
     * Local rule-based fallback when offline or when API is unreachable
     */
    localTriageFallback(query) {
        const lower = (query || "").toLowerCase();
        
        if (lower.includes("bleed") || lower.includes("cut") || lower.includes("blood")) {
            return {
                title: "Severe Bleeding / Cut Wound",
                severity: "urgent",
                severityLabel: "Urgent Priority",
                service: "Wound Dressing",
                summary: "Open laceration or bleeding detected. Immediate direct pressure and elevation needed.",
                dos: [
                    "Apply firm, continuous pressure with a clean cloth or sterile gauze for 10 full minutes.",
                    "Elevate the injured limb above heart level if no fracture is suspected.",
                    "Keep patient seated and calm to prevent shock."
                ],
                donts: [
                    "Do NOT remove embedded objects (e.g. glass or metal shards).",
                    "Do NOT use dirty rags or touch the open wound with unwashed hands."
                ],
                dispensaryMedicines: ["Betadine Antiseptic Solution", "Sterile Gauze & Bandage"],
                responderNotes: "Bring dressing kit, Betadine, pressure bandages, and examination gloves."
            };
        }

        if (lower.includes("burn") || lower.includes("scald") || lower.includes("fire") || lower.includes("acid")) {
            return {
                title: "Thermal or Chemical Burn",
                severity: "urgent",
                severityLabel: "Urgent Priority",
                service: "First Aid",
                summary: "Skin burn injury. Cool immediately with running water to stop tissue damage.",
                dos: [
                    "Immediately cool the burn under cool, gentle running water for 10-15 minutes.",
                    "Remove tight jewelry or rings before swelling starts.",
                    "Cover loosely with sterile, non-stick dressing."
                ],
                donts: [
                    "NEVER apply ice, toothpaste, butter, or oil to a burn.",
                    "Do NOT puncture or pop blisters under any circumstances."
                ],
                dispensaryMedicines: ["Burnol Antiseptic Cream", "Sterile Gauze"],
                responderNotes: "Bring burn dressing kit and saline wash. Check for inhalation or chemical exposure."
            };
        }

        if (lower.includes("fever") || lower.includes("chill") || lower.includes("temperature") || lower.includes("shiver")) {
            return {
                title: "High Fever with Chills / Body Ache",
                severity: "moderate",
                severityLabel: "Moderate Priority",
                service: "Fever / Minor Illness",
                summary: "Elevated body temperature. Prioritize hydration and rest.",
                dos: [
                    "Rest in a well-ventilated hostel room with breathable clothing.",
                    "Hydrate continuously with room-temperature water or ORS electrolytes.",
                    "Apply cool wet sponging on forehead and neck if temperature exceeds 101°F."
                ],
                donts: [
                    "Do NOT take unprescribed antibiotics without consultation.",
                    "Avoid wrapping in multiple heavy blankets when shivering."
                ],
                dispensaryMedicines: ["Paracetamol 500mg", "ORS Electrolyte Powder"],
                responderNotes: "Bring digital thermometer and pulse oximeter. Verify student has fresh drinking water."
            };
        }

        if (lower.includes("breath") || lower.includes("asthma") || lower.includes("chok") || lower.includes("wheez")) {
            return {
                title: "Asthma Attack / Breathing Distress",
                severity: "emergency",
                severityLabel: "Emergency Priority",
                service: "Emergency Assistance",
                summary: "Respiratory difficulty requires immediate attention and bronchodilator assistance.",
                dos: [
                    "Help the person sit upright immediately; do NOT let them lie flat.",
                    "Assist with 2-4 puffs of their Salbutamol inhaler with spacer.",
                    "Loosen collar buttons and tight clothing.",
                    "Clear crowds to maximize fresh air."
                ],
                donts: [
                    "Do NOT leave the student alone.",
                    "Do NOT give oral medicines or fluids while struggling to breathe."
                ],
                dispensaryMedicines: ["Salbutamol Inhaler (100mcg)", "Digital Pulse Oximeter"],
                responderNotes: "Immediate dispatch! Carry portable nebulizer/inhaler and pulse oximeter."
            };
        }

        // Default general assessment
        return {
            title: "Campus Medical Assessment",
            severity: "moderate",
            severityLabel: "Moderate Priority",
            service: "First Aid",
            summary: "Reported medical situation on campus. Follow standard first-aid precautions.",
            dos: [
                "Sit or lie down in a safe, comfortable spot.",
                "Stay hydrated and avoid sudden strenuous movements.",
                "Request campus medical assistance or visit the health centre."
            ],
            donts: [
                "Do NOT self-medicate with unverified drugs.",
                "Do NOT ignore worsening dizziness or acute pain."
            ],
            dispensaryMedicines: ["Paracetamol 500mg", "Sterile Bandage"],
            responderNotes: "Assess student vitals and provide basic first-aid support."
        };
    }
};

// Make available globally
window.GeminiService = GeminiService;
