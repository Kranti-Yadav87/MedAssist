
// ============================================================
// REC MedAssist - Student Registration
// Firebase Phone Authentication Only
// Public registration: Student ONLY
// Staff / Medical Officer / Admin: Admin-provisioned accounts
// ============================================================

let registrationSubmitting = false;
let registrationConfirmationResult = null;
let registrationRecaptchaVerifier = null;
let pendingRegistrationData = null;


// ============================================================
// LOCAL FIREBASE TEST NUMBER CONFIGURATION
// ============================================================

(function configureLocalFirebaseTestNumbers() {
    try {
        const params = new URLSearchParams(window.location.search);
        const isLocalHost = ["localhost", "127.0.0.1"].includes(window.location.hostname);

        if (
            isLocalHost &&
            params.get("firebaseTestMode") === "1" &&
            typeof auth !== "undefined" &&
            auth
        ) {
            auth.settings.appVerificationDisabledForTesting = true;

            console.info(
                "Firebase Auth test-number mode enabled for local development only."
            );
        }
    } catch (error) {
        console.warn("Firebase test-mode setup skipped:", error);
    }
})();


function getLocalFirebaseTestSuffix() {
    const isLocalHost = ["localhost", "127.0.0.1"].includes(location.hostname);

    const isTestMode =
        new URLSearchParams(location.search).get("firebaseTestMode") === "1";

    return isLocalHost && isTestMode ? "?firebaseTestMode=1" : "";
}

// ============================================================
// YEAR-WISE STUDENT IDENTIFICATION
// ============================================================

function setResidenceType(type) {
    const isHostel = type === "hostel";
    const hiddenInput = document.getElementById("regResidenceType");
    const btnHostel = document.getElementById("btnHosteller");
    const btnDay = document.getElementById("btnDayScholar");
    const label = document.getElementById("regResidenceLabel");
    const input = document.getElementById("regResidenceDetails");
    const icon = document.getElementById("regResidenceIcon");

    if (hiddenInput) hiddenInput.value = isHostel ? "hostel" : "day_scholar";

    if (btnHostel && btnDay) {
        if (isHostel) {
            btnHostel.classList.add("active");
            btnHostel.setAttribute("aria-checked", "true");
            btnDay.classList.remove("active");
            btnDay.setAttribute("aria-checked", "false");
        } else {
            btnDay.classList.add("active");
            btnDay.setAttribute("aria-checked", "true");
            btnHostel.classList.remove("active");
            btnHostel.setAttribute("aria-checked", "false");
        }
    } catch (error) {
        console.warn("Firebase test-mode setup skipped:", error);
    }

    if (label && input) {
        if (isHostel) {
            label.textContent = "Hostel Name & Room Number *";
            input.placeholder = "e.g. Hostel H-2 (Aryabhatta), Room 214";
        } else {
            label.textContent = "Locality / Local Address *";
            input.placeholder = "e.g. Civil Lines, Near Campus Gate 2, Bijnor";
        }
    }
    selectedRegisterRole = "Student";
    document.querySelectorAll(".role-btn").forEach((btn) => btn.classList.toggle("active", btn === button));
}

    if (icon) {
        icon.innerHTML = `<use href="#icon-${isHostel ? 'home' : 'walk'}"></use>`;
    }
}

function handleRegisterYearChange(year) {

    const isFirstYear = year === "1st Year (Freshers)";

    const label = document.getElementById("regStudentIdLabel");
    const input = document.getElementById("regStudentIdNumber");
    const hint = document.getElementById("regStudentIdHint");

    if (!label || !input || !hint) return;

    if (isFirstYear) {

        label.textContent = "Admission / Application Number *";

        input.placeholder = "Enter Admission / Application Number";

        hint.textContent =
            "Enter your JEE Main / CUET / UPCET / AKTU Allotment Number.";

    } else {

        label.textContent = "University Roll Number *";

        input.placeholder = "Enter University Roll Number";

        hint.textContent =
            "Enter your university-issued roll number.";
    }

    input.value = "";
    input.required = true;
}


// ============================================================
// PHONE INPUT AND VALIDATION HELPERS
// ============================================================

function handlePhoneInput(input) {

    if (!input) return;

    let value = input.value.replace(/\D/g, "");

    if (value.length > 10 && value.startsWith("91")) {
        value = value.slice(2);
    }

    if (value.startsWith("0") && value.length === 11) {
        value = value.slice(1);
    }

    input.value = value.slice(0, 10);
}


function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}


function isValidIndianMobile(phone) {
    return /^[6-9]\d{9}$/.test(phone);
}


// ============================================================
// REGISTRATION MESSAGES
// ============================================================

function showRegisterMessage(message, type = "error") {

    const box = document.getElementById("registerMessage");

    if (!box) return;

    box.textContent = String(message || "");
    box.className = `message ${type}`;
    box.style.display = message ? "block" : "none";
}


function clearRegisterMessage() {

    const box = document.getElementById("registerMessage");

    if (box) {
        box.textContent = "";
        box.className = "message";
        box.style.display = "none";
    }
}


// ============================================================
// FIREBASE RECAPTCHA VERIFIER
// ============================================================

function getRegistrationRecaptchaVerifier() {

    if (registrationRecaptchaVerifier) {
        return registrationRecaptchaVerifier;
    }

    registrationRecaptchaVerifier = new firebase.auth.RecaptchaVerifier(
        "regRecaptchaContainer",
        {
            size: "invisible",

            callback: () => {
                console.info("Registration reCAPTCHA verified.");
            },

            "expired-callback": () => {
                showRegisterMessage(
                    "Security verification expired. Please try again.",
                    "warning"
                );
            }
        }
    );

    return registrationRecaptchaVerifier;
}


// ============================================================
// CUSTOM COLLEGE HANDLING
// ============================================================

function handleCustomCollegeChange() {

    const collegeSelect =
        document.getElementById("regCollegeName");

    const customCollegeWrap =
        document.getElementById("customCollegeWrap");

    const customCollegeInput =
        document.getElementById("regCustomCollegeName");

    if (!collegeSelect || !customCollegeWrap || !customCollegeInput) {
        return;
    }

    const isOther = collegeSelect.value === "__other__";

    customCollegeWrap.style.display =
        isOther ? "block" : "none";

    customCollegeInput.required = isOther;

    if (!isOther) {
        customCollegeInput.value = "";
    }
}


// ============================================================
// READ REGISTRATION FORM
// ============================================================

function readRegistrationForm() {

    const name =
        document.getElementById("regName")?.value.trim() || "";

    const selectedCollege =
        document.getElementById("regCollegeName")?.value || "";

    const customCollege =
        document.getElementById("regCustomCollegeName")?.value.trim() || "";

    const collegeName =
        selectedCollege === "__other__"
            ? customCollege
            : selectedCollege;

    const year =
        document.getElementById("regYear")?.value || "1st Year (Freshers)";

    const isFirstYear =
        year === "1st Year (Freshers)";

    const studentIdNumber =
        document.getElementById("regStudentIdNumber")?.value.trim() || "";

    const admissionNumber =
        isFirstYear ? studentIdNumber : "";

    const universityRollNumber =
        isFirstYear ? "" : studentIdNumber;

    const department =
        document.getElementById("regDepartment")?.value || "";

    const email =
        document.getElementById("regEmail")?.value.trim().toLowerCase() || "";

    const phone =
        document.getElementById("regPhone")?.value.replace(/\D/g, "") || "";

    const bloodGroup =
        document.getElementById("regBloodGroup")?.value || "";

    const emergencyKin =
        document.getElementById("regEmergencyKin")?.value.replace(/\D/g, "") || "";

    const residenceType =
        document.getElementById("regResidenceType")?.value || "hostel";

    const residenceDetails =
        document.getElementById("regResidenceDetails")?.value.trim() || "";

    return {
        name,
        collegeName,
        year,
        isFirstYear,
        studentIdNumber,
        admissionNumber,
        universityRollNumber,
        department,
        email,
        phone,
        bloodGroup,
        emergencyKin,
        residenceType,
        residenceDetails
    };
}


// ============================================================
// VALIDATE STUDENT REGISTRATION
// ============================================================

function validateRegistration(data) {

    if (data.name.length < 2) {
        return "Please enter your full name (at least 2 characters).";
    }

    if (!data.collegeName || data.collegeName.trim().length < 3) {
        return "Please select or enter your college name.";
    }

    if (!data.studentIdNumber) {
        return data.isFirstYear
            ? "Please enter your Admission / Application Number."
            : "Please enter your University Roll Number.";
    }

    if (!data.department) {
        return "Please select your department.";
    }

    if (!data.residenceDetails || data.residenceDetails.length < 2) {
        return data.residenceType === "hostel"
            ? "Please enter your Hostel Name and Room Number."
            : "Please enter your Locality or Local Address.";
    }

    if (!isValidEmail(data.email)) {
        return "Please enter a valid email address.";
    }

    if (!isValidIndianMobile(data.phone)) {
        return "Please enter a valid 10-digit Indian mobile number.";
    }

    if (
        data.emergencyKin &&
        !isValidIndianMobile(data.emergencyKin)
    ) {
        return "Please enter a valid 10-digit emergency contact number.";
    }

    return "";
}


// ============================================================
// LOCK / UNLOCK REGISTRATION FORM
// ============================================================

function setRegistrationFormLocked(locked) {

    const form = document.getElementById("registerForm");

    if (!form) return;

    form.querySelectorAll("input, select").forEach((el) => {

        if (el.id !== "regOtpCode") {
            el.disabled = Boolean(locked);
        }
    });

    const submit = document.getElementById("regSubmitBtn");

    if (submit) {
        submit.disabled = Boolean(locked);
    }
}


// ============================================================
// SEND FIREBASE PHONE VERIFICATION CODE
// ============================================================

async function handleRegisterSubmit(event) {

    event.preventDefault();

    if (registrationSubmitting) return;

    clearRegisterMessage();


    const data = readRegistrationForm();

    const validation = validateRegistration(data);

    if (validation) {
        showRegisterMessage(validation, "error");
        return;
    }

    registrationSubmitting = true;

    const submit = document.getElementById("regSubmitBtn");

    if (submit) {
        submit.disabled = true;
        submit.textContent = "Sending Verification Code...";
    }

    try {

        pendingRegistrationData = data;

        const verifier = getRegistrationRecaptchaVerifier();

        registrationConfirmationResult =
            await auth.signInWithPhoneNumber(
                `+91${data.phone}`,
                verifier
            );

        const otpSection =
            document.getElementById("regOtpSection");

        if (otpSection) {
            otpSection.style.display = "block";
        }

        setRegistrationFormLocked(true);

        const otp = document.getElementById("regOtpCode");

        if (otp) {
            otp.focus();
        }

        if (submit) {
            submit.textContent = "Verification Code Sent";
        }

        showRegisterMessage(
            "Firebase verification code requested. For a Firebase test number, enter the fixed code configured in Firebase Console; no SMS will be sent.",
            "success"
        );

    } catch (error) {

        console.error("Registration OTP send error:", error);

        registrationConfirmationResult = null;

        if (registrationRecaptchaVerifier) {

            try {
                registrationRecaptchaVerifier.clear();
            } catch (_) {}

            registrationRecaptchaVerifier = null;
        }

        showRegisterMessage(
            getFirebaseAuthErrorMessage(error),
            "error"
        );

        if (submit) {
            submit.disabled = false;
            submit.textContent = "Send Verification Code";
        }

    } finally {

        registrationSubmitting = false;
    }
}


// ============================================================
// FIREBASE AUTH ERROR MESSAGES
// ============================================================

function getFirebaseAuthErrorMessage(error) {

    const code = error?.code || "";

    if (code === "auth/invalid-phone-number") {
        return "This mobile number is invalid. Please check the 10 digits.";
    }

    if (code === "auth/too-many-requests") {
        return "Too many attempts. Please wait before trying again.";
    }

    if (code === "auth/operation-not-allowed") {
        return "Phone Authentication is not enabled in Firebase Console.";
    }

    if (code === "auth/unauthorized-domain") {
        return "This domain is not authorized in Firebase Authentication settings.";
    }

    if (code === "auth/captcha-check-failed") {
        return "Security verification failed. Refresh the page and try again.";
    }

    return error?.message ||
        "Could not start phone verification. Please try again.";
}


// ============================================================
// VERIFY OTP AND CREATE STUDENT ACCOUNT
// ============================================================

async function verifyRegistrationOtp() {

    if (
        registrationSubmitting ||
        !registrationConfirmationResult ||
        !pendingRegistrationData
    ) {
        return;
    }

    const code =
        document.getElementById("regOtpCode")?.value.trim() || "";

    if (!/^\d{6}$/.test(code)) {

        showRegisterMessage(
            "Enter the 6-digit verification code.",
            "error"
        );

        return;
    }

    registrationSubmitting = true;

    const verifyBtn =
        document.getElementById("regVerifyOtpBtn");

    if (verifyBtn) {
        verifyBtn.disabled = true;
        verifyBtn.textContent = "Verifying...";
    }

    try {

        const result =
            await registrationConfirmationResult.confirm(code);

        const user = result?.user;

        if (
            !user ||
            !user.uid ||
            user.phoneNumber !== `+91${pendingRegistrationData.phone}`
        ) {
            throw new Error(
                "Firebase verified a different phone number. Please restart registration."
            );
        }

        const data = pendingRegistrationData;

        // ----------------------------------------------------
        // CHECK EXISTING PHONE INDEX
        // ----------------------------------------------------

        const phoneIndexRef =
            db.collection("phone_index").doc(user.phoneNumber);

        const existingIndex = await phoneIndexRef.get();

        if (
            existingIndex.exists &&
            existingIndex.data().uid !== user.uid
        ) {

            await auth.signOut();

            showRegisterMessage(
                "This mobile number is already registered. Please use the Login page.",
                "warning"
            );

            setTimeout(() => {
                window.location.href =
                    `index.html${getLocalFirebaseTestSuffix()}`;
            }, 1800);

            return;
        }

        // Check older 10-digit phone-index document IDs.
        try {

            const legacyIndex =
                await db.collection("phone_index").doc(data.phone).get();

            if (
                legacyIndex.exists &&
                legacyIndex.data().uid !== user.uid
            ) {

                await auth.signOut();

                showRegisterMessage(
                    "This mobile number already has an account. Please use the Login page.",
                    "warning"
                );

                setTimeout(() => {
                    window.location.href =
                        `index.html${getLocalFirebaseTestSuffix()}`;
                }, 1800);

                return;
            }

        } catch (_) {
            // Missing legacy index is expected.
            // New records use E.164 phone-number document IDs.
        }


        // ----------------------------------------------------
        // CHECK EXISTING USER PROFILE
        // ----------------------------------------------------

        const userRef =
            db.collection("users").doc(user.uid);

        const existingProfile = await userRef.get();

        if (existingProfile.exists) {

            await auth.signOut();

            showRegisterMessage(
                "An account already exists for this verified number. Please log in instead.",
                "warning"
            );

            setTimeout(() => {
                window.location.href =
                    `index.html${getLocalFirebaseTestSuffix()}`;
            }, 1800);

            return;
        }


        // ----------------------------------------------------
        // YEAR-WISE COLLEGE IDENTIFICATION
        // ----------------------------------------------------

        const finalCollegeId = data.isFirstYear
            ? `ADM-${data.admissionNumber}`
            : data.universityRollNumber;


        // ----------------------------------------------------
        // STUDENT PROFILE
        // ----------------------------------------------------

        const profile = {

            uid: user.uid,

            name: data.name,

            email: data.email,

            phone: user.phoneNumber,

            collegeName: data.collegeName,

            year: data.year,

            isFresher: data.isFirstYear,

            admissionNumber: data.admissionNumber,

            universityRollNumber: data.universityRollNumber,

            collegeId: finalCollegeId,

            rollNumber: data.isFirstYear
                ? "PENDING_1ST_YEAR"
                : data.universityRollNumber,

            department: data.department,

            residenceType: data.residenceType,

            residenceDetails: data.residenceDetails,

            hostel: data.residenceType === "hostel" ? data.residenceDetails : "",

            bloodGroup: data.bloodGroup,

            emergencyContactPhone: data.emergencyKin
                ? `+91${data.emergencyKin}`
                : "",

            allergies: "",

            conditions: "",

            role: "Student",

            approvalStatus: "pending",

            authProvider: "phone",

            createdAt:
                firebase.firestore.FieldValue.serverTimestamp()
        };


        // ----------------------------------------------------
        // ATOMIC USER + PHONE INDEX CREATION
        // ----------------------------------------------------

        const batch = db.batch();

        batch.set(userRef, profile);

        batch.set(phoneIndexRef, {

            uid: user.uid,

            phone: user.phoneNumber,

            role: "Student",

            name: data.name,

            email: data.email,

            admissionNumber: data.admissionNumber,

            universityRollNumber: data.universityRollNumber,

            collegeName: data.collegeName,

            residenceType: data.residenceType,

            residenceDetails: data.residenceDetails,

            approvalStatus: "pending",

            createdAt:
                firebase.firestore.FieldValue.serverTimestamp()
        });

        await batch.commit();


        // ----------------------------------------------------
        // MEDICAL PROFILE INITIALIZATION
        // ----------------------------------------------------

        try {

            await db.collection("medical_profiles")
                .doc(user.uid)
                .set({

                    userId: user.uid,

                    name: data.name,

                    collegeId: finalCollegeId,

                    admissionNumber: data.admissionNumber,

                    universityRollNumber: data.universityRollNumber,

                    residenceType: data.residenceType,

                    residenceDetails: data.residenceDetails,

                    bloodGroup: data.bloodGroup,

                    emergencyContactName: "",

                    emergencyContactPhone: data.emergencyKin
                        ? `+91${data.emergencyKin}`
                        : "",

                    allergies: "",

                    conditions: "",

                    reports: [],

                    updatedAt:
                        firebase.firestore.FieldValue.serverTimestamp()
                });

        } catch (medicalError) {

            console.error(
                "Medical profile initialization failed:",
                medicalError
            );

            showRegisterMessage(
                "Your account was submitted, but the Health Passport could not be initialized. Please contact the administrator.",
                "warning"
            );
        }


        // ----------------------------------------------------
        // CLEAR OLD LOCAL SESSION DATA
        // ----------------------------------------------------

        localStorage.removeItem("medassist-user-id");

        localStorage.removeItem("medassist-session-uid");

        [
            "medassist-user-role",
            "medassist-user-phone",
            "medassist-user-name",
            "medassist-approval-status",
            "medassist-is-demo",
            "medassist-demo-role"
        ].forEach((key) => {
            localStorage.removeItem(key);
        });


        showRegisterMessage(
            "Phone verified. Your Student registration has been submitted and is awaiting administrator approval.",
            "success"
        );


        // ----------------------------------------------------
        // SIGN OUT AND RETURN TO LOGIN
        // ----------------------------------------------------

        setTimeout(async () => {

            try {
                await auth.signOut();
            } catch (_) {}

            window.location.href =
                `index.html${getLocalFirebaseTestSuffix()}`;

        }, 1800);


    } catch (error) {

        console.error("Registration verification error:", error);

        const expectedPhone = pendingRegistrationData
            ? `+91${pendingRegistrationData.phone}`
            : "";

        if (
            auth.currentUser &&
            expectedPhone &&
            auth.currentUser.phoneNumber === expectedPhone
        ) {

            try {
                await auth.signOut();
            } catch (_) {}

            registrationConfirmationResult = null;
            pendingRegistrationData = null;

            setRegistrationFormLocked(false);

            document.getElementById("regOtpSection")
                ?.style.setProperty("display", "none");

            const otpInput =
                document.getElementById("regOtpCode");

            if (otpInput) {
                otpInput.value = "";
            }

            const submit =
                document.getElementById("regSubmitBtn");

            if (submit) {
                submit.disabled = false;
                submit.textContent = "Send Verification Code";
            }

            showRegisterMessage(
                "Phone verification succeeded, but the profile could not be saved. Please request a fresh code and try again. Check that the latest Firestore rules are deployed.",
                "error"
            );

        } else {

            showRegisterMessage(
                getFirebaseAuthErrorMessage(error),
                "error"
            );
        }

    } finally {

        registrationSubmitting = false;

        if (verifyBtn) {
            verifyBtn.disabled = false;
            verifyBtn.textContent = "Verify OTP & Create Account";
        }
    }
}


// ============================================================
// CHANGE REGISTRATION PHONE NUMBER
// ============================================================

function changeRegistrationPhone() {

    if (registrationSubmitting) return;

    registrationConfirmationResult = null;
    pendingRegistrationData = null;

    document.getElementById("regOtpSection")
        ?.style.setProperty("display", "none");

    const otpInput =
        document.getElementById("regOtpCode");

    if (otpInput) {
        otpInput.value = "";
    }

    setRegistrationFormLocked(false);

    const submit =
        document.getElementById("regSubmitBtn");

    if (submit) {
        submit.disabled = false;
        submit.textContent = "Send Verification Code";
    }

    if (registrationRecaptchaVerifier) {

        try {
            registrationRecaptchaVerifier.clear();
        } catch (_) {}

        registrationRecaptchaVerifier = null;
    }

    showRegisterMessage(
        "You can now edit your mobile number and request a new verification code.",
        "info"
    );
}


// ============================================================
// THEME
// ============================================================

function initTheme() {

    const saved = localStorage.getItem("medassist-theme");
    if (saved === "dark" || saved === "light") document.documentElement.setAttribute("data-theme", saved);
}


function toggleTheme() {

    const next =
        document.documentElement.getAttribute("data-theme") === "dark"
            ? "light"
            : "dark";

    document.documentElement.setAttribute("data-theme", next);

    localStorage.setItem("medassist-theme", next);
}


// ============================================================
// PAGE INITIALIZATION
// ============================================================

document.addEventListener("DOMContentLoaded", () => {


    // Initialize registration form.
    document.getElementById("registerForm")
        ?.setAttribute("autocomplete", "on");

    // Populate college directory.
    if (typeof populateCollegeDropdown === "function") {
        populateCollegeDropdown("regCollegeName");
    }

    // Initialize theme.
    initTheme();

    // Initialize year-wise student ID field.
    const year = document.getElementById("regYear");

    if (year) {
        handleRegisterYearChange(year.value);
    }
});
