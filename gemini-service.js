/**
 * REC MedAssist - Secure Gemini AI Service
 * All Gemini API requests go through the Cloudflare Worker.
 * No Gemini API key is stored in frontend code.
 */

const GEMINI_CONFIG = {
    workerUrl: "https://rec-medassist-gemini.yadavkranti921.workers.dev",
    endpoints: {
        chat: "/api/medical-assistant",
        triage: "/api/triage",
        shiftSummary: "/api/shift-summary"
    }
};

const REC_CAMPUS_CONTEXT = `
You are REC MedAssist AI, a responsible medical assistance guide
for a college campus.

Important rules:
1. Support Hindi, Hinglish and English.
2. Never claim an unverified campus facility, medicine stock,
   opening time, location or contact number.
3. Never diagnose a patient with certainty.
4. Never prescribe medicines or dosages.
5. Encourage consultation with the Medical Officer.
6. For severe breathing difficulty, unconsciousness, chest pain,
   heavy bleeding or other life-threatening symptoms, advise
   immediate emergency assistance and calling 112 or 108.
7. Give practical, safe first-aid guidance.
8. Do not replace professional medical assessment.
`;

const GeminiService = {

    /**
     * Get the currently authenticated Firebase user's ID token.
     */
    async getFirebaseIdToken() {
        if (!window.firebase || !firebase.auth) {
            throw new Error("Firebase Authentication is not initialized.");
        }

        const user = firebase.auth().currentUser;

        if (!user) {
            throw new Error("Please login before using REC MedAssist AI.");
        }

        return await user.getIdToken();
    },

    /**
     * Secure request to Cloudflare Worker.
     */
    async workerRequest(endpoint, payload = {}) {
        if (!navigator.onLine) {
            throw new Error("Internet connection is unavailable.");
        }

        const token = await this.getFirebaseIdToken();

        const response = await fetch(
            GEMINI_CONFIG.workerUrl + endpoint,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify(payload)
            }
        );

        const result = await response.json().catch(() => ({}));

        if (!response.ok || result.success === false) {
            throw new Error(
                result.error || `AI service request failed (${response.status}).`
            );
        }

        return result;
    },

    /**
     * Extract readable answer from Worker response.
     */
    extractAnswer(result) {
        return (
            result?.answer ||
            result?.text ||
            result?.response ||
            ""
        ).toString().trim();
    },
        /**
     * Enhances a student's medical assistance request.
     * Preserves the original facts and never invents symptoms.
     */
    async enhanceRequestDescription(description, serviceName = "First Aid") {
        const originalText = String(description || "").trim();
        const service = String(serviceName || "First Aid").trim();

        if (!originalText) {
            throw new Error("Please enter a request description.");
        }

        if (originalText.length > 500) {
            throw new Error("Request description must not exceed 500 characters.");
        }

        const prompt = [
            "TASK: Rewrite the following college medical assistance request",
            "into a clear, concise and professionally worded description.",
            "",
            `ASSISTANCE TYPE: ${service}`,
            "",
            "STRICT RULES:",
            "1. Preserve the user's original meaning and all reported facts.",
            "2. Do not invent symptoms, injuries, duration, severity or medical history.",
            "3. Do not diagnose or recommend medicines or dosages.",
            "4. Do not add a medical assessment that the user did not provide.",
            "5. Keep the response in the same language as the original text.",
            "6. Use simple, respectful and clear wording.",
            "7. Return only the rewritten description, without headings or explanations.",
            "",
            "ORIGINAL DESCRIPTION:",
            originalText
        ].join("\n");

        const result = await this.workerRequest(
            GEMINI_CONFIG.endpoints.chat,
            { message: prompt }
        );

        const enhanced = this.extractAnswer(result);

        if (!enhanced) {
            throw new Error("AI returned an empty enhanced description.");
        }

        return enhanced.slice(0, 500);
    },

    /**
     * General Gemini request.
     * Maintains compatibility with older callGemini() usage.
     */
    async callGemini(contents, systemInstruction = REC_CAMPUS_CONTEXT) {
        let message = "";

        if (Array.isArray(contents)) {
            message = contents
                .map(item => {
                    const parts = item.parts || [];
                    return parts.map(part => part.text || "").join("\n");
                })
                .filter(Boolean)
                .join("\n");
        } else {
            message = String(contents || "");
        }

        if (!message.trim()) {
            throw new Error("Please enter a message.");
        }

        const result = await this.workerRequest(
            GEMINI_CONFIG.endpoints.chat,
            {
                message,
                systemInstruction
            }
        );

        const answer = this.extractAnswer(result);

        if (!answer) {
            throw new Error("AI returned an empty response.");
        }

        return answer;
    },

    /**
     * Conversational medical assistant.
     */
    async askGeminiMedicalAssistant(query, chatHistory = []) {
        const message = String(query || "").trim();

        if (!message) {
            throw new Error("Please enter your question.");
        }

        try {
            const history = Array.isArray(chatHistory)
                ? chatHistory.slice(-6).map(item => ({
                    role: item.role === "user" ? "user" : "model",
                    text: String(item.text || "").slice(0, 3000)
                }))
                : [];

            const result = await this.workerRequest(
                GEMINI_CONFIG.endpoints.chat,
                {
                    message,
                    history,
                    systemInstruction: REC_CAMPUS_CONTEXT
                }
            );

            const answer = this.extractAnswer(result);

            if (!answer) {
                throw new Error("AI returned an empty response.");
            }

            return { answer, source: "ai" };

        } catch (error) {
            console.error("[REC MedAssist AI] Chat error:", error);

            return {
                answer: this.generateConversationalMedicalResponse(message),
                source: "fallback"
            };
        }
    },

    /**
     * Structured symptom triage.
     */
    async analyzeTriageSymptom(symptomText) {
        const symptoms = String(symptomText || "").trim();

        if (!symptoms) {
            throw new Error("Please describe the symptoms.");
        }

        try {
            const result = await this.workerRequest(
                GEMINI_CONFIG.endpoints.triage,
                {
                    symptoms,
                    systemInstruction: REC_CAMPUS_CONTEXT
                }
            );

            const answer = this.extractAnswer(result);

            if (!answer) {
                throw new Error("Triage response is empty.");
            }

            const cleaned = answer
                .replace(/```json/gi, "")
                .replace(/```/g, "")
                .trim();

            const parsed = JSON.parse(cleaned);

            return {
                source: "ai",
                title: parsed.title || "Medical Assessment",
                severity: parsed.severity || "moderate",
                severityLabel: parsed.severityLabel || "Needs Medical Review",
                service: parsed.service || "Doctor Consultation",
                summary: parsed.summary || "Please consult the Medical Officer.",
                dos: Array.isArray(parsed.dos) ? parsed.dos : [],
                donts: Array.isArray(parsed.donts) ? parsed.donts : [],
                dispensaryMedicines: [],
                responderNotes: parsed.responderNotes || "Medical Officer review required."
            };

        } catch (error) {
            console.error("[REC MedAssist AI] Triage error:", error);

            return this.localTriageFallback(symptoms);
        }
    },

    /**
     * Safe local response when AI is unavailable.
     * This is not a medical diagnosis.
     */
    generateConversationalMedicalResponse(query) {
        const lower = String(query || "").toLowerCase();

        const emergencyWords = [
            "breath", "saans", "unconscious", "behosh",
            "chest pain", "seene me dard", "heavy bleeding",
            "zyada khoon", "severe bleeding"
        ];

        if (emergencyWords.some(word => lower.includes(word))) {
            return [
                "**Emergency assistance required.**",
                "",
                "1. Immediately call 112 or 108.",
                "2. Contact the campus Medical Officer.",
                "3. Do not leave the affected person alone.",
                "4. Do not delay emergency care while using this AI assistant."
            ].join("\n");
        }

        return [
            "REC MedAssist AI is temporarily unable to connect to its secure AI service.",
            "",
            "Please try again after some time.",
            "For medical concerns, contact the campus Medical Officer.",
            "",
            "If the situation is urgent, call 112 or 108.",
            "",
            "This assistant does not replace a qualified medical professional."
        ].join("\n");
    },

    /**
     * Safe structured fallback for symptom triage.
     */
    localTriageFallback(symptomText) {
        return {
            source: "fallback",
            title: "Medical Assessment Required",
            severity: "moderate",
            severityLabel: "Medical Review Required",
            service: "Doctor Consultation",
            summary:
                "AI triage is temporarily unavailable. A Medical Officer should assess the reported symptoms.",
            dos: [
                "Rest in a safe and comfortable place.",
                "Avoid strenuous activity.",
                "Contact the campus Medical Officer for assessment."
            ],
            donts: [
                "Do not self-prescribe medicines.",
                "Do not ignore worsening symptoms."
            ],
            dispensaryMedicines: [],
            responderNotes:
                "Please review the student's symptoms and assess the case."
        };
    }
};

// Expose service globally for dashboard and admin scripts.
window.GeminiService = GeminiService;
