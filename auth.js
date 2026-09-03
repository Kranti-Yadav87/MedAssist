let loginRole = "Student";
let loginConfirmation = null;
let loginRecaptchaVerifier = null;


// ===============================
// ROLE SELECTION
// ===============================

function selectLoginRole(button) {

    document
        .querySelectorAll(".role-btn")
        .forEach(btn => {
            btn.classList.remove("active");
        });

    button.classList.add("active");

    loginRole =
        button.dataset.role;


    const label =
        document.getElementById(
            "loginIdLabel"
        );

    const input =
        document.getElementById(
            "loginId"
        );


    if (loginRole === "Staff") {

        label.textContent =
            "Employee ID";

        input.placeholder =
            "Enter Employee ID";

    } else if (
        loginRole === "Admin"
    ) {

        label.textContent =
            "Admin ID";

        input.placeholder =
            "Enter Admin ID";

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

function getLoginPhoneNumber() {

    let phone =
        document
            .getElementById("loginPhone")
            .value
            .trim();


    phone =
        phone.replace(
            /[\s\-()]/g,
            ""
        );


    if (
        /^[6-9]\d{9}$/.test(phone)
    ) {

        return "+91" + phone;
    }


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

function showLoginMessage(
    message,
    type
) {

    const element =
        document.getElementById(
            "loginMessage"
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
// SEND LOGIN OTP
// ===============================

async function sendLoginOTP() {

    try {

        const collegeId =
            document
                .getElementById("loginId")
                .value
                .trim();


        if (!collegeId) {

            showLoginMessage(
                "Please enter your ID.",
                "error"
            );

            return;
        }


        const phone =
            getLoginPhoneNumber();


        // Create reCAPTCHA
        if (!loginRecaptchaVerifier) {

            loginRecaptchaVerifier =
                new firebase.auth.RecaptchaVerifier(
                    "loginRecaptcha",
                    {
                        size: "normal"
                    }
                );

            await loginRecaptchaVerifier.render();
        }


        showLoginMessage(
            "Sending OTP...",
            "success"
        );


        loginConfirmation =
            await auth.signInWithPhoneNumber(
                phone,
                loginRecaptchaVerifier
            );


        document
            .getElementById(
                "loginOtpBox"
            )
            .classList.remove("hidden");


        showLoginMessage(
            "OTP sent successfully.",
            "success"
        );


    } catch (error) {

        console.error(
            "Login OTP error:",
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
                "Too many attempts. Please wait and try again.";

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
                "Network error. Please check your internet.";

        } else if (error.message) {

            message =
                error.message;
        }


        showLoginMessage(
            message,
            "error"
        );
    }
}


// ===============================
// VERIFY LOGIN OTP
// ===============================

async function verifyLoginOTP() {

    if (!loginConfirmation) {

        showLoginMessage(
            "Please request OTP first.",
            "error"
        );

        return;
    }


    const otp =
        document
            .getElementById("loginOTP")
            .value
            .trim();


    if (!/^\d{6}$/.test(otp)) {

        showLoginMessage(
            "Please enter the 6-digit OTP.",
            "error"
        );

        return;
    }


    try {

        showLoginMessage(
            "Verifying OTP...",
            "success"
        );


        const result =
            await loginConfirmation.confirm(
                otp
            );


        const user =
            result.user;


        const userDoc =
            await db
                .collection("users")
                .doc(user.uid)
                .get();


        if (!userDoc.exists) {

            await auth.signOut();

            showLoginMessage(
                "Account not registered. Please create an account first.",
                "error"
            );

            return;
        }


        const userData =
            userDoc.data();


        // Check role
        if (
            userData.role !==
            loginRole
        ) {

            await auth.signOut();

            showLoginMessage(
                "Selected role does not match your account.",
                "error"
            );

            return;
        }


        // Admin ID check
        if (
            loginRole === "Admin"
        ) {

            if (
                userData.approvalStatus !==
                "approved"
            ) {

                await auth.signOut();

                showLoginMessage(
                    "Admin account is not authorized.",
                    "error"
                );

                return;
            }


            window.location.href =
                "admin.html";

            return;
        }


        // Student / Staff ID check
        const enteredId =
            document
                .getElementById("loginId")
                .value
                .trim();


        if (
            userData.collegeId !==
            enteredId
        ) {

            await auth.signOut();

            showLoginMessage(
                "ID does not match your registered account.",
                "error"
            );

            return;
        }


        // Approval check
        if (
            userData.approvalStatus ===
            "pending"
        ) {

            await auth.signOut();

            showLoginMessage(
                "Your account is waiting for admin approval.",
                "error"
            );

            return;
        }


        if (
            userData.approvalStatus ===
            "rejected"
        ) {

            await auth.signOut();

            showLoginMessage(
                "Your account has been rejected by the administrator.",
                "error"
            );

            return;
        }


        if (
            userData.approvalStatus !==
            "approved"
        ) {

            await auth.signOut();

            showLoginMessage(
                "Your account is not approved.",
                "error"
            );

            return;
        }


        // Successful login
        window.location.href =
            "dashboard.html";


    } catch (error) {

        console.error(
            "OTP verification error:",
            error
        );


        let message =
            "Invalid OTP.";


        if (
            error.code ===
            "auth/invalid-verification-code"
        ) {

            message =
                "Invalid OTP. Please try again.";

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


        showLoginMessage(
            message,
            "error"
        );
    }
}