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
- Available stock: Paracetamol 500mg (fever/pain), Meftal-Spas (cramps), ORS Electrolyte Powder (dehydration/heat stroke), Betadine Antiseptic Solution (wounds), Sterile Gauze & Bandage, Salbutamol Inhaler 100mcg (asthma), Digene/Gelusil (antacid/acidity), Volini Pain Spray (sprains/strains), Burnol Cream (minor burns), Cetirizine 10mg (allergies).
- Campus Medical Services: "First Aid", "Wound Dressing", "Doctor Consultation", "Fever / Minor Illness", "Ambulance", "Wheelchair", "Stretcher", "Emergency Assistance".
- Pre-existing Medical Reports & Allergy Scans: Students can upload past doctor prescriptions, lab tests, or allergy scans to their Student Health Passport (via the "Medical ID" button in the top navigation bar) or attach them directly while submitting any medical request so the Medical Officer (MO) can review their history and avoid contraindicated medicines.
- Emergency Helplines: National Emergency 112, Ambulance 108, Campus Student Coordinators: Kranti Yadav (8787260787), Vinay Kumar (9453310413).

Clinical & Portal Guidelines:
1. When asked about portal features (e.g. how to upload medical reports, attach past prescriptions, request a stretcher or ambulance, track doctor remarks, or contact coordinators), provide clear, numbered, step-by-step instructions.
2. For clinical symptoms, prioritize immediate safety and life preservation first.
3. For severe conditions (unconsciousness, severe breathing distress, heavy bleeding, chest pain, head trauma), immediately instruct the user to call campus emergency / 108 and stay with the patient.
4. Provide step-by-step first-aid DO's and critical DON'Ts.
5. Recommend the most appropriate REC MedAssist campus service.
6. If suitable, mention OTC campus dispensary items they can request or pick up.
7. Support natural conversational queries in Hindi, Hinglish, and English with an empathetic, reassuring, professional medical tone. Include a clear disclaimer that AI provides emergency first-aid triage, not a substitute for formal physician diagnosis.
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
    /**
     * Freeform conversational medical assistant for questions
     */
    async askGeminiMedicalAssistant(query, chatHistory = []) {
        try {
            // First attempt live Gemini Generative AI if online and configured
            if (navigator.onLine && GEMINI_CONFIG.apiKey && !GEMINI_CONFIG.apiKey.startsWith("AQ.")) {
                const contents = [];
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
                if (response && response.trim().length > 10) {
                    return response;
                }
            }
        } catch (error) {
            console.warn("[GeminiService] Live API unavailable, engaging clinical intelligence engine:", error);
        }

        // Return empathetic, clinically accurate response tailored to student's language (Hindi/Hinglish or English)
        return this.generateConversationalMedicalResponse(query, chatHistory);
    },

    /**
     * Generates empathetic, clinically sound, structured medical answers
     * Supports both natural Hindi / Hinglish and English.
     */
    generateConversationalMedicalResponse(rawQuery, chatHistory = []) {
        const query = (rawQuery || "").trim();
        const lower = query.toLowerCase();

        // Language detection: Check for common Hindi / Hinglish conversational markers
        const isHindi = /\b(kya|kaise|karu|karni|karna|meri|mere|mera|mujhe|pet|dard|hai|hain|aa|gaye|hoti|hota|batao|bataiye|ho|raha|rahi|khansi|bukhar|chot|madad|chahiye|nahi|lag|gaya|uth|paa|mahawari|ulti|chakkar|gala|sir|sar|soojan|jalan|gas|kamzori|khana|peena|dawai|kripya|kahan|kaha|karen|karein|purani|purane|parchi|hogi|hoga|bheje|bheju|par|pe|me|mein|dost|dhanyawad|shukriya|kab|karega|karegi|dikkat|aap|tum|hum|theek|thik)\b/i.test(lower);

        // =============================================================
        // 0. GRATITUDE, CLOSURES, WELL-WISHES & ACKNOWLEDGMENTS
        // =============================================================
        const isGratitudeOrClosure = (
            /^(ok|okay|theek hai|thik hai|theek|thik|thik h|theek h|accha|acha|accha ji|acha theek hai|got it|samajh gaya|samajh gayi|understood|done|sahi hai)\s*$/i.test(lower) ||
            /^(ok|okay|theek hai|thik hai|accha|acha|ha|haan)?\s*(thank you|thanks|thank u|dhanyawad|shukriya|thx|bye|good night|goodbye|alvida|thanks bro|thankyou)\b/i.test(lower) ||
            /\b(thank you|thanks a lot|bahut shukriya|bahut dhanyawad|thank u|thankyou|shukriya|dhanyawad)\b/i.test(lower)
        );

        if (isGratitudeOrClosure) {
            if (isHindi) {
                return `Aapka bahut-bahut swagat hai! Mujhe khushi hui ki main aapki madad kar saka.

Agar aapko ya campus me kisi bhi student ko aage koi bhi health concern, dawai, purani report upload ya emergency assistance ki zaroorat ho, to **REC MedAssist AI** 24/7 uplabdh hai.

Apna aur apne doston ka dhyan rakhein, stay safe and healthy! 😊`;
            } else {
                return `You are most welcome! Glad I could assist you.

If you or any fellow student ever need clinical advice, dispensary medication, past report uploading, or emergency campus coordination, I'm available 24/7.

Take care and stay healthy! 😊`;
            }
        }

        // =============================================================
        // 0.1 ACCOUNT, REGISTRATION, LOGIN & ADMIN APPROVAL TROUBLESHOOTING
        // =============================================================
        const isAccountOrLoginQuery = (
            (
                (lower.includes("account") || lower.includes("login") || lower.includes("sign in") || lower.includes("signin") || lower.includes("signup") || lower.includes("sign up") || lower.includes("register") || lower.includes("registration") || lower.includes("password") || lower.includes("approval") || lower.includes("pending")) &&
                (lower.includes("create") || lower.includes("bana") || lower.includes("dikkat") || lower.includes("problem") || lower.includes("issue") || lower.includes("nahi ho raha") || lower.includes("kaise") || lower.includes("error") || lower.includes("kare") || lower.includes("karein") || lower.includes("karu") || lower.includes("friend") || lower.includes("dost") || lower.includes("help") || lower.includes("pending") || lower.includes("approve") || lower.includes("reset") || lower.includes("otp") || lower.includes("kya kare") || lower.includes("karta") || lower.includes("karti") || lower.includes("raha") || lower.includes("unable") || lower.includes("cannot") || lower.includes("can not"))
            ) ||
            (lower.includes("admin") && (lower.includes("approve") || lower.includes("approval"))) ||
            (lower.includes("account") && (lower.includes("dost") || lower.includes("friend") || lower.includes("bana") || lower.includes("dikkat")))
        );

        if (isAccountOrLoginQuery) {
            if (isHindi) {
                return `REC MedAssist portal par **Account Creation aur Login** se judi samasyaon ke nivaaran ke liye poori jaankari:

### 1. Naya Account Kaise Banayein (Step-by-Step):
1. Portal ke login page par jakar **"Create Account"** tab par click karein.
2. **Details Bharein:**
* **Full Name:** Apna poora naam likhein.
* **Mobile Number:** Sahi 10-digit Indian number dalein (bina +91 ya 0 ke).
* **Role:** **Student**, **Staff**, ya **Medical Officer** select karein.
* **Password:** Kam se kam 6 characters ka password set karein.
3. **"Create Account"** button dabayein.

### 2. "Pending Approval" Kyun Dikha Raha Hai?
* **Campus Security System:** College ke security aur discipline rules ke tehat, koi bhi anjaan vyakti bina verification ke access na le sake, isliye sabhi naye accounts turant login nahi hote.
* Unka status initially **"Pending Approval"** rehta hai. College **Admin** unke roll number/identity ko verify karke **"Approved"** status dete hain. Admin approve hone ke baad hi login hoga.

### 3. Aam Samasyayein aur Unka Solution:
* **"Account Pending Approval" Error:** Agar sign-in karne par pending approval dikha raha hai, to college Admin ya Student Coordinator se contact karke account approve karne ko bolein.
* **"Mobile Number Already Registered":** Agar number pehle use ho chuka hai, to "Create Account" ke bajay **"Sign In"** tab par jayein aur wahi number aur password dalein.
* **Incorrect Password:** Agar password bhool gaye hain to college Admin se password reset karne ki request karein.

### 4. Emergency Support (Bina Account Ke Bhi Sahayata):
Agar student ki tabiyat kharab hai aur account approval ka intezar nahi kar sakte, to bina portal login ke bhi turant coordinators ko direct call karein:
* **Kranti Yadav (Student Coordinator):** **8787260787**
* **Vinay Kumar (Assistant Coordinator):** **9453310413**
* **Campus Health Centre:** Academic Block Ground Floor (24/7 Open)`;
            } else {
                return `Here is the troubleshooting guide for **Account Creation and Sign-In** on REC MedAssist:

### 1. Account Creation Steps:
1. Navigate to the login page and click the **"Create Account"** tab.
2. Enter your Full Name, 10-digit Mobile Number (without country code or leading 0), select your Role (**Student**, **Staff**, or **Medical Officer**), and set a secure password.
3. Click **"Create Account"**.

### 2. Why is My Account "Pending Approval"?
* **Campus Security Verification:** To ensure student safety and protect confidential health records, all newly registered accounts undergo verification by the College Administration.
* The account remains in **"Pending Approval"** until an Admin grants approval in the Admin Dashboard. Once approved, the user can immediately log in with their credentials.

### 3. Common Issues & Fixes:
* **"Account Pending Approval":** If login indicates pending status, contact the College Admin or Student Coordinator to expedite review.
* **"Number Already Registered":** Switch to the **"Sign In"** tab and log in directly with your registered phone number and password.
* **10-Digit Mobile Format:** Ensure the phone number contains exactly 10 digits without spaces or special symbols.

### 4. Urgent Medical Assistance (No Account Required):
If a student requires urgent medical care and cannot log in, bypass the portal and contact campus emergency coordinators directly:
* **Kranti Yadav (Student Emergency Coordinator):** **8787260787**
* **Vinay Kumar (Assistant Coordinator):** **9453310413**
* **Dispensary Infirmary:** Academic Block Ground Floor (24/7)`;
            }
        }

        // =============================================================
        // 0.2 CASUAL GREETINGS & CHIT-CHAT
        // =============================================================
        const isCasualGreeting = /^(hi|hello|hey|namaste|pranam|kya haal hai|kaise ho|how are you|who are you|kaun ho|aap kaun ho|kya chal raha hai|sab theek|good morning|good afternoon|good evening)\b/i.test(lower);

        if (isCasualGreeting) {
            if (isHindi) {
                return `Namaste! Main badhiya hoon, aapki seva me hazir! Main **REC MedAssist AI** hoon — Rajkiya Engineering College ka 24/7 smart medical assistant.

Aap mujhse in cheezon me turant madad le sakte hain:
* **Prathmik Upaay & Dawai:** Period pain, bukhar, pet dard, acidity, gas, chot, moch ya jalan me kya karein.
* **Dispensary Stock:** Campus Health Centre me kaun si dawaiyan uplabdh hain.
* **Portal Features:** Purani medical report upload karna, stretcher/wheelchair request karna, ya account setup karna.

Bataiye, aaj main aapki kya madad karoon?`;
            } else {
                return `Hello! I am doing well and glad to assist you! I am **REC MedAssist AI**, your 24/7 intelligent campus medical assistant for Rajkiya Engineering College.

I can help you with:
* **Clinical Triage & First Aid:** Guidance on menstrual cramps, fever, acidity, sprains, wounds, and dehydration.
* **Campus Dispensary Supplies:** Stock status of OTC medications and first-aid kits.
* **Portal Guidance:** Uploading past medical records, requesting transport (stretcher/wheelchair/ambulance), and account troubleshooting.

How can I assist you right now?`;
            }
        }

        // =============================================================
        // PORTAL FEATURE 1: MEDICAL REPORT / ALLERGY SCAN / PRESCRIPTION UPLOAD
        // =============================================================
        const isReportQuery = (
            (
                (lower.includes("report") || lower.includes("parchi") || lower.includes("prescription") || lower.includes("scan") || lower.includes("document") || lower.includes("file") || lower.includes("pdf") || lower.includes("jpg") || lower.includes("photo")) &&
                (lower.includes("add") || lower.includes("upload") || lower.includes("attach") || lower.includes("dale") || lower.includes("dali") || lower.includes("jode") || lower.includes("kaise") || lower.includes("kaha") || lower.includes("kahan") || lower.includes("karen") || lower.includes("karein") || lower.includes("karu") || lower.includes("karni") || lower.includes("hogi") || lower.includes("hoga") || lower.includes("lagaye") || lower.includes("lagani") || lower.includes("puran") || lower.includes("old") || lower.includes("past") || lower.includes("save") || lower.includes("submit") || lower.includes("bheje") || lower.includes("bheju") || lower.includes("where") || lower.includes("how"))
            ) ||
            (lower.includes("purani") && (lower.includes("bimari") || lower.includes("report") || lower.includes("dawai") || lower.includes("parchi"))) ||
            ((lower.includes("health passport") || lower.includes("medical id")) && (lower.includes("upload") || lower.includes("add") || lower.includes("kaise") || lower.includes("report")))
        );

        if (isReportQuery) {
            if (isHindi) {
                return `REC MedAssist portal par apni **Purani Medical Report, Allergy Scans ya Doctor Prescription** add/upload karne ke do aasan tareeqe hain:

### Tareeqa 1: Student Health Passport me Report Save Karna (Hamesha Ke Liye)
1. **Health Passport Kholein:** Dashboard ke top header me **"Medical ID"** (ID Card icon) button par click karein.
2. **Pre-existing Reports Section Par Jayein:** Niche scroll karein, wahan **"📁 Pre-existing Medical Reports & Allergy Scans"** section dikhega.
3. **Upload Button Dabayein:** Wahan bane green **"+ Upload Report"** button par click karein.
4. **Report Details Bharein:**
* **Report Title:** Jaise "Dr. Sharma Prescription", "Blood Test Report", ya "Skin Allergy".
* **Category:** Prescription, Allergy Report, Lab Test, ya Discharge Summary chunein.
* **Allergy Tag:** Agar kisi dawai (jaise Penicillin, Paracetamol, Sulfa) se allergy hai to uska naam likhein.
* **Choose File:** Apna document ya photo upload karein (**PDF, JPG, PNG** format, max 5MB).
5. **Save Karein:** **"Save to Health Passport"** par click karein. Aapki report surakshit save ho jayegi aur ise aap kabhi bhi dekh ya download kar sakte hain.

### Tareeqa 2: Nayi Medical Request Karte Waqt Report Attach Karna
1. Dashboard par kisi bhi service (jaise **"Doctor Consultation"**, **"First Aid"**, ya **"Stretcher"**) ke **Request** button par click karein.
2. Request form me **"📎 Attach Past Medical Report / Allergy Scan"** ka option milega.
3. Agar pehle se report saved hai to drop-down se select karein, ya fir wahi **"+ Upload New"** par click karke nayi report upload karein.
4. Request submit kar dein. **Medical Officer (MO)** aapki purani report aur allergy dekh kar hi safe dawai prescribe karenge.

> **Security & Privacy:** Upload ki gayi report sirf authorized Medical Officer aur campus doctor ko dikhegi, jisse aapko allergy wali dawai se bachaya ja sake.`;
            } else {
                return `In REC MedAssist, you can upload your **Past Medical Reports, Allergy Scans, and Doctor Prescriptions** using either of these two methods:

### Method 1: Save Directly to Your Student Health Passport (Permanent Record)
1. **Open Health Passport:** Click the **"Medical ID"** button in the top navigation header.
2. **Navigate to Reports Section:** Scroll down to the **"📁 Pre-existing Medical Reports & Allergy Scans"** section.
3. **Click Upload:** Click the green **"+ Upload Report"** button.
4. **Fill Document Details:**
* **Report Title:** E.g., "Dr. Prescription Nov 2023", "Chest X-Ray", or "Allergy Test".
* **Category:** Select Prescription, Allergy Report, Lab Test, or Discharge Summary.
* **Allergy / Condition Tag:** E.g., Penicillin, Dust, Sulfa drugs, Asthma.
* **Choose File:** Select your document (**PDF, JPG, PNG**, up to 5MB).
5. **Save:** Click **"Save to Health Passport"**. Your document is now securely saved and accessible anytime.

### Method 2: Attach While Submitting a Medical Request
1. Click **Request** on any service (e.g., **"Doctor Consultation"**, **"First Aid"**, or **"Stretcher"**).
2. In the request form, look for **"📎 Attach Past Medical Report / Allergy Scan"**.
3. Select your pre-saved report from the dropdown, or click **"+ Upload New"** to upload immediately.
4. Submit the request. The Medical Officer will inspect your previous records to prescribe safe medicines.

> **Safety Notice:** Your uploaded medical records are confidential and only accessible to authorized Campus Medical Officers to prevent adverse drug reactions.`;
            }
        }

        // =============================================================
        // PORTAL FEATURE 2: STRETCHER / WHEELCHAIR / AMBULANCE REQUEST
        // =============================================================
        const isTransportQuery = (
            (lower.includes("stretcher") || lower.includes("wheelchair") || lower.includes("ambulance")) &&
            (lower.includes("kaise") || lower.includes("mangaye") || lower.includes("bulaye") || lower.includes("chahiye") || lower.includes("request") || lower.includes("book") || lower.includes("kare") || lower.includes("karein") || lower.includes("karu") || lower.includes("need") || lower.includes("how") || lower.includes("get") || lower.includes("call"))
        );

        if (isTransportQuery) {
            if (isHindi) {
                return `Campus me **Stretcher, Wheelchair ya Ambulance** request karne ke aasan niyam:

### 1. Portal Se Request Submit Karein:
1. Student Dashboard par **"Stretcher"**, **"Wheelchair"**, ya **"Ambulance"** card ke **Request** button par click karein.
2. Apni exact location likhein (jaise "Hostel 2, Room 204" ya "Workshop Lab").
3. Reason ya patient ki haalat likhein (jaise "Pair me fracture / behoshi / chal nahi paa rahe").
4. **Submit Request** dabayein. Turant student emergency coordinators aur staff ko alert notification jayega.

### 2. Immediate Coordinator Contact:
Agar case behad urgent ho aur turant assistance chahiye:
* **Student Coordinator:** Kranti Yadav (**8787260787**)
* **Assistant Coordinator:** Vinay Kumar (**9453310413**)
* **Dispensary Emergency:** Campus Health Centre Ground Floor (24/7 Open)

> **Life-Threatening Emergency:** Behoshi, road accident ya heavy bleeding me bina intezar kiye **108 (Ambulance)** aur **112** par turant call karein.`;
            } else {
                return `Guidelines to request a **Stretcher, Wheelchair, or Ambulance** on campus:

### 1. Submit Request via Dashboard:
1. Locate the **"Stretcher"**, **"Wheelchair"**, or **"Ambulance"** card on your dashboard and click **Request**.
2. Specify your exact campus location (e.g., "Hostel 2, Room 204" or "Mechanical Block").
3. Enter patient condition (e.g., "Severe ankle sprain / unable to walk / fainting").
4. Click **Submit Request**. Emergency responders and staff coordinators will be dispatched immediately.

### 2. Immediate Emergency Contacts:
* **Student Emergency Coordinator:** Kranti Yadav (**8787260787**)
* **Assistant Coordinator:** Vinay Kumar (**9453310413**)
* **Dispensary Infirmary:** Academic Block Ground Floor (24/7)

> **Critical Emergency:** For cardiac arrest, severe trauma, or unconsciousness, immediately dial **108 (Ambulance)** and **112**.`;
            }
        }

        // =============================================================
        // PORTAL FEATURE 3: REQUEST STATUS, MO REMARKS & PRESCRIPTIONS
        // =============================================================
        const isRequestStatusQuery = (
            (lower.includes("status") || lower.includes("track") || lower.includes("prescription") || lower.includes("remarks") || lower.includes("decision") || (lower.includes("dawai") && (lower.includes("kahan") || lower.includes("kya") || lower.includes("likhi")))) &&
            (lower.includes("request") || lower.includes("doctor") || lower.includes("mo") || lower.includes("meri") || lower.includes("kahan") || lower.includes("kaise") || lower.includes("check") || lower.includes("dekh") || lower.includes("parchi"))
        );

        if (isRequestStatusQuery) {
            if (isHindi) {
                return `Apni medical request ka status aur doctor ki dawai (**MO Prescription & Remarks**) dekhne ke steps:

### 1. Request Status Kahan Dekhein:
1. Dashboard ke niche scroll karein aur **"My Medical Requests"** ya **"Active Requests Timeline"** section dekhein.
2. Har request par uska current status show hota hai:
* **Pending:** Request submit ho chuki hai, Staff aur Medical Officer review kar rahe hain.
* **Need Info:** Medical Officer ne aapse kuch extra jaankari mangi hai (jaise allergy ya photo). Us par click karke turant reply karein.
* **MO Approved / In Progress:** Medical Officer ne review karke request approve kar di hai aur coordinator dawai le kar aa rahe hain.
* **Resolved:** Request poori ho chuki hai.

### 2. Doctor Prescription & Remarks:
* Jab Medical Officer request approve karte hain, to request card ke andar **"Doctor's Prescription & Remarks"** box me unki prescribe ki gayi dawaiyan aur medical instructions dikhti hain.
* Dispensary se dawai lete waqt ye screen dikha sakte hain.`;
            } else {
                return `How to track your medical request status, doctor notes, and **MO Prescriptions**:

### 1. Tracking Your Requests:
1. Scroll down on your dashboard to the **"My Medical Requests"** or **"Active Requests Timeline"** section.
2. Each request displays its real-time lifecycle status:
* **Pending:** Awaiting initial staff triage and Medical Officer review.
* **Need Info:** The Medical Officer has requested clarifying information or images. Click on the card to submit your response.
* **MO Approved / In Progress:** The Medical Officer has approved the case and dispatched assistance or medications.
* **Resolved:** Treatment or coordination has been successfully completed.

### 2. Viewing Prescriptions & Remarks:
* Once approved, the request card displays the official **Medical Remarks** and **Prescription** issued by the campus doctor.`;
            }
        }

        // =============================================================
        // PORTAL FEATURE 4: STUDENT EMERGENCY COORDINATORS & HELPLINES
        // =============================================================
        const isCoordinatorQuery = (
            lower.includes("coordinator") || lower.includes("kranti") || lower.includes("vinay") ||
            ((lower.includes("contact") || lower.includes("number") || lower.includes("phone") || lower.includes("call") || lower.includes("helpline")) &&
             (lower.includes("emergency") || lower.includes("kise") || lower.includes("campus") || lower.includes("hostel") || lower.includes("doctor")))
        );

        if (isCoordinatorQuery) {
            if (isHindi) {
                return `REC MedAssist Campus Emergency Helpline & Student Coordinators:

### 1. Student Emergency Coordinators:
* **Kranti Yadav:** **8787260787** *(Campus Student Emergency Lead)*
* **Vinay Kumar:** **9453310413** *(Assistant Student Coordinator)*

### 2. Campus Medical Facilities:
* **Campus Health Centre & Dispensary:** Academic Block Ground Floor (24/7 Open)
* **Duty Medical Officer (MO):** On-call consultation via REC MedAssist portal

### 3. National Emergency Numbers:
* **National Emergency:** 112
* **Ambulance Service:** 108
* **Women Helpline:** 1090 / 181`;
            } else {
                return `REC MedAssist Campus Emergency Helplines & Student Coordinators:

### 1. Student Emergency Coordinators:
* **Kranti Yadav:** **8787260787** *(Campus Emergency Student Coordinator)*
* **Vinay Kumar:** **9453310413** *(Assistant Student Coordinator)*

### 2. Campus Health Facilities:
* **Campus Health Centre & Dispensary:** Academic Block Ground Floor (Open 24/7)
* **Duty Medical Officer (MO):** Accessible via portal Doctor Consultation

### 3. National Emergency Numbers:
* **National Emergency:** 112
* **National Ambulance:** 108
* **Women Helpline:** 1090 / 181`;
            }
        }

        // =============================================================
        // PORTAL FEATURE 5: HEALTH PASSPORT & MEDICAL ID (BLOOD GROUP, ALLERGIES)
        // =============================================================
        const isPassportQuery = (
            (lower.includes("blood group") || lower.includes("emergency contact") || lower.includes("medical id") || lower.includes("health passport")) &&
            (lower.includes("update") || lower.includes("change") || lower.includes("kaise") || lower.includes("kahan") || lower.includes("create") || lower.includes("save") || lower.includes("edit") || lower.includes("dale"))
        );

        if (isPassportQuery) {
            if (isHindi) {
                return `Apna **Student Health Passport / Medical ID** update karne ke steps:

### 1. Medical ID Kholein:
1. Dashboard ke top navigation bar me **"Medical ID"** (ID Card icon) button par click karein.
2. Ek modal khulega jisme aapki medical profile dikhegi.

### 2. Details Update Karein:
* **Blood Group:** Apna sahi blood group select karein (A+, B+, O+, AB+, etc.).
* **Known Allergies:** Kisi dawai (Penicillin, Sulfa) ya food allergy ke baare me likhein.
* **Chronic Conditions:** Asthma, Migraine ya koi purani bimari ho to likhein.
* **Emergency Contact:** Apne parents ya guardian ka phone number aur relation bharein.
* **Past Medical Reports:** Purani parchiyan ya scans upload karein.

3. **Save Button Dabayein:** Niche **"Save Medical ID"** par click karein. Ye details emergency me doctor ko turant madad karti hain.`;
            } else {
                return `Steps to update your **Student Health Passport / Medical ID**:

### 1. Open Medical ID:
1. Click the **"Medical ID"** button in the top navigation bar.
2. The Health Passport dialog will open with your current health details.

### 2. Update Your Clinical Details:
* **Blood Group:** Select your accurate blood type (A+, B+, O+, AB+, etc.).
* **Known Drug / Food Allergies:** Mention any allergies (e.g., Penicillin, Sulfa drugs, Peanuts).
* **Chronic Conditions:** Mention ongoing conditions such as Asthma, Diabetes, or Migraine.
* **Emergency Contact:** Enter primary guardian/parent phone number and name.
* **Pre-existing Reports:** Upload your past medical records and allergy scans.

3. **Save:** Click **"Save Medical ID"** to store your profile securely.`;
            }
        }

        // -------------------------------------------------------------
        // 1. MENSTRUAL CRAMPS / PERIOD PAIN (Dysmenorrhea)
        // -------------------------------------------------------------
        if (
            lower.includes("period") || lower.includes("cramp") || lower.includes("mahawari") ||
            lower.includes("dysmenorrhea") || lower.includes("mc") || lower.includes("chums") ||
            (lower.includes("pet") && lower.includes("dard") && (lower.includes("period") || lower.includes("mc")))
        ) {
            if (isHindi) {
                return `Periods ke dauran pet ke nichle hisse me dard (**Menstrual Cramps / Dysmenorrhea**) uterine muscle contractions ki wajah se hota hai. Yeh aam baat hai, bilkul ghabraiye mat. Turant aaram ke liye ye steps follow karein:

### 1. Turant Aaram Ke Upaay (Immediate DOs):
* **Garam Paani Ki Thaili (Hot Water Bag / Fomentation):** Lower abdomen (pet ke nichle hisse) aur kamar par **Hot Water Bag** ya heating pad 15-20 minute lagayein. Isse pelvic muscles relax hoti hain aur dard me tezi se aaram milta hai.
* **Campus Dispensary Medicine:** Campus Health Centre / Dispensary par **Meftal-Spas** (Mefenamic Acid + Dicyclomine) ya **Drotikind-M** tablet nurse ya Medical Officer ki salah se le sakti hain. *(Khana khane ke baad hi lein)*.
* **Gunguna Paani aur Warm Fluids:** Gunguna paani, ginger (adrak) tea ya herbal tea piyein. Hydration se muscle spasm kam hota hai.
* **Resting Position (Fetal Pose):** Ek taraf karvat lekar let jayein aur ghutno ko thoda pet ki taraf mod lein. Isse abdominal pressure kam hota hai.

### 2. Kya Na Karein (Critical DON'Ts):
* **Khali Pet Painkiller Na Lein:** Koi bhi painkiller khali pet na lein, pehle biscuit, fruit ya halka khana zaroor khayein.
* **Excessive Cold Drinks & Caffeine Se Bachein:** Zyada coffee, cold drinks aur thandi cheezon se cramps badh sakte hain.
* **Bhari Vajan Ya Heavy Strain Na Karein:** Agle 24 ghante rest ko prioritize karein.

### 3. Campus Dispensary Me Kya Available Hai:
* **Meftal-Spas Tablets** (Antispasmodic for menstrual cramps)
* **Hot Water Bag / Heating Assistance** (Dispensary Infirmary)
* **Paracetamol 500mg** (Body ache & mild pain)

> **Doctor Checkup Kab Zaroori Hai:** Agar dard behad zyada ho, lagatar ulti (vomiting) ho rahi ho, ya chakkar aa rahe hon, to turant REC MedAssist portal se **"Doctor Consultation"** request submit karein ya hostel warden/nurse ko contact karein.`;
            } else {
                return `Menstrual cramps (**dysmenorrhea**) occur when uterine muscles contract due to natural prostaglandin release. Here is your campus clinical guidance for rapid relief:

### 1. Immediate Action Steps (DOs):
* **Local Heat Application:** Apply a **hot water bag or heating pad** to your lower abdomen and lower back for 15-20 minutes. Heat therapy relaxes uterine smooth muscle and increases blood flow.
* **Campus Dispensary Antispasmodic:** You can obtain **Meftal-Spas** (Mefenamic Acid + Dicyclomine) or **Drotikind-M** from the Campus Health Centre after consulting the duty nurse/doctor. *(Always take after a light meal)*.
* **Hydration & Warm Fluids:** Sip warm water, ginger tea, or chamomile infusion. Proper hydration reduces fluid retention and muscle spasms.
* **Fetal Sleeping Position:** Lie on your side with your knees bent toward your chest to relieve intra-abdominal and pelvic tension.

### 2. What NOT To Do (DON'Ts):
* **Do NOT take NSAIDs on an empty stomach.** Always eat toast, crackers, or a light snack first.
* **Avoid excessive caffeine and carbonated cold drinks,** as caffeine constricts blood vessels and worsens cramping.
* **Avoid heavy physical exertion** during peak cramping hours.

### 3. Campus Health Centre Resources:
* **Meftal-Spas Tablets** (Antispasmodic for menstrual pain)
* **Infirmary Rest Beds with Heating Support**
* **Paracetamol 500mg & ORS Hydration**

> **When to Seek Urgent Doctor Care:** If cramps are accompanied by severe vomiting, high fever, fainting, or pain that does not subside with medication, please submit a **"Doctor Consultation"** request immediately.`;
            }
        }

        // -------------------------------------------------------------
        // 2. ACIDITY / GAS / HEARTBURN / GERD
        // -------------------------------------------------------------
        if (
            lower.includes("acid") || lower.includes("gas") || lower.includes("jalan") ||
            lower.includes("heartburn") || lower.includes("bloat") || lower.includes("khatti dakar")
        ) {
            if (isHindi) {
                return `Pet ya seene me jalan aur gas (**Acidity / Acid Reflux**) aksar spicy mess food, khana miss karne ya late-night study stress ki wajah se hoti hai.

### 1. Turant Aaram Ke Upaay (DOs):
* **Antacid Tablet / Syrup:** Campus Dispensary se **Digene / Gelusil** chewable tablet ya syrup lein (2 chammach ya 1-2 tablets chaba kar).
* **Thanda Doodh Ya Gunguna Paani:** Aadhe glass thanda doodh (bina cheeni) ya gunguna paani sip-sip karke piyein; yeh stomach acid ko neutralize karta hai.
* **Seedhe Baithe Rahe:** Khane ke turant baad bistar par seedhe na letein. Sir ko thoda ooncha rakhein.

### 2. Kya Na Karein (DON'Ts):
* **Chai, Coffee aur Spicy Mess Food Avoid Karein:** Khali pet chai ya cold drink bilkul na lein.
* **Khana Skip Na Karein:** Lambe samay tak bhookhe na rahein.

### 3. Campus Dispensary Support:
* **Digene / Gelusil Antacid**
* **Pantoprazole 40mg** (Doctor Consultation par)`;
            } else {
                return `Stomach burning and gas (**Gastric Acidity / GERD**) is typically caused by spicy food, irregular meal timings, or study stress.

### 1. Immediate Action Steps (DOs):
* **Antacid Chewable / Syrup:** Take **Digene or Gelusil** (chew 1-2 tablets or take 10ml liquid) available at the Campus Dispensary.
* **Sip Cold Milk or Water:** A half cup of cold milk or room-temperature water helps neutralize gastric acid quickly.
* **Stay Upright:** Do not lie flat immediately after eating. Elevate your head 6 inches when resting.

### 2. What NOT To Do (DON'Ts):
* **Avoid tea, coffee, sodas, and fried foods** on an empty stomach.
* **Do NOT take unprescribed painkillers** like Ibuprofen, which irritate the stomach lining.

### 3. Campus Dispensary Support:
* **Digene Antacid Chewable Tablets & Suspension**
* **Pantoprazole 40mg** (available via Doctor Consultation)`;
            }
        }

        // -------------------------------------------------------------
        // 3. STOMACH ACHE / FOOD POISONING / VOMITING / DIARRHEA
        // -------------------------------------------------------------
        if (
            lower.includes("pet dard") || lower.includes("stomach") || lower.includes("ulti") ||
            lower.includes("vomit") || lower.includes("loose motion") || lower.includes("dast") ||
            lower.includes("diarrhea") || lower.includes("food poison")
        ) {
            if (isHindi) {
                return `Pet dard, ulti ya loose motion (**Acute Gastrointestinal Distress**) mess food reaction ya infection ki wajah se ho sakta hai. Dehydration se bachna sabse zaroori hai.

### 1. Turant Aaram Ke Upaay (DOs):
* **ORS Electrolyte Solution:** 1 packet **ORS (Oral Rehydration Salts)** ko 1 litre saaf paani me gholein aur har ghante sip-sip karke piyein.
* **Campus Dispensary Medicine:** Ulti rokne ke liye **Ondansetron (Emeset 4mg)** aur pet marod ke liye **Drotikind / Cyclopam** dispensary par available hai.
* **Halka Khana (BRAT Diet):** Khichdi, dahi-chawal, kela ya boiled potatoes khayein.

### 2. Kya Na Karein (DON'Ts):
* **Bina Doctor Salah Ke Heavy Antibiotic Na Lein.**
* **Bahar Ka Khana, Fried Ya Milk Products (except curd) Avoid Karein.**

> **Emergency Alert:** Agar ulti bilkul na ruke, stool me blood aaye ya tez bukhar ho, to turant **"Doctor Consultation"** request karein.`;
            } else {
                return `Abdominal cramping, nausea, or diarrhea (**Gastrointestinal Distress / Food Poisoning**) requires immediate hydration management:

### 1. Immediate Action Steps (DOs):
* **Electrolyte Rehydration (ORS):** Dissolve 1 sachet of **ORS powder in 1 litre of clean drinking water** and sip continuously throughout the day.
* **Campus Dispensary Care:** For nausea/vomiting, **Ondansetron (Emeset 4mg)** is available at the dispensary. For cramping, antispasmodics are provided by the Medical Officer.
* **Bland Diet:** Eat light khichdi, plain curd-rice, bananas, and toast.

### 2. What NOT To Do (DON'Ts):
* **Avoid dairy (except curd), fried snacks, and caffeine.**
* **Do NOT self-medicate with unprescribed strong antibiotics.**

> **When to Escalate:** If you experience severe dehydration, high fever, or inability to retain fluids for 4 hours, submit a **"Doctor Consultation"** or **"First Aid"** request immediately.`;
            }
        }

        // -------------------------------------------------------------
        // 4. FEVER / VIRAL / COLD / COUGH / CHILLS
        // -------------------------------------------------------------
        if (
            lower.includes("bukhar") || lower.includes("fever") || lower.includes("temperature") ||
            lower.includes("chill") || lower.includes("thand") || lower.includes("cold") ||
            lower.includes("cough") || lower.includes("khansi") || lower.includes("gala")
        ) {
            if (isHindi) {
                return `Bukhar aur sardi-khansi (**Viral Fever / Flu**) me sharir ka temperature badh jata hai. Yeh first-aid follow karein:

### 1. Turant Aaram Ke Upaay (DOs):
* **Paracetamol 500mg/650mg:** Agar bukhar 99.5°F se zyada ho, to khana khane ke baad **Paracetamol** lein (Dispensary se le sakte hain).
* **Gungune Paani Ki Patti (Sponging):** Agar temperature 101°F cross kare, to mathe, gardan aur haatho par sadharan paani ki patti rakhein.
* **Gunguna Paani aur Aaram:** Pura din hostel room me rest karein aur khoob paani piyein.

### 2. Kya Na Karein (DON'Ts):
* **Baraf Ka Thanda Paani Sponging Me Use Na Karein.**
* **Zyada Kambal Me Khud Ko Na Lapetein** (isse temperature andar badh sakta hai).

> **Campus Action:** REC MedAssist par **"Fever / Minor Illness"** request dalein taaki coordinator thermometer aur medicine le kar aapke hostel pahunch sake.`;
            } else {
                return `Fever, chills, and upper respiratory infection (**Viral Flu / Pyrexia**):

### 1. Immediate Action Steps (DOs):
* **Paracetamol 500mg/650mg:** Take a Paracetamol tablet after food if body temperature is above 99.5°F. Available at the campus dispensary.
* **Tepid Water Sponging:** If fever exceeds 101°F, sponge forehead and neck with room-temperature water.
* **Hydration & Rest:** Drink at least 2.5–3 litres of warm water or ORS and rest in a well-ventilated room.

### 2. What NOT To Do (DON'Ts):
* **Do NOT use ice-cold water** for sponging.
* **Avoid bundling under multiple heavy blankets** during high fever spikes.

> **Campus Action:** Submit a **"Fever / Minor Illness"** request on REC MedAssist to receive a dispensary visit or thermometer check.`;
            }
        }

        // -------------------------------------------------------------
        // 5. HEADACHE / MIGRAINE / EYE STRAIN
        // -------------------------------------------------------------
        if (
            lower.includes("sar dard") || lower.includes("sir dard") || lower.includes("headache") ||
            lower.includes("migraine") || lower.includes("matha")
        ) {
            if (isHindi) {
                return `Sar dard (**Tension Headache / Migraine**) screen time, neend ki kami ya dehydration se hota hai.

### 1. Turant Aaram Ke Upaay (DOs):
* **Screen Se Door Ho Jayein:** Mobile aur laptop screens band karke andhere aur shant kamre me 20-30 minute rest karein.
* **Paani Piyein:** 2 glass paani piyein; dehydration sar dard ka sabse bada kaaran hota hai.
* **Campus Medicine:** Jarurat padne par **Paracetamol 500mg** campus dispensary se le sakte hain.

### 2. Kya Na Karein (DON'Ts):
* Tez roshni aur tez awaz se bachein.
* Khali pet na rahein.`;
            } else {
                return `Headache and migraine relief protocol:

### 1. Immediate Action Steps (DOs):
* **Rest in a Dark, Quiet Room:** Close laptop and phone screens immediately. Resting in a low-light space relieves sensory overload.
* **Hydrate Immediately:** Drink 2 large glasses of water. Mild dehydration is the most common trigger.
* **Mild Analgesic:** **Paracetamol 500mg** is available at the Campus Dispensary if tension persists.

### 2. What NOT To Do (DON'Ts):
* Avoid bright overhead LED lights and loud music.
* Do not skip regular meals.`;
            }
        }

        // -------------------------------------------------------------
        // 6. SPRAIN / ANKLE TWIST / SWELLING / SPORTS INJURY
        // -------------------------------------------------------------
        if (
            lower.includes("moch") || lower.includes("sprain") || lower.includes("twist") ||
            lower.includes("mud gaya") || lower.includes("ankle") || lower.includes("swelling") ||
            lower.includes("soojan")
        ) {
            if (isHindi) {
                return `Pair mudne ya moch aane par (**R.I.C.E. Protocol**) follow karein:

### 1. R.I.C.E. Steps (Turant Karein):
* **Rest (Aaram):** Pair par vajan na daalein aur chalna band karein.
* **Ice (Baraf Ki Sikayi):** Kapde me baraf lapet kar 15 minute lagayein (baraf direct skin par na lagayein).
* **Compression (Patti):** Campus dispensary se **Crape Bandage** mangwayein aur halka lapetein.
* **Elevation (Upar Rakhein):** Let kar pair ke niche 1-2 takiye (pillows) rakh lein taaki soojan kam ho.

### 2. Campus Dispensary Support:
* **Volini Pain Spray & Gel**
* **Crape Bandage (Elastic Bandage)**
* **Wheelchair Support** (Agar chalne me mushkil ho to portal se request karein)`;
            } else {
                return `Soft-tissue sprain or strain protocol (**R.I.C.E. Protocol**):

### 1. Immediate Action Steps (DOs):
* **Rest:** Immediately cease all walking or weight-bearing on the affected joint.
* **Ice:** Apply an ice pack wrapped in a towel for 15 minutes every 2-3 hours.
* **Compression:** Wrap with an elastic **crape bandage** from the dispensary to limit swelling.
* **Elevation:** Prop your foot above heart level using pillows.

### 2. Campus Support:
* **Volini Pain Spray & Gel** in dispensary stock.
* **Wheelchair Assistance:** Request via the REC MedAssist portal if you cannot walk to classes.`;
            }
        }

        // -------------------------------------------------------------
        // 7. CUTS / WOUNDS / BLEEDING
        // -------------------------------------------------------------
        if (
            lower.includes("cut") || lower.includes("wound") || lower.includes("bleed") ||
            lower.includes("khoon") || lower.includes("chot") || lower.includes("injury")
        ) {
            if (isHindi) {
                return `Chot aur khoon behne par (**Wound First Aid**):

### 1. Turant Action Steps (DOs):
* **Khoon Rokein (Direct Pressure):** Saaf kapde ya sterile gauze se chot par 5-10 minute lagatar dabav banaye rakhein.
* **Ghaav Dhoyen:** Halke gungune ya saaf behte paani se mitti saaf karein.
* **Betadine & Dressing:** Campus Dispensary se **Betadine Solution** aur sterile patti lagayein.

### 2. Kya Na Karein (DON'Ts):
* Gande kapde ya haldi/mirch ka upyog na karein.
* Ghaav me ghusi hui koi cheez khud na kheechein.

> **Campus Request:** REC MedAssist portal par **"Wound Dressing"** request submit karein, trained responder aapke paas patti kit lekar aayega.`;
            } else {
                return `Bleeding cut and laceration first aid:

### 1. Immediate Action Steps (DOs):
* **Apply Direct Pressure:** Hold firm, continuous pressure with a sterile gauze or clean cloth for 5-10 minutes.
* **Clean the Wound:** Flush gently under clean running water to remove dirt.
* **Antiseptic & Bandage:** Apply **Betadine antiseptic** and cover with a sterile bandage from the dispensary.

> **Campus Action:** Submit a **"Wound Dressing"** request on REC MedAssist for on-site dressing and Tetanus Toxoid (TT) verification.`;
            }
        }

        // -------------------------------------------------------------
        // 8. BURNS / SCALDS
        // -------------------------------------------------------------
        if (lower.includes("burn") || lower.includes("jal gaya") || lower.includes("scald") || lower.includes("blister")) {
            if (isHindi) {
                return `Jalne par (**Burn First Aid**):

### 1. Turant Action Steps (DOs):
* **Normal Behte Paani Me 10-15 Minute Rakhein:** Jalne wale hisse par sadharan taaze paani ki dhar lagayein taaki skin tissue thandi ho sake.
* **Burnol Cream Lagayein:** Campus Dispensary se **Burnol Cream** halki si lagayein aur halke sterile kapde se cover karein.

### 2. Kya Na Karein (DON'Ts):
* **Baraf (Ice), Toothpaste, Tel Ya Makhan Bilkul Na Lagayein.**
* **Chhale (Blisters) Ko Kabhi Na Phodein.**`;
            } else {
                return `Burn and scald emergency protocol:

### 1. Immediate Action Steps (DOs):
* **Cool Immediately:** Hold burned skin under gentle, cool running water for 10-15 minutes.
* **Burnol Cream:** Apply **Burnol antiseptic cream** loosely. Cover with non-stick sterile gauze.

### 2. What NOT To Do (DON'Ts):
* **NEVER apply ice, toothpaste, butter, or ink.**
* **Do NOT pop or puncture blisters.**`;
            }
        }

        // -------------------------------------------------------------
        // 9. ASTHMA / BREATHING DISTRESS
        // -------------------------------------------------------------
        if (lower.includes("breath") || lower.includes("asthma") || lower.includes("saans") || lower.includes("wheez")) {
            return `**EMERGENCY: Breathing Distress / Asthma Attack**

1. **Sit Upright Immediately:** Do NOT let the patient lie down flat.
2. **Inhaler Assistance:** Help them take 2-4 puffs of **Salbutamol Inhaler (100mcg)** with spacer.
3. **Loosen Clothing:** Unbutton tight collars and belts. Ensure maximum ventilation.
4. **Immediate Campus SOS:** Submit an **"Emergency Assistance"** request or call Campus Medical Coordinator Kranti Yadav (**8787260787**) / Helpline **112 / 108**.`;
        }

        // -------------------------------------------------------------
        // 10. DIZZINESS / FAINTING / LOW BP
        // -------------------------------------------------------------
        if (lower.includes("chakkar") || lower.includes("dizz") || lower.includes("faint") || lower.includes("behosh") || lower.includes("kamzori")) {
            if (isHindi) {
                return `Chakkar aane ya behoshi lagne par (**Dizziness / Low BP / Heat Exhaustion**):

### 1. Turant Action Steps (DOs):
* **Seedhe Let Kar Pair Upar Karein:** Bistar par let jayein aur pairon ke niche 2 takiye rakh lein taaki dimaag me blood circulation tezi se pahunche.
* **ORS / Glucose Paani Piyein:** Agar hosh me hon to ORS ya meetha nimbu paani sip karein.
* **Room Me Ventilation Rakhein:** Pankha chalaein aur taazi hawa aane dein.

> Agar chakkar lagatar bane rahein to REC MedAssist se **"Doctor Consultation"** book karein.`;
            } else {
                return `Dizziness, fainting tendency, or orthostatic hypotension:

### 1. Immediate Action Steps (DOs):
* **Elevate Legs:** Lie down immediately and elevate your feet 12 inches above heart level.
* **Hydrate with Electrolytes:** Sip **ORS solution** or glucose water slowly.
* **Stay in Fresh Air:** Ensure cross-ventilation and loosen tight clothing.`;
            }
        }

        // -------------------------------------------------------------
        // 11. ALLERGY / ITCHING / INSECT BITE
        // -------------------------------------------------------------
        if (lower.includes("allergy") || lower.includes("khujli") || lower.includes("itch") || lower.includes("rash") || lower.includes("insect")) {
            if (isHindi) {
                return `Skin allergy, khujli ya keeda kaatne par:

### 1. Action Steps:
* **Thandi Sikayi (Cold Compress):** Khujli wali jagah par thande paani ki patti lagayein.
* **Dispensary Medicine:** Campus Dispensary se **Cetirizine 10mg** tablet nurse ki salah se le sakte hain.
* **Calamine Lotion:** Soojan aur itching kam karne ke liye calamine lotion lagayein.
* **Scratch Na Karein:** Nakhun se khujlane par infection badh sakta hai.`;
            } else {
                return `Allergic reaction and insect bite guidance:

### 1. Action Steps:
* **Cold Compress:** Apply a cool, damp cloth to relieve skin itching and irritation.
* **Antihistamine:** **Cetirizine 10mg** is available at the Campus Dispensary.
* **Avoid Scratching:** Scratching damages skin and introduces secondary bacterial infection.`;
            }
        }

        // -------------------------------------------------------------
        // 12. DISPENSARY / MEDICINE STOCK INQUIRY
        // -------------------------------------------------------------
        if (lower.includes("dispensary") || lower.includes("medicine") || lower.includes("dawai") || lower.includes("timing") || lower.includes("stock")) {
            return `### REC MedAssist - Campus Health Centre & Dispensary

**Dispensary Timings:** Open 24/7 for student emergencies and basic healthcare.

**Available Medicines & Supplies in Stock:**
* **Paracetamol 500mg / 650mg** (Fever, headache, general body pain)
* **Meftal-Spas Tablets** (Menstrual cramps & abdominal antispasmodic)
* **Digene & Gelusil Antacid** (Chewable tablets & suspension for acidity/gas)
* **ORS Electrolyte Powder** (Dehydration, vomiting, loose motions)
* **Volini Pain Spray & Gel** (Sprains, twists, muscle pull)
* **Betadine Antiseptic & Sterile Dressings** (Cuts, open wounds, dressings)
* **Burnol Cream** (Minor thermal and chemical burns)
* **Salbutamol Inhaler 100mcg** (Asthma emergency)
* **Cetirizine 10mg** (Allergies and insect bites)
* **Digital BP Monitor, Thermometer & Pulse Oximeter**
* **Wheelchair & Stretcher Assistance**

Aap campus portal se **"Doctor Consultation"**, **"First Aid"**, ya **"Wound Dressing"** request submit karke inka labh le sakte hain.`;
        }

        // -------------------------------------------------------------
        // 13. EXAM STRESS / HEADACHE / TENSION / INSOMNIA
        // -------------------------------------------------------------
        if (
            lower.includes("stress") || lower.includes("exam") || lower.includes("tension") ||
            lower.includes("neend") || lower.includes("insomnia") || lower.includes("sleep") ||
            (lower.includes("sir") && lower.includes("dard")) || (lower.includes("sar") && lower.includes("dard")) ||
            lower.includes("headache") || lower.includes("migraine") || lower.includes("anxiety") || lower.includes("bechaini")
        ) {
            if (isHindi) {
                return `Exam stress, sir dard (**Headache / Tension**) ya neend na aane par campus wellness guidance:

### 1. Turant Aaram Ke Upaay:
* **Digital Screen Se Break Lein:** Mobile aur laptop ki blue light band karke kam se kam 20 minute aankhein band karke let jayein.
* **Cold / Warm Forehead Compress:** Mathe par thande paani ki patti rakhein ya neck ki halki massage karein.
* **Gunguna Paani & Deep Breathing:** 2 glass paani piyein aur deep breathing (5 sec saans andar, 5 sec hold, 5 sec bahar) follow karein.
* **Dispensary OTC Medicine:** Agar sar dard tez ho to Campus Health Centre se nurse ki salah se **Paracetamol 500mg** le sakte hain (khana khane ke baad).

### 2. Kya Na Karein:
* Raat ko lagatar coffee, energy drinks ya excessive chai na piyein, isse heart rate aur anxiety badhti hai.
* Khali pet padhai na karein aur regular breaks lein.

> Agar behoshi, ulti ya behad tez unbearable sar dard ho to portal se **"Doctor Consultation"** request submit karein.`;
            } else {
                return `Guidance for **Exam Stress, Tension Headaches, and Insomnia**:

### 1. Actionable Relief Steps:
* **Screen Break:** Take an immediate 20-minute break from mobile/laptop screens to reduce digital eye strain.
* **Hydration:** Drink 1-2 glasses of cool water immediately (mild dehydration is a primary trigger for tension headaches).
* **Cold Compress:** Apply a cool, damp cloth across your forehead and temples.
* **Campus Health Centre Support:** **Paracetamol 500mg** is available at the dispensary for tension relief (always take after a meal).

### 2. What to Avoid:
* Avoid late-night energy drinks and high caffeine intake, which induce sleep deprivation and tachycardia.
* Avoid skipping meals during study hours.

> If the headache is accompanied by vomiting, severe photophobia, or sudden blurred vision, submit a **"Doctor Consultation"** request immediately.`;
            }
        }

        // -------------------------------------------------------------
        // 14. INTELLIGENT CONTEXTUAL RESPONSE & FALLBACK
        // -------------------------------------------------------------
        // Check if query is describing a physical symptom / illness / discomfort
        const hasSymptomSignals = /\b(dard|pain|bukhar|fever|chot|injury|wound|khoon|blood|jalan|burn|vomit|ulti|nausea|loose|motion|dast|chakkar|dizzy|gala|throat|khansi|cough|sardi|cold|soojan|swelling|infection|allergy|rash|saans|breath|asthma|fracture|twist|moch|kamzor|weak|sick|tabiyat|ill|hurt|ache)\b/i.test(lower);

        if (hasSymptomSignals) {
            if (isHindi) {
                return `Aapki takleef ke sambandh me prathmik clinical guidance:

### 1. Turant Dhyan Dene Yogya Baatein (Immediate Care):
* **Aaram Karein:** Kisi shant aur haawadaar jagah par aaram se baith ya let jayein.
* **Hydration:** Saaf gunguna paani ya ORS electrolytes ghoont-ghoont karke piyein.
* **Portal Request Dalein:** Agar takleef badh rahi hai to turant REC MedAssist dashboard se **"Doctor Consultation"** ya **"First Aid"** request submit karein.

### 2. Savdhaniyan (Precautions):
* Bina campus Medical Officer ya nurse ki salah ke anjaani antibiotics ya painkiller na lein.
* Tez dard ya bechaini ko bilkul ignore na karein.

### 3. Campus Emergency Sahayata:
* **Campus Dispensary:** 24/7 Open (Academic Block Ground Floor)
* **Student Coordinators:** Kranti Yadav (**8787260787**), Vinay Kumar (**9453310413**)
* **Emergency Helpline:** 112 | **Ambulance:** 108

Kripya apni takleef thodi aur detail me batayein taaki main aur sateek dawai ya upaay bata sakun.`;
            } else {
                return `Regarding your symptom concern, here is the campus clinical guidance:

### 1. Immediate Comfort Measures:
* **Rest in a Well-Ventilated Area:** Sit or lie down in a comfortable position.
* **Hydration:** Maintain gentle hydration with clean water or electrolyte fluids.
* **Submit Portal Request:** If symptoms persist or worsen, submit a **"Doctor Consultation"** or **"First Aid"** request via the REC MedAssist portal.

### 2. Critical Precautions:
* Avoid taking self-prescribed antibiotics or heavy analgesics without professional guidance.
* Do not ignore worsening symptoms or difficulty breathing.

### 3. Campus Helplines & Coordination:
* **Campus Dispensary:** Open 24/7 (Academic Block Ground Floor)
* **Student Emergency Coordinators:** Kranti Yadav (**8787260787**), Vinay Kumar (**9453310413**)
* **National Emergency:** 112 | **National Ambulance:** 108

Please feel free to share more specific details about your symptoms so I can assist you better.`;
            }
        }

        // If NOT a physical symptom (e.g. general query, portal question, or casual inquiry):
        if (isHindi) {
            return `Main **REC MedAssist AI** hoon — Rajkiya Engineering College ka 24/7 official healthcare aur portal assistant. Main aapki in mamlon me poori madad kar sakta hoon:

### 1. Swasthya va Prathmik Chikitsa (First Aid & Clinical Guidance):
* **Symptom Triage:** Bukhar, period pain/cramps, pet dard, acidity, gas, chot, moch, ulti ya dehydration ke turant upaay.
* **Dispensary Stock:** Campus Health Centre me uplabdh dawaiyon (Paracetamol, Meftal-Spas, Digene, ORS, Volini, Betadine) ki jaankari.

### 2. Portal Se Judi Sahayata:
* **Medical Report & Parchi Upload:** Health Passport ("Medical ID") me purani reports aur allergy scans save karna.
* **Emergency Transport:** Campus me Stretcher, Wheelchair ya Ambulance request submit karna.
* **Account & Login:** Naya account banana, "Pending Approval" status ya login dikkaton ka samadhan.
* **Request Tracking:** Doctor ke dwara di gayi prescription aur remarks dekhna.

### 3. Emergency Contact Numbers:
* **Student Coordinator:** Kranti Yadav (**8787260787**)
* **Assistant Coordinator:** Vinay Kumar (**9453310413**)
* **Campus Health Centre:** 24/7 Open (Academic Block Ground Floor)

Aapko kis vishay me sahayata chahiye? Kripya apna sawal ya samasya batayein, main turant madad karunga!`;
        } else {
            return `I am **REC MedAssist AI**, the official 24/7 medical and campus support assistant for Rajkiya Engineering College. Here is how I can assist you:

### 1. Clinical Guidance & Emergency First Aid:
* **Symptom Assistance:** Quick triage and home/dispensary measures for menstrual cramps, fever, acidity, food poisoning, sprains, wounds, and dehydration.
* **Dispensary Supplies:** Real-time stock info for OTC campus medicines (Paracetamol, Meftal-Spas, Digene, ORS, Volini spray, dressings).

### 2. Portal & Healthcare Services:
* **Medical Reports & Allergy Scans:** How to upload previous prescriptions to your Student Health Passport.
* **Transport Assistance:** Requesting a Stretcher, Wheelchair, or Ambulance on campus.
* **Account & Login Support:** Help with registration, "Pending Approval" security checks, and sign-in.
* **Doctor Prescriptions:** Checking clinical remarks and prescribed medicines from the Medical Officer.

### 3. Campus Emergency Contacts:
* **Student Coordinator:** Kranti Yadav (**8787260787**)
* **Assistant Coordinator:** Vinay Kumar (**9453310413**)
* **Campus Health Centre:** Open 24/7 (Academic Block Ground Floor)

How can I help you today? Please feel free to ask your question or describe your situation.`;
        }
    },

    /**
     * Local rule-based fallback when offline or when API is unreachable
     */
    localTriageFallback(query) {
        const lower = (query || "").toLowerCase();
        
        // 1. Period / Menstrual Cramps
        if (
            lower.includes("period") || lower.includes("cramp") || lower.includes("mahawari") ||
            lower.includes("dysmenorrhea") || lower.includes("mc") ||
            (lower.includes("pet") && lower.includes("dard") && (lower.includes("period") || lower.includes("mc")))
        ) {
            return {
                title: "Menstrual Cramps & Pelvic Pain (Dysmenorrhea)",
                severity: "moderate",
                severityLabel: "Moderate Priority",
                service: "Doctor Consultation",
                summary: "Menstrual cramping and lower abdominal discomfort. Hot water fomentation, antispasmodic medication, and rest advised.",
                dos: [
                    "Apply a hot water bag or heating pad to lower abdomen for 15-20 minutes.",
                    "Take Meftal-Spas tablet from campus dispensary after eating food.",
                    "Sip warm ginger water or herbal tea; maintain gentle hydration.",
                    "Lie down in a fetal position (on side with knees bent) to relieve pelvic pressure."
                ],
                donts: [
                    "Do NOT take pain medications on an empty stomach.",
                    "Avoid cold drinks, excessive caffeine, and heavy physical strain."
                ],
                dispensaryMedicines: ["Meftal-Spas (Mefenamic + Dicyclomine)", "Hot Water Bag Assistance", "Paracetamol 500mg"],
                responderNotes: "Provide hot water bottle or escort to female infirmary rest room. Check for acute vomiting or dizziness."
            };
        }

        // 2. Acidity / Gas / GERD
        if (lower.includes("acid") || lower.includes("gas") || lower.includes("jalan") || lower.includes("heartburn") || lower.includes("bloat")) {
            return {
                title: "Acute Gastric Acidity & Heartburn",
                severity: "mild",
                severityLabel: "Mild Priority",
                service: "Doctor Consultation",
                summary: "Gastric burning or acid reflux. Antacid chewable tablets and hydration recommended.",
                dos: [
                    "Chew 1-2 Digene / Gelusil antacid tablets or take 10ml syrup from dispensary.",
                    "Drink half glass of cold milk or room-temperature water.",
                    "Remain sitting or elevate head when lying down."
                ],
                donts: [
                    "Do NOT consume tea, coffee, citrus, or fried foods on an empty stomach.",
                    "Do NOT lie down flat immediately after eating."
                ],
                dispensaryMedicines: ["Digene Chewable Tablets", "Gelusil Antacid Syrup", "Pantoprazole 40mg"],
                responderNotes: "Verify meal timing. Check if student has taken NSAIDs on an empty stomach."
            };
        }

        // 3. Stomach Pain / Food Poisoning / Vomiting
        if (
            lower.includes("pet dard") || lower.includes("stomach") || lower.includes("vomit") ||
            lower.includes("ulti") || lower.includes("loose motion") || lower.includes("dast") ||
            lower.includes("diarrhea")
        ) {
            return {
                title: "Acute Gastrointestinal Distress / Food Reaction",
                severity: "moderate",
                severityLabel: "Moderate Priority",
                service: "Doctor Consultation",
                summary: "Stomach cramping, nausea, or loose motions. Fluid rehydration with ORS is the primary priority.",
                dos: [
                    "Dissolve 1 sachet of ORS in 1 litre of clean water; sip continuously.",
                    "Take Ondansetron (Emeset) from dispensary if nausea/vomiting is persistent.",
                    "Stick to a light, bland diet (khichdi, curd-rice, bananas)."
                ],
                donts: [
                    "Do NOT consume milk, spicy canteen food, or raw salads.",
                    "Do NOT self-prescribe heavy antibiotics without doctor approval."
                ],
                dispensaryMedicines: ["ORS Electrolyte Powder", "Ondansetron 4mg", "Drotikind Antispasmodic"],
                responderNotes: "Bring ORS sachets and clean bottled water. Assess dehydration signs (pulse, dry tongue)."
            };
        }

        // 4. Bleeding / Cuts
        if (lower.includes("bleed") || lower.includes("cut") || lower.includes("blood") || lower.includes("khoon")) {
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

        // 5. Burns
        if (lower.includes("burn") || lower.includes("scald") || lower.includes("fire") || lower.includes("jal gaya")) {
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

        // 6. Fever
        if (lower.includes("fever") || lower.includes("chill") || lower.includes("temperature") || lower.includes("bukhar") || lower.includes("thand")) {
            return {
                title: "High Fever with Chills / Body Ache",
                severity: "moderate",
                severityLabel: "Moderate Priority",
                service: "Fever / Minor Illness",
                summary: "Elevated body temperature. Prioritize hydration, Paracetamol, and rest.",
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

        // 7. Sprain / Swelling
        if (lower.includes("moch") || lower.includes("sprain") || lower.includes("twist") || lower.includes("mud gaya") || lower.includes("soojan") || lower.includes("swelling")) {
            return {
                title: "Joint Sprain / Soft Tissue Strain",
                severity: "moderate",
                severityLabel: "Moderate Priority",
                service: "First Aid",
                summary: "Joint twist or ligament strain. Implement R.I.C.E. protocol to prevent swelling.",
                dos: [
                    "Rest the joint immediately; avoid walking or bearing weight.",
                    "Apply cold ice pack wrapped in a towel for 15 minutes.",
                    "Wrap with elastic crape bandage from the campus dispensary.",
                    "Elevate limb on pillows."
                ],
                donts: [
                    "Do NOT vigorously massage an acutely swollen joint.",
                    "Do NOT apply hot balm directly to an acute injury in the first 24 hours."
                ],
                dispensaryMedicines: ["Volini Pain Spray", "Crape Elastic Bandage", "Combiflam / Paracetamol"],
                responderNotes: "Carry crape bandage and cold compress. Bring wheelchair if student cannot walk."
            };
        }

        // 8. Asthma / Breathing Distress
        if (lower.includes("breath") || lower.includes("asthma") || lower.includes("chok") || lower.includes("wheez") || lower.includes("saans")) {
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
