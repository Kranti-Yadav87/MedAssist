// =====================================================
// REC MedAssist - Authentication
// Email ID & Password Authentication
// Supports Student, Staff, and Admin roles
// =====================================================

let loginRole = "Student";
let loginSubmitting = false;

// Default Admin email reference (if applicable)
const ADMIN_EMAIL = "yadavkranti921@gmail.com";


// =====================================================
// ROLE SELECTION
// =====================================================

function selectLoginRole(button) {
    if (loginSubmitting) return;

    document.querySelectorAll(".role-btn").forEach(btn => {
        btn.classList.remove("active");
    });

    button.classList.add("active");
    loginRole = button.dataset.role || "Student";

    const subtitle = document.getElementById("loginSubtitle");
    if (subtitle) {
        if (loginRole === "Admin") {
            subtitle.textContent = "Sign in with your administrator email and password.";
        } else if (loginRole === "Staff") {
            subtitle.textContent = "Sign in with your staff email ID and password.";
        } else {
            subtitle.textContent = "Sign in with your student email ID and password.";
        }
    }

    const messageEl = document.getElementById("loginMessage");
    if (messageEl) {
        messageEl.textContent = "";
        messageEl.className = "message";
    }
}


// =====================================================
// PASSWORD VISIBILITY TOGGLE
// =====================================================

function togglePasswordVisibility(inputId, btn) {
    const input = document.getElementById(inputId);
    if (!input) return;

    const isPassword = input.type === "password";
    input.type = isPassword ? "text" : "password";

    const svgIcon = btn.querySelector("use");
    if (svgIcon) {
        svgIcon.setAttribute("href", isPassword ? "#icon-eye-off" : "#icon-eye");
    }
}


// =====================================================
// SHOW LOGIN MESSAGE
// =====================================================

function showLoginMessage(message, type) {
    const element = document.getElementById("loginMessage");
    if (!element) return;

    element.textContent = message;
    element.className = "message " + (type || "info");
}


// =====================================================
// FORM SUBMIT HANDLER
// =====================================================

function handleLoginSubmit(event) {
    if (event) event.preventDefault();
    loginWithEmail();
}


// =====================================================
// EMAIL & PASSWORD LOGIN
// =====================================================

async function loginWithEmail() {
    if (loginSubmitting) return;

    const emailInput = document.getElementById("loginEmail");
    const passwordInput = document.getElementById("loginPassword");
    const loginBtn = document.getElementById("loginBtn");

    const email = emailInput ? emailInput.value.trim() : "";
    const password = passwordInput ? passwordInput.value : "";

    // Validation
    if (!email) {
        showLoginMessage("Please enter your email address.", "error");
        if (emailInput) emailInput.focus();
        return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showLoginMessage("Please enter a valid email address.", "error");
        if (emailInput) emailInput.focus();
        return;
    }

    if (!password) {
        showLoginMessage("Please enter your password.", "error");
        if (passwordInput) passwordInput.focus();
        return;
    }

    loginSubmitting = true;
    if (loginBtn) {
        loginBtn.disabled = true;
        loginBtn.textContent = "Signing in...";
    }
    showLoginMessage("Signing in...", "success");

    try {
        // 1. Firebase Authentication
        const result = await auth.signInWithEmailAndPassword(email, password);
        const user = result.user;

        // 2. Fetch User Profile from Firestore
        const userDoc = await db.collection("users").doc(user.uid).get();

        if (!userDoc.exists) {
            // Check if special Admin email signing in
            if (loginRole === "Admin" && email.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
                // Auto-create or repair admin document if approved
                await db.collection("users").doc(user.uid).set({
                    uid: user.uid,
                    email: email,
                    name: "Administrator",
                    role: "Admin",
                    approvalStatus: "approved",
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                }, { merge: true });

                showLoginMessage("Admin login successful. Redirecting...", "success");
                window.location.href = "admin.html";
                return;
            }

            await auth.signOut();
            showLoginMessage("Account profile not found. Please register first.", "error");
            return;
        }

        const userData = userDoc.data();

        // 3. Role Verification
        if (userData.role !== loginRole) {
            await auth.signOut();
            showLoginMessage(
                `Role mismatch: This account is registered as "${userData.role}". Please select the "${userData.role}" tab to log in.`,
                "error"
            );
            return;
        }

        // 4. Admin Login Check
        if (loginRole === "Admin") {
            if (userData.approvalStatus !== "approved") {
                await auth.signOut();
                showLoginMessage("Admin account is not authorized.", "error");
                return;
            }

            showLoginMessage("Admin login successful. Redirecting...", "success");
            setTimeout(() => {
                window.location.href = "admin.html";
            }, 600);
            return;
        }

        // 5. Student / Staff Approval Check
        if (userData.approvalStatus === "pending") {
            await auth.signOut();
            showLoginMessage(
                "Your account is pending admin approval. You will be able to access the dashboard once approved.",
                "error"
            );
            return;
        }

        if (userData.approvalStatus === "rejected") {
            await auth.signOut();
            showLoginMessage(
                "Your registration request was rejected by the administrator.",
                "error"
            );
            return;
        }

        if (userData.approvalStatus !== "approved") {
            await auth.signOut();
            showLoginMessage("Your account is not approved yet.", "error");
            return;
        }

        // 6. Successful Login
        showLoginMessage("Login successful! Redirecting...", "success");
        setTimeout(() => {
            window.location.href = "dashboard.html";
        }, 600);

    } catch (error) {
        console.error("Login error:", error);

        let message = "Unable to sign in. Please try again.";

        if (
            error.code === "auth/invalid-credential" ||
            error.code === "auth/wrong-password" ||
            error.code === "auth/user-not-found"
        ) {
            message = "Incorrect email or password.";
        } else if (error.code === "auth/invalid-email") {
            message = "Please enter a valid email address.";
        } else if (error.code === "auth/user-disabled") {
            message = "This account has been disabled. Contact administrator.";
        } else if (error.code === "auth/too-many-requests") {
            message = "Too many failed attempts. Please wait a few minutes or reset your password.";
        } else if (error.code === "auth/network-request-failed") {
            message = "Network error. Please check your internet connection.";
        } else if (error.message) {
            message = error.message;
        }

        showLoginMessage(message, "error");

    } finally {
        loginSubmitting = false;
        if (loginBtn) {
            loginBtn.disabled = false;
            loginBtn.textContent = "Sign In";
        }
    }
}


// =====================================================
// FORGOT PASSWORD
// =====================================================

async function handleForgotPassword() {
    const emailInput = document.getElementById("loginEmail");
    let currentEmail = emailInput ? emailInput.value.trim() : "";

    const email = window.prompt(
        "Enter your registered Email address to receive a password reset link:",
        currentEmail
    );

    if (!email) return;

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        showLoginMessage("Please enter a valid email address for password reset.", "error");
        return;
    }

    try {
        showLoginMessage("Sending password reset email...", "success");
        await auth.sendPasswordResetEmail(trimmedEmail);
        showLoginMessage(
            `Password reset email sent to ${trimmedEmail}. Please check your inbox or spam folder.`,
            "success"
        );
    } catch (error) {
        console.error("Forgot password error:", error);
        let msg = "Could not send password reset email.";
        if (error.code === "auth/user-not-found") {
            msg = "No account found with this email address.";
        } else if (error.code === "auth/invalid-email") {
            msg = "Invalid email format.";
        } else if (error.message) {
            msg = error.message;
        }
        showLoginMessage(msg, "error");
    }
}
const darkModeBtn = document.getElementById("darkModeBtn");

darkModeBtn.addEventListener("click", function () {
    document.body.classList.toggle("dark-mode");

    if (document.body.classList.contains("dark-mode")) {
        darkModeBtn.innerHTML = "☀️ Light Mode";
    } else {
        darkModeBtn.innerHTML = "🌙 Dark Mode";
    }
});