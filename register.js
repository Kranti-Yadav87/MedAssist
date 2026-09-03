let selectedRegisterRole = "Student";

let registrationConfirmation = null;
let registerRecaptchaVerifier = null;
let registrationSubmitting = false;


// ===============================
// ROLE SELECTION
// ===============================

function selectRegisterRole(button) {

    document
        .querySelectorAll(".role-btn")
        .forEach(btn => {
            btn.classList.remove("active");
        });

    button.classList.add("active");

    selectedRegisterRole =
        button.dataset.role;

    const label =
        document.getElementById("regIdLabel");

    const input =
        document.getElementById("regCollegeId");


    if (selectedRegisterRole === "Staff") {

        label.textContent =
            "Employee ID";

        input.placeholder =
            "Enter Employee ID";

    } else {

        label.textContent =
            "Roll Number";

        input.placeholder =
            "Enter Roll Number";
    }
}


// ===============================
// PHONE FORMAT
// ===============================

function getFormattedPhoneNumber() {

    let phone =
        document
            .getElementById("regPhone")
            .value
            .trim();


    phone =
        phone.replace(
            /[\s\-()]/g,
            ""
        );


    // 10 digit Indian number
    if (
        /^[6-9]\d{9}$/.test(phone)
    ) {

        return "+91" + phone;
    }


    // +91XXXXXXXXXX
    if (
        /^\+91[6-9]\d{9}$/.test(phone)
    ) {

        return phone;
    }


    throw new Error(
        "Please enter a valid 10-digit Indian mobile number."
    );
}


// ===============================
// MESSAGE
// ===============================

function showRegisterMessage(
    message,
    type
) {

    const element =
        document.getElementById(
            "registerMessage"
        );

    if (!element) {
        return;
    }

    element.textContent =
        message;

    element.className =
        "message " + type;
}


// ===============================
// SEND OTP
// ===============================

async function sendRegistrationOTP() {

    try {

        const name =
            document
                .getElementById("regName")
                .value
                .trim();

        const collegeId =
            document
                .getElementById("regCollegeId")
                .value
                .trim();

        const department =
            document
                .getElementById("regDepartment")
                .value
                .trim();


        if (!name) {

            showRegisterMessage(
                "Please enter your name.",
                "error"
            );

            return;
        }


        if (!collegeId) {

            showRegisterMessage(
                "Please enter your College ID / Roll Number.",
                "error"
            );

            return;
        }


        if (!department) {

            showRegisterMessage(
                "Please select your department.",
                "error"
            );

            return;
        }


        const phone =
            getFormattedPhoneNumber();


        // Create reCAPTCHA only once
        if (!registerRecaptchaVerifier) {

            registerRecaptchaVerifier =
                new firebase.auth.RecaptchaVerifier(
                    "registerRecaptcha",
                    {
                        size: "normal"
                    }
                );

            await registerRecaptchaVerifier.render();
        }


        showRegisterMessage(
            "Sending OTP...",
            "success"
        );


        registrationConfirmation =
            await auth.signInWithPhoneNumber(
                phone,
                registerRecaptchaVerifier
            );


        document
            .getElementById(
                "registerOtpBox"
            )
            .classList.remove("hidden");


        showRegisterMessage(
            "OTP sent successfully to " + phone,
            "success"
        );


    } catch (error) {

        console.error(
            "Registration OTP error:",
            error
        );


        let message =
            "Unable to send OTP.";


        if (
            error.code ===
            "auth/invalid-phone-number"
        ) {

            message =
                "Invalid mobile number.";

        } else if (
            error.code ===
            "auth/too-many-requests"
        ) {

            message =
                "Too many attempts. Please wait and try again later.";

        } else if (
            error.code ===
            "auth/quota-exceeded"
        ) {

            message =
                "OTP limit reached. Please try again later.";

        } else if (
            error.code ===
            "auth/network-request-failed"
        ) {

            message =
                "Network error. Check your internet connection.";

        } else if (error.message) {

            message =
                error.message;
        }


        showRegisterMessage(
            message,
            "error"
        );
    }
}


// ===============================
// COMPLETE REGISTRATION
// ===============================

async function completeRegistration() {

    if (registrationSubmitting) {
        return;
    }

    if (!registrationConfirmation) {

        showRegisterMessage(
            "Please request OTP first.",
            "error"
        );

        return;
    }


    const otp =
        document
            .getElementById("registerOTP")
            .value
            .trim();


    if (!/^\d{6}$/.test(otp)) {

        showRegisterMessage(
            "Please enter the 6-digit OTP.",
            "error"
        );

        return;
    }


    try {

        showRegisterMessage(
            "Verifying OTP...",
            "success"
        );


        const result =
            await registrationConfirmation.confirm(
                otp
            );


        const user =
            result.user;


        const name =
            document
                .getElementById("regName")
                .value
                .trim();

        const collegeId =
            document
                .getElementById("regCollegeId")
                .value
                .trim();

        const department =
            document
                .getElementById("regDepartment")
                .value
                .trim();


        registrationSubmitting = true;

        // Profile creation is performed on the server so IDs stay unique and
        // visitors cannot assign themselves a privileged role.
        const registerProfile = functions.httpsCallable("registerProfile");
        await registerProfile({
            name,
            collegeId,
            department,
            role: selectedRegisterRole
        });


        showRegisterMessage(
            "Registration successful. Waiting for admin approval.",
            "success"
        );


        // Pending users should not remain logged in
        await auth.signOut();


        setTimeout(
            () => {
                window.location.href =
                    "index.html";
            },
            1500
        );


    } catch (error) {

        console.error(
            "Registration error:",
            error
        );


        let message =
            "Unable to complete registration.";


        if (error.code === "functions/already-exists") {

            message = "This College ID / Roll Number is already registered.";

        } else if (error.code === "functions/failed-precondition") {

            message = "This mobile number already has a registered account.";

        } else if (
            error.code ===
            "auth/invalid-verification-code"
        ) {

            message =
                "Invalid OTP. Please check the code.";

        } else if (
            error.code ===
            "auth/code-expired"
        ) {

            message =
                "OTP expired. Please request a new OTP.";

        } else if (
            error.code ===
            "auth/network-request-failed"
        ) {

            message =
                "Network error. Please check your internet.";

        } else if (error.message) {

            message =
                error.message;
        }


        showRegisterMessage(
            message,
            "error"
        );
    } finally {

        registrationSubmitting = false;
    }
}
