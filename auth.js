// =====================================================
// REC MedAssist - OTP-Based Mobile Authentication System
// Mobile Phone Number & Secure 6-Digit OTP (Firebase Phone Auth)
// Security: Anti-Flood Cooldown, Brute-Force Lockout (5 attempts = 10 min), Session Verification
// Roles Supported: Student, Staff, Admin
// =====================================================

let loginRole = "Student";
let loginSubmitting = false;

// Security Parameters
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 10;
const RESEND_COOLDOWN_SEC = 60;

// Phone Auth State
let appVerifier = null;
let recaptchaVerified = false;
let phoneConfirmationResult = null;
let currentActivePhone = "";
let resendTimerInterval = null;
// =====================================================
// ROLE SELECTION & SUBTITLE
// =====================================================

function updateSubtitle() {
    const subtitle = document.getElementById("loginSubtitle");
    if (!subtitle) return;

    if (loginRole === "Admin") {
        subtitle.textContent = "Sign in with your authorized administrator mobile number and OTP.";
    } else if (loginRole === "MedicalOfficer") {
        subtitle.textContent = "Sign in with your registered Medical Officer mobile number and OTP.";
    } else if (loginRole === "Staff") {
        subtitle.textContent = "Sign in with your registered college staff mobile number and OTP.";
    } else {
        subtitle.textContent = "Sign in with your registered student mobile number and secure OTP.";
    }
}

function selectLoginRole(button) {
    if (loginSubmitting) return;

    document.querySelectorAll(".role-btn").forEach((btn) => {
        btn.classList.remove("active");
    });

    button.classList.add("active");
    loginRole = button.dataset.role || "Student";

    updateSubtitle();

    // Clear phone input so it shows "Enter 10-digit mobile number"
    const phoneInput = document.getElementById("loginPhone");
    if (phoneInput) {
        phoneInput.value = "";
        phoneInput.placeholder = "Enter 10-digit mobile number";
    }

    // Reset OTP verification view back to phone input if active
    const phoneSection = document.getElementById("phoneInputSection");
    const otpSection = document.getElementById("otpVerifySection");
    if (phoneSection && otpSection && otpSection.style.display !== "none") {
        otpSection.style.display = "none";
        phoneSection.style.display = "block";
    }
    const sendBtn = document.getElementById("sendOtpBtn");
    if (sendBtn) sendBtn.style.display = "";

    // Reset OTP digit inputs
    document.querySelectorAll(".otp-digit").forEach((digit) => {
        digit.value = "";
    });

    // Clear active phone and state
    currentActivePhone = "";
    phoneConfirmationResult = null;
    if (resendTimerInterval) {
        clearInterval(resendTimerInterval);
        resendTimerInterval = null;
    }

    const messageEl = document.getElementById("loginMessage");
    if (messageEl) {
        messageEl.textContent = "";
        messageEl.className = "message";
        messageEl.style.display = "none";
    }
}


// =====================================================
// SECURITY LOCKOUT & RATE LIMITING ENGINE
// =====================================================

function checkLockout() {
    const lockoutUntil = parseInt(sessionStorage.getItem("rec_otp_lockout_until") || "0", 10);
    const banner = document.getElementById("authLockoutBanner");
    const bannerText = document.getElementById("authLockoutText");
    const sendBtn = document.getElementById("sendOtpBtn");
    const verifyBtn = document.getElementById("verifyOtpBtn");

    if (lockoutUntil && Date.now() < lockoutUntil) {
        const remainingMinutes = Math.ceil((lockoutUntil - Date.now()) / 60000);
        if (banner) {
            banner.style.display = "flex";
            if (bannerText) {
                bannerText.textContent = `Security lockout active: 5 failed attempts. Please try again in ${remainingMinutes} minute(s).`;
            }
        }
        if (sendBtn) sendBtn.disabled = true;
        if (verifyBtn) verifyBtn.disabled = true;
        return true;
    }

    if (lockoutUntil && Date.now() >= lockoutUntil) {
        sessionStorage.removeItem("rec_otp_lockout_until");
        sessionStorage.removeItem("rec_otp_failed_attempts");
    }

    if (banner) banner.style.display = "none";
    if (sendBtn && !loginSubmitting) sendBtn.disabled = !recaptchaVerified;
    if (verifyBtn && !loginSubmitting) verifyBtn.disabled = false;
    return false;
}

function recordFailedAttempt() {
    let attempts = parseInt(sessionStorage.getItem("rec_otp_failed_attempts") || "0", 10) + 1;
    sessionStorage.setItem("rec_otp_failed_attempts", String(attempts));

    if (attempts >= MAX_FAILED_ATTEMPTS) {
        const lockoutUntil = Date.now() + (LOCKOUT_MINUTES * 60 * 1000);
        sessionStorage.setItem("rec_otp_lockout_until", String(lockoutUntil));
        checkLockout();
        showLoginMessage(`Security lockout: ${MAX_FAILED_ATTEMPTS} incorrect attempts. Account locked for ${LOCKOUT_MINUTES} minutes.`, "error");
    } else {
        const remaining = MAX_FAILED_ATTEMPTS - attempts;
        showLoginMessage(`Incorrect verification code. ${remaining} attempt(s) remaining before security lockout.`, "error");
    }
}

function clearLockoutAndAttempts() {
    sessionStorage.removeItem("rec_otp_failed_attempts");
    sessionStorage.removeItem("rec_otp_lockout_until");
    const banner = document.getElementById("authLockoutBanner");
    if (banner) banner.style.display = "none";
}

function startResendCountdown(seconds = RESEND_COOLDOWN_SEC) {
    if (resendTimerInterval) clearInterval(resendTimerInterval);

    const resendBtn = document.getElementById("resendOtpBtn");
    const countdownEl = document.getElementById("otpCountdown");
    const timerRow = document.getElementById("otpTimerText");

    let remaining = seconds;
    if (resendBtn) resendBtn.disabled = true;
    if (countdownEl) countdownEl.textContent = String(remaining);
    if (timerRow) timerRow.style.display = "inline-flex";

    resendTimerInterval = setInterval(() => {
        remaining -= 1;
        if (countdownEl) countdownEl.textContent = String(remaining);

        if (remaining <= 0) {
            clearInterval(resendTimerInterval);
            resendTimerInterval = null;
            if (resendBtn) resendBtn.disabled = false;
            if (timerRow) timerRow.style.display = "none";
        }
    }, 1000);
}


// =====================================================
// PHONE AUTHENTICATION & RECAPTCHA
// =====================================================

function extractClean10DigitPhone(raw) {
    let digits = String(raw || "").replace(/\D/g, "");
    if (digits.length === 12 && digits.startsWith("91")) {
        digits = digits.slice(2);
    } else if (digits.length === 11 && digits.startsWith("0")) {
        digits = digits.slice(1);
    } else if (digits.length > 10) {
        digits = digits.slice(-10);
    }
    return digits;
}

function handleLoginPhoneInput(input) {
    input.value = extractClean10DigitPhone(input.value).slice(0, 10);
}

function getRecaptchaVerifier() {
    if (appVerifier) return appVerifier;

    try {
        appVerifier = new firebase.auth.RecaptchaVerifier("recaptcha-container", {
            size: "compact",
            callback: () => {
                recaptchaVerified = true;
                if (!checkLockout()) {
                    const sendBtn = document.getElementById("sendOtpBtn");
                    if (sendBtn && !loginSubmitting) sendBtn.disabled = false;
                }
            },
            "expired-callback": () => {
                recaptchaVerified = false;
                const sendBtn = document.getElementById("sendOtpBtn");
                if (sendBtn) sendBtn.disabled = true;
                showLoginMessage("reCAPTCHA expired. Please resend verification code.", "warning");
            }
        });
        return appVerifier;
    } catch (err) {
        console.warn("RecaptchaVerifier init error:", err);
        return null;
    }
}

function renderLoginRecaptcha() {
    const sendBtn = document.getElementById("sendOtpBtn");
    if (sendBtn) sendBtn.disabled = true;

    const verifier = getRecaptchaVerifier();
    if (!verifier) {
        showLoginMessage("Security verification could not be initialized. Refresh and try again.", "error");
        return;
    }

    verifier.render().catch((error) => {
        console.warn("reCAPTCHA render error:", error);
        showLoginMessage("Security verification could not be loaded. Refresh and try again.", "error");
    });
}

function resetLoginRecaptcha() {
    if (appVerifier) {
        try { appVerifier.clear(); } catch (error) {}
    }
    appVerifier = null;
    recaptchaVerified = false;
    renderLoginRecaptcha();
}

function handlePhoneSubmit(event) {
    if (event) event.preventDefault();
    sendPhoneOtp();
}

async function sendPhoneOtp() {
    if (loginSubmitting) return;
    if (checkLockout()) return;

    const phoneInput = document.getElementById("loginPhone");
    const sendBtn = document.getElementById("sendOtpBtn");

    const phone = phoneInput
        ? extractClean10DigitPhone(phoneInput.value)
        : "";

    if (!/^[6-9]\d{9}$/.test(phone)) {
        showLoginMessage(
            "Please enter a valid 10-digit Indian mobile number.",
            "error"
        );
        return;
    }

    if (!recaptchaVerified) {
        showLoginMessage("Please complete the security check before requesting an OTP.", "warning");
        return;
    }

    loginSubmitting = true;

    if (sendBtn) {
        sendBtn.disabled = true;
        sendBtn.textContent = "Sending OTP...";
    }

    showLoginMessage("Sending verification code...", "info");

    try {
        if (!window.firebase || !firebase.apps?.length || typeof auth === "undefined" || !auth) {
            throw new Error(
                "Firebase sign-in configuration did not load. Refresh this page and try again."
            );
        }

        currentActivePhone = phone;
        phoneConfirmationResult = null;

        const fullPhoneNumber = `+91${phone}`;
        const verifier = getRecaptchaVerifier();

        if (!verifier) {
            throw new Error(
                "Security verification could not be initialized. Please refresh and try again."
            );
        }

        phoneConfirmationResult = await auth.signInWithPhoneNumber(
            fullPhoneNumber,
            verifier
        );

        resetLoginRecaptcha();
        showOtpVerifySection(phone);

        showLoginMessage(
            `Verification code sent to +91 ${phone}.`,
            "success"
        );

        startResendCountdown(RESEND_COOLDOWN_SEC);

    } catch (error) {
        console.error("Firebase Phone Authentication Error:", error);

        phoneConfirmationResult = null;

        showLoginMessage(
            error.message || "Unable to send OTP. Please try again.",
            "error"
        );

        if (window.firebase?.apps?.length && typeof auth !== "undefined" && auth) {
            resetLoginRecaptcha();
        }

    } finally {
        loginSubmitting = false;

        if (sendBtn) {
            sendBtn.disabled = !recaptchaVerified;
            sendBtn.textContent = "Send OTP";
        }
    }
}

function showOtpVerifySection(phone) {
    const inputSection = document.getElementById("phoneInputSection");
    const verifySection = document.getElementById("otpVerifySection");
    const targetText = document.getElementById("otpTargetText");
    if (inputSection && verifySection) {
        inputSection.style.display = "none";
        verifySection.style.display = "block";
    }
    const sendBtn = document.getElementById("sendOtpBtn");
    if (sendBtn) sendBtn.style.display = "none";
    if (targetText) {
        const maskedPhone = `+91 ${phone.slice(0, 2)}•••• •${phone.slice(-3)}`;
        targetText.textContent = `Verification code sent to ${maskedPhone}`;
    }
    document.querySelector('.otp-digit[data-index="0"]')?.focus();
}

function backToPhoneStep() {
    if (loginSubmitting) return;

    const inputSection = document.getElementById("phoneInputSection");
    const verifySection = document.getElementById("otpVerifySection");

    if (inputSection && verifySection) {
        verifySection.style.display = "none";
        inputSection.style.display = "block";
    }
    const sendBtn = document.getElementById("sendOtpBtn");
    if (sendBtn) sendBtn.style.display = "";
    checkLockout();

    // Clear digit boxes
    document.querySelectorAll(".otp-digit").forEach((input) => {
        input.value = "";
    });

    const phoneInput = document.getElementById("loginPhone");
    if (phoneInput) phoneInput.focus();

    showLoginMessage("", "info");
}

function fillOtpInputs(code) {
    const digits = String(code).split("");
    document.querySelectorAll(".otp-digit").forEach((input, index) => {
        input.value = digits[index] || "";
    });
}

function handleOtpDigitInput(input, event) {
    input.value = input.value.replace(/\D/g, "").slice(0, 1);
    const index = parseInt(input.dataset.index, 10);

    if (input.value && index < 5) {
        const nextInput = document.querySelector(`.otp-digit[data-index="${index + 1}"]`);
        if (nextInput) nextInput.focus();
    }

    // Auto submit if all 6 digits entered
    if (index === 5 && input.value) {
        const allDigits = Array.from(document.querySelectorAll(".otp-digit")).map(i => i.value).join("");
        if (allDigits.length === 6) {
            setTimeout(() => { verifyEnteredOtp(); }, 150);
        }
    }
}

function handleOtpKeyDown(input, event) {
    const index = parseInt(input.dataset.index, 10);
    if (event.key === "Backspace" && !input.value && index > 0) {
        const prevInput = document.querySelector(`.otp-digit[data-index="${index - 1}"]`);
        if (prevInput) {
            prevInput.focus();
            prevInput.value = "";
        }
    }
}

function handleOtpPaste(event) {
    if (!event.clipboardData) return;
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (pasted.length > 0) {
        event.preventDefault();
        fillOtpInputs(pasted);
        if (pasted.length === 6) {
            setTimeout(() => { verifyEnteredOtp(); }, 200);
        }
    }
}

function handleResendOtp() {
    sendPhoneOtp();
}


// =====================================================
// OTP VERIFICATION & STRICT ROLE ENFORCEMENT
// =====================================================

async function verifyEnteredOtp() {
    if (loginSubmitting || !phoneConfirmationResult) return;
    if (checkLockout()) return;

    const digits = Array.from(document.querySelectorAll(".otp-digit"))
        .map((input) => input.value.trim()).join("");
    const verifyBtn = document.getElementById("verifyOtpBtn");

    if (!/^\d{6}$/.test(digits)) {
        showLoginMessage("Please enter the complete 6-digit verification code.", "error");
        return;
    }

    loginSubmitting = true;
    if (verifyBtn) {
        verifyBtn.disabled = true;
        verifyBtn.textContent = "Verifying Code...";
    }
    showLoginMessage("Verifying Firebase OTP...", "info");

    try {
        if (!(await authPersistenceReady)) {
            throw new Error("Could not save your sign-in session. Please refresh and try again.");
        }

        // No simulated branch or fallback: Firebase must confirm the entered code.
        const credential = await phoneConfirmationResult.confirm(digits);
        const authUser = credential && credential.user;
        if (!authUser || !authUser.uid || !authUser.phoneNumber) {
            throw new Error("Firebase did not return a verified phone-authentication session.");
        }

        const cleanPhone = extractClean10DigitPhone(authUser.phoneNumber);
        if (!cleanPhone || cleanPhone !== currentActivePhone) {
            await auth.signOut();
            throw new Error("The verified phone number does not match the number entered.");
        }

        clearLockoutAndAttempts();

        // New accounts use the Phone Auth UID. Legacy profiles can be resolved
        // through the owner-only phone_index document created by older versions.
        let targetDocId = authUser.uid;
        let userDoc = await db.collection("users").doc(authUser.uid).get();

        if (!userDoc.exists) {
            let indexDoc = await db.collection("phone_index").doc(`+91${cleanPhone}`).get();
            if (!indexDoc.exists) {
                try { indexDoc = await db.collection("phone_index").doc(cleanPhone).get(); } catch (_) {}
            }
            if (indexDoc.exists && indexDoc.data().uid) {
                const indexedUid = String(indexDoc.data().uid);
                const legacyDoc = await db.collection("users").doc(indexedUid).get();
                if (legacyDoc.exists && legacyDoc.data().phone === authUser.phoneNumber) {
                    userDoc = legacyDoc;
                    targetDocId = indexedUid;
                }
            }
        }

        if (!userDoc.exists) {
            await auth.signOut();
            showLoginMessage("This mobile number is verified, but no REC MedAssist account is registered. Please create an account first.", "warning");
            setTimeout(() => { window.location.href = "register.html"; }, 1600);
            return;
        }

        const userData = userDoc.data() || {};
        const registeredRole = userData.role;
        const validRoles = ["Student", "Staff", "MedicalOfficer", "Admin"];

        if (!validRoles.includes(registeredRole)) {
            await auth.signOut();
            showLoginMessage("Your account role is not configured. Please contact the REC MedAssist administrator.", "error");
            return;
        }

        if (registeredRole !== loginRole) {
            await auth.signOut();
            showLoginMessage(`This number is registered as ${registeredRole}. Please select the ${registeredRole} login option.`, "warning");
            return;
        }

        if (userData.approvalStatus === "pending") {
            await auth.signOut();
            showLoginMessage("Your registration is awaiting administrator approval.", "warning");
            return;
        }
        if (userData.approvalStatus === "rejected") {
            await auth.signOut();
            showLoginMessage("Your registration was declined. Please contact the administrator.", "error");
            return;
        }
        if (userData.approvalStatus !== "approved") {
            await auth.signOut();
            showLoginMessage("Your account is inactive. Please contact the administrator.", "error");
            return;
        }

        // Only update non-privileged login metadata. Never copy localStorage data
        // into the authoritative user profile or change role/approval here.
        const phoneIndexRef = db.collection("phone_index").doc(authUser.phoneNumber);
        try {
            const phoneIndex = await phoneIndexRef.get();
            if (phoneIndex.exists && phoneIndex.data().uid === targetDocId) {
                await phoneIndexRef.set({
                    sessionUid: authUser.uid,
                    lastLoginAt: firebase.firestore.FieldValue.serverTimestamp()
                }, { merge: true });
            }
        } catch (indexError) {
            console.warn("Phone index login metadata was not updated:", indexError);
        }

        localStorage.setItem("medassist-user-id", targetDocId);
        localStorage.setItem("medassist-session-uid", authUser.uid);
        localStorage.setItem("medassist-user-role", registeredRole);
        localStorage.setItem("medassist-user-phone", cleanPhone);
        localStorage.setItem("medassist-user-name", userData.name || "");
        localStorage.setItem("medassist-approval-status", "approved");
        if (userData.collegeId) localStorage.setItem("medassist-user-college-id", userData.collegeId);
        if (userData.department) localStorage.setItem("medassist-user-department", userData.department);
        if (userData.bloodGroup) localStorage.setItem("medassist-user-blood-group", userData.bloodGroup);
        if (registeredRole === "Admin") {
            showLoginMessage("Phone verification successful. Opening the command center...", "success");
            setTimeout(() => { window.location.href = "admin.html"; }, 500);
        } else if (registeredRole === "Staff") {
            showLoginMessage("Phone verification successful. Opening your staff dashboard...", "success");
            setTimeout(() => { window.location.href = "dashboard.html"; }, 500);
        } else if (registeredRole === "MedicalOfficer") {
            showLoginMessage("Phone verification successful. Opening the Medical Officer portal...", "success");
            setTimeout(() => { window.location.href = "medical-officer.html"; }, 500);
        } else {
            showLoginMessage("Phone verification successful. Opening your dashboard...", "success");
            setTimeout(() => { window.location.href = "dashboard.html"; }, 500);
        }
    } catch (error) {
        console.error("Firebase OTP verification failed:", error);
        recordFailedAttempt();
        shakeOtpGrid();
        const code = error && error.code;
        const friendly = code === "auth/invalid-verification-code"
            ? "The verification code is incorrect. Please try again."
            : code === "auth/code-expired"
                ? "The verification code has expired. Please request a new code."
                : (error.message || "OTP verification failed. Please request a new code.");
        showLoginMessage(friendly, "error");
    } finally {
        loginSubmitting = false;
        if (verifyBtn) {
            verifyBtn.disabled = false;
            verifyBtn.textContent = "Verify & Sign In";
        }
    }
}

function shakeOtpGrid() {
    const grid = document.querySelector(".otp-digits-grid");
    if (!grid) return;
    grid.style.transform = "translateX(-8px)";
    setTimeout(() => { grid.style.transform = "translateX(8px)"; }, 80);
    setTimeout(() => { grid.style.transform = "translateX(-6px)"; }, 160);
    setTimeout(() => { grid.style.transform = "translateX(6px)"; }, 240);
    setTimeout(() => { grid.style.transform = "none"; }, 320);

    // Clear digit boxes and focus first
    document.querySelectorAll(".otp-digit").forEach(i => { i.value = ""; });
    const first = document.querySelector('.otp-digit[data-index="0"]');
    if (first) first.focus();
}





// =====================================================
// UTILITY FUNCTIONS (MESSAGE & THEME)
// =====================================================

function showLoginMessage(message, type) {
    const element = document.getElementById("loginMessage");
    if (!element) return;
    element.textContent = String(message || "");
    element.className = "message " + (type || "info");
    element.style.display = message ? "block" : "none";
}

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

document.addEventListener("DOMContentLoaded", async () => {
    initTheme();
    checkLockout();
    // Clean up stale or previous session data to ensure fresh, unpolluted login
    const staleKeys = [
        "medassist-user-id",
        "medassist-session-uid",
        "medassist-user-role",
        "medassist-user-phone",
        "medassist-user-name",
        "medassist-user-college-id",
        "medassist-user-department",
        "medassist-user-blood-group",
        "medassist-approval-status"
    ];
    staleKeys.forEach((key) => localStorage.removeItem(key));
    sessionStorage.removeItem("rec_auth_active_user");

    // Clear any lingering auth session if not explicitly mid-verification
    if (auth && auth.currentUser) {
        try {
            await auth.signOut();
        } catch (e) {}
    }
    renderLoginRecaptcha();
});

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
        openDownloadModal();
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

// =====================================================
// HELPER UTILITIES: TOAST & HTML ESCAPE
// =====================================================

function escapeHTML(str) {
    if (str === null || str === undefined) return "";
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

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
        <div class="toast-content">
            <div class="toast-title">${escapeHTML(title)}</div>
            <div class="toast-message">${escapeHTML(message)}</div>
        </div>
        <button class="toast-close" onclick="this.parentElement.remove()" aria-label="Close">×</button>
    `;

    container.appendChild(toast);
    setTimeout(() => {
        toast.classList.add("toast-leaving");
        setTimeout(() => toast.remove(), 300);
    }, duration);
}

// =====================================================
// PUBLIC EMERGENCY SPEED DIAL & PROTOCOLS (NO LOGIN REQUIRED)
// =====================================================

function openPublicEmergencyModal() {
    const modal = document.getElementById("publicEmergencyModal");
    if (modal) modal.classList.add("active");
}

function closePublicEmergencyModal() {
    const modal = document.getElementById("publicEmergencyModal");
    if (modal) modal.classList.remove("active");
}

// =====================================================
// PENDING VERIFICATION MODAL
// =====================================================

function openPendingModal(userData = null) {
    const modal = document.getElementById("pendingModal");
    const detailsBox = document.getElementById("pendingDetailsBox");
    if (detailsBox && userData) {
        detailsBox.innerHTML = `
            <div><strong>Student / Member:</strong> ${escapeHTML(userData.name || 'Applicant')}</div>
            <div><strong>College:</strong> ${escapeHTML(userData.collegeName || 'Rajkiya Engineering College')}</div>
            <div><strong>Year of Study:</strong> ${escapeHTML(userData.year || '1st Year (Freshers)')}</div>
            <div><strong>Admission / App No:</strong> ${escapeHTML(userData.admissionNumber || userData.collegeId || 'Submitted')}</div>
            <div><strong>Roll Number:</strong> ${userData.rollNumber === 'PENDING_1ST_YEAR' ? '<span style="color:#d97706;font-weight:600;">Not issued yet (1st Year)</span>' : escapeHTML(userData.rollNumber || 'Under verification')}</div>
            <div><strong>Department:</strong> ${escapeHTML(userData.department || '-')}</div>
            <div><strong>Registered Phone:</strong> ${escapeHTML(userData.phone || '-')}</div>
            <div><strong>Verification Status:</strong> <span style="color:#d97706;font-weight:700;">Awaiting Campus Coordinator Roster Approval</span></div>
        `;
    }
    if (modal) modal.classList.add("active");
}

function closePendingModal() {
    const modal = document.getElementById("pendingModal");
    if (modal) modal.classList.remove("active");
}

// =====================================================
// PENDING APPROVAL MODAL HELPERS
// =====================================================

function openPendingModal(profileData) {
    const modal = document.getElementById("pendingModal");
    const detailsBox = document.getElementById("pendingDetailsBox");

    if (detailsBox && profileData) {
        detailsBox.innerHTML = `
            <div><strong>Name:</strong> ${escapeHTML(profileData.name || "Student")}</div>
            <div><strong>Role:</strong> ${escapeHTML(profileData.role || "Student")}</div>
            <div><strong>College:</strong> ${escapeHTML(profileData.collegeName || "REC")}</div>
            <div><strong>College ID / Roll:</strong> ${escapeHTML(profileData.collegeId || profileData.admissionNumber || "Pending")}</div>
            <div><strong>Phone:</strong> ${escapeHTML(profileData.phone || "")}</div>
            <div style="margin-top: 8px; color: var(--warning-dark); font-weight: 600;">Status: Pending Administrator Approval</div>
        `;
    }

    if (modal) modal.classList.add("active");
}

function closePendingModal() {
    const modal = document.getElementById("pendingModal");
    if (modal) modal.classList.remove("active");
}

// =====================================================
// GOOGLE 1-TAP AUTHENTICATION (PERSONAL GMAIL SUPPORT)
// =====================================================

async function signInWithGoogle() {
    showLoginMessage("REC MedAssist currently supports Firebase Phone OTP sign-in only. Please use your registered mobile number.", "warning");
}
