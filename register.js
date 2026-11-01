// ================================
// REC MedAssist - Registration
// ================================

let selectedRegisterRole = "Student";
let registrationSubmitting = false;

// --------------------------------
// Role Selection
// --------------------------------
function selectRegisterRole(button) {
    const role = button?.dataset?.role;

    if (!["Student", "Staff", "MedicalOfficer"].includes(role)) {
        return;
    }

    selectedRegisterRole = role;

    document.querySelectorAll(".role-btn").forEach((btn) => {
        btn.classList.remove("active");
    });

    if (button) {
        button.classList.add("active");
    }

    const idLabel = document.getElementById("regIdLabel");
    const idInput = document.getElementById("regCollegeId");

    if (idLabel) {
        if (role === "Student") {
            idLabel.textContent = "University Roll Number";
            if (idInput) idInput.placeholder = "Enter Roll Number";
            document.getElementById("regYearWrap")?.style.setProperty("display", "block");
            document.getElementById("regAdmissionWrap")?.style.setProperty("display", "block");
            document.getElementById("regNoRollToggleWrap")?.style.setProperty("display", "inline-flex");
        } else if (role === "MedicalOfficer") {
            idLabel.textContent = "Medical License / Reg. No.";
            if (idInput) {
                idInput.disabled = false;
                idInput.placeholder = "Enter Medical License / Reg. No.";
            }
            document.getElementById("regYearWrap")?.style.setProperty("display", "none");
            document.getElementById("regAdmissionWrap")?.style.setProperty("display", "none");
            document.getElementById("regNoRollToggleWrap")?.style.setProperty("display", "none");
        } else {
            idLabel.textContent = "Employee ID";
            if (idInput) {
                idInput.disabled = false;
                idInput.placeholder = "Enter Employee ID";
            }
            document.getElementById("regYearWrap")?.style.setProperty("display", "none");
            document.getElementById("regAdmissionWrap")?.style.setProperty("display", "none");
            document.getElementById("regNoRollToggleWrap")?.style.setProperty("display", "none");
        }
    }
}

function handleRegisterYearChange(year) {
    const noRollCheckbox = document.getElementById("regNoRollCheckbox");
    if (year === "1st Year (Freshers)") {
        if (noRollCheckbox) {
            noRollCheckbox.checked = true;
            handleRegisterNoRollToggle(true);
        }
    }
}

function handleRegisterNoRollToggle(isChecked) {
    const idInput = document.getElementById("regCollegeId");
    if (idInput) {
        if (isChecked) {
            idInput.disabled = true;
            idInput.value = "";
            idInput.placeholder = "Not Issued Yet (Pending 1st Year)";
            idInput.style.background = "var(--surface)";
        } else {
            idInput.disabled = false;
            idInput.placeholder = "Enter Roll Number";
            idInput.style.background = "var(--card-bg)";
            idInput.focus();
        }
    }
}

// --------------------------------
// Password Visibility
// --------------------------------
function togglePasswordVisibility(inputId, button) {
    const input = document.getElementById(inputId);

    if (!input || !button) {
        return;
    }

    const isPassword = input.type === "password";
    input.type = isPassword ? "text" : "password";

    const svgIcon = button.querySelector("use");

    if (svgIcon) {
        svgIcon.setAttribute(
            "href",
            isPassword ? "#icon-eye-off" : "#icon-eye"
        );
    }
}

// --------------------------------
// Phone Input Formatting
// --------------------------------
function handlePhoneInput(input) {
    if (!input) {
        return;
    }

    let value = input.value.replace(/\D/g, "");

    // Remove country code if entered
    if (value.startsWith("91") && value.length > 10) {
        value = value.substring(2);
    }

    // Remove leading zero
    if (value.startsWith("0")) {
        value = value.substring(1);
    }

    value = value.substring(0, 10);

    input.value = value;
}

// --------------------------------
// Validation Helpers
// --------------------------------
function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidIndianMobile(phone) {
    return /^[6-9]\d{9}$/.test(phone);
}

function showRegisterMessage(message, type = "error") {
    const messageBox = document.getElementById("registerMessage");

    if (!messageBox) {
        return;
    }

    messageBox.textContent = message;
    messageBox.className = `message ${type}`;
    messageBox.style.display = "block";
}

function clearRegisterMessage() {
    const messageBox = document.getElementById("registerMessage");

    if (!messageBox) {
        return;
    }

    messageBox.textContent = "";
    messageBox.className = "message";
    messageBox.style.display = "none";
}

// --------------------------------
// Registration Submit
// --------------------------------
async function handleRegisterSubmit(event) {
    event.preventDefault();

    if (registrationSubmitting) {
        return;
    }

    clearRegisterMessage();

    const nameInput = document.getElementById("regName");
    const collegeNameInput = document.getElementById("regCollegeName");
    const yearInput = document.getElementById("regYear");
    const admissionNumberInput = document.getElementById("regAdmissionNumber");
    const noRollCheckbox = document.getElementById("regNoRollCheckbox");
    const collegeIdInput = document.getElementById("regCollegeId");
    const departmentInput = document.getElementById("regDepartment");
    const emailInput = document.getElementById("regEmail");
    const phoneInput = document.getElementById("regPhone");
    const bloodGroupInput = document.getElementById("regBloodGroup");
    const emergencyKinInput = document.getElementById("regEmergencyKin");
    const passwordInput = document.getElementById("regPassword");
    const confirmPasswordInput =
        document.getElementById("regConfirmPassword");
    const submitButton = document.getElementById("regSubmitBtn");

    const name = nameInput?.value.trim() || "";
    const collegeName = collegeNameInput?.value || "Rajkiya Engineering College";
    const year = yearInput?.value || "1st Year (Freshers)";
    const admissionNumber = admissionNumberInput?.value.trim() || "";
    const isNoRoll = Boolean(noRollCheckbox?.checked);
    const collegeId = collegeIdInput?.value.trim() || "";
    const department = departmentInput?.value.trim() || "";
    const email = emailInput?.value.trim().toLowerCase() || "";
    const phone = phoneInput?.value.replace(/\D/g, "") || "";
    const bloodGroup = bloodGroupInput?.value.trim() || "";
    const emergencyKin = emergencyKinInput?.value.replace(/\D/g, "") || "";
    const password = passwordInput?.value || "";
    const confirmPassword = confirmPasswordInput?.value || "";

    // --------------------------------
    // Basic Validation
    // --------------------------------
    if (!name) {
        showRegisterMessage("Please enter your full name.");
        nameInput?.focus();
        return;
    }

    if (name.length < 2) {
        showRegisterMessage("Please enter a valid name.");
        nameInput?.focus();
        return;
    }

    if (selectedRegisterRole === "Student" && !admissionNumber) {
        showRegisterMessage("Please enter your Admission / Application Number.");
        admissionNumberInput?.focus();
        return;
    }

    if (!isNoRoll && !collegeId) {
        showRegisterMessage(
            selectedRegisterRole === "Student"
                ? "Please enter your roll number (or check 'Not issued yet' if in 1st year)."
                : (selectedRegisterRole === "MedicalOfficer"
                    ? "Please enter your Medical License / Reg. No."
                    : "Please enter your employee ID.")
        );
        collegeIdInput?.focus();
        return;
    }

    if (!department) {
        showRegisterMessage("Please select your department.");
        departmentInput?.focus();
        return;
    }

    if (!email) {
        showRegisterMessage("Please enter your email address.");
        emailInput?.focus();
        return;
    }

    if (!isValidEmail(email)) {
        showRegisterMessage("Please enter a valid email address.");
        emailInput?.focus();
        return;
    }

    if (!phone) {
        showRegisterMessage("Please enter your mobile number.");
        phoneInput?.focus();
        return;
    }

    if (!isValidIndianMobile(phone)) {
        showRegisterMessage(
            "Please enter a valid 10-digit Indian mobile number."
        );
        phoneInput?.focus();
        return;
    }

    if (password.length < 6) {
        showRegisterMessage(
            "Password must contain at least 6 characters."
        );
        passwordInput?.focus();
        return;
    }

    if (password !== confirmPassword) {
        showRegisterMessage("Passwords do not match.");
        confirmPasswordInput?.focus();
        return;
    }

    // --------------------------------
    // Security Check
    // --------------------------------
    // Admin registration is NEVER allowed
    // from the public registration page.
    if (!["Student", "Staff", "MedicalOfficer"].includes(selectedRegisterRole)) {
        showRegisterMessage("Invalid registration role.");
        return;
    }

    registrationSubmitting = true;

    if (submitButton) {
        submitButton.disabled = true;
        submitButton.dataset.originalText =
            submitButton.textContent || "Create Account";
        submitButton.textContent = "Creating Account...";
    }

    let createdAuthUser = null;

    try {
        // --------------------------------
        // Create Firebase Authentication User
        // --------------------------------
        const credential =
            await auth.createUserWithEmailAndPassword(
                email,
                password
            );

        createdAuthUser = credential.user;

        if (!createdAuthUser) {
            throw new Error("Unable to create authentication account.");
        }

        // --------------------------------
        // Update Firebase Display Name
        // --------------------------------
        await createdAuthUser.updateProfile({
            displayName: name
        });

        // --------------------------------
        // Create Firestore User Profile
        // --------------------------------
        const finalCollegeId = isNoRoll ? `ADM-${admissionNumber}` : (collegeId || `ADM-${admissionNumber}`);
        const finalRollNumber = isNoRoll ? "PENDING_1ST_YEAR" : collegeId;

        await db.collection("users")
            .doc(createdAuthUser.uid)
            .set({
                uid: createdAuthUser.uid,
                name: name,
                email: email,
                phone: `+91${phone}`,
                collegeName: collegeName,
                year: year,
                isFresher: year === "1st Year (Freshers)",
                admissionNumber: admissionNumber,
                collegeId: finalCollegeId,
                rollNumber: finalRollNumber,
                department: department,
                bloodGroup: bloodGroup,
                emergencyContactPhone: emergencyKin ? `+91${emergencyKin}` : "",
                allergies: "",
                conditions: "",

                // Only Student / Staff / MedicalOfficer can be
                // created through registration.
                // All newly registered accounts require Administrator
                // approval before they can sign in to the portal.
                role: ["Student", "Staff", "MedicalOfficer"].includes(selectedRegisterRole) ? selectedRegisterRole : "Student",
                approvalStatus: "pending",

                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });

        // Create 1-to-1 phone index for secure OTP lookup (avoids collection listing)
        try {
            await db.collection("phone_index").doc(phone).set({
                uid: createdAuthUser.uid,
                phone: `+91${phone}`,
                role: selectedRegisterRole,
                name: name,
                email: email,
                admissionNumber: admissionNumber,
                collegeName: collegeName,
                approvalStatus: "pending",
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        } catch (idxErr) {
            console.warn("Phone index notice:", idxErr);
        }

        // Initialize Medical Profile collection for students/users
        try {
            await db.collection("medical_profiles").doc(createdAuthUser.uid).set({
                userId: createdAuthUser.uid,
                name: name,
                collegeId: collegeId,
                bloodGroup: bloodGroup,
                emergencyContactName: "",
                emergencyContactPhone: emergencyKin ? `+91${emergencyKin}` : "",
                allergies: "",
                conditions: "",
                reports: [],
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        } catch (mErr) {
            console.warn("Medical profile init notice:", mErr);
        }

        // Cache initial health passport
        try {
            localStorage.setItem(`rec_health_passport_${createdAuthUser.uid}`, JSON.stringify({
                bloodGroup: bloodGroup,
                emergencyContactName: "",
                emergencyContactPhone: emergencyKin ? `+91${emergencyKin}` : "",
                allergies: "",
                conditions: ""
            }));
            localStorage.setItem(`rec_registered_user_${phone}`, JSON.stringify({
                uid: createdAuthUser.uid,
                name: name,
                collegeId: collegeId,
                email: email,
                phone: `+91${phone}`,
                department: department,
                bloodGroup: bloodGroup,
                role: selectedRegisterRole,
                approvalStatus: "pending"
            }));
        } catch (e) {}

        // --------------------------------
        // Registration Successful
        // --------------------------------
        showRegisterMessage(
            "Registration submitted successfully! Your account is awaiting Administrator approval. You will be able to log in once your registration is approved.",
            "success"
        );

        // Clean up any stale active session keys
        const staleKeys = [
            "medassist-user-id",
            "medassist-session-uid",
            "medassist-user-role",
            "medassist-demo-role",
            "medassist-demo-name",
            "medassist-user-phone",
            "medassist-user-name",
            "medassist-user-college-id",
            "medassist-user-department",
            "medassist-user-blood-group",
            "medassist-approval-status",
            "medassist-is-demo"
        ];
        staleKeys.forEach((key) => localStorage.removeItem(key));
        sessionStorage.clear();

        // Sign out temporary session so user cannot access dashboard until approved.
        await auth.signOut();

        // Give the success message a moment
        // before redirecting.
        setTimeout(() => {
            window.location.href = "index.html";
        }, 1800);

    } catch (error) {
        console.error("Registration error:", error);

        // --------------------------------
        // Firebase Error Handling
        // --------------------------------
        let message =
            "Registration failed. Please try again.";

        switch (error.code) {
            case "auth/email-already-in-use":
                message =
                    "This email is already registered. Please login or use Forgot Password.";
                break;

            case "auth/invalid-email":
                message =
                    "Please enter a valid email address.";
                break;

            case "auth/weak-password":
                message =
                    "Password is too weak. Please use at least 6 characters.";
                break;

            case "auth/operation-not-allowed":
                message =
                    "Email/Password authentication is not enabled in Firebase.";
                break;

            case "auth/network-request-failed":
                message =
                    "Network error. Please check your internet connection.";
                break;

            case "permission-denied":
                message =
                    "Registration was blocked by database security rules.";
                break;

            default:
                if (
                    error.message &&
                    error.message.toLowerCase().includes("permission")
                ) {
                    message =
                        "Registration was blocked by database security rules.";
                }
                break;
        }

        showRegisterMessage(message);

        // --------------------------------
        // Cleanup orphan Firebase Auth
        // --------------------------------
        // If Authentication account was created
        // but Firestore profile failed, try removing
        // the newly created account.
        if (
            createdAuthUser &&
            error.code !== "auth/email-already-in-use"
        ) {
            try {
                await createdAuthUser.delete();
            } catch (deleteError) {
                console.warn(
                    "Could not remove incomplete Auth account:",
                    deleteError
                );
            }
        }

    } finally {
        registrationSubmitting = false;

        if (submitButton) {
            submitButton.disabled = false;
            submitButton.textContent =
                submitButton.dataset.originalText ||
                "Create Account";
        }
    }
}

// --------------------------------
// Page Initialization
// --------------------------------
document.addEventListener("DOMContentLoaded", () => {
    // Default role = Student
    selectedRegisterRole = "Student";

    const studentRoleButton =
        document.querySelector(
            '.role-btn[data-role="Student"]'
        );

    if (studentRoleButton) {
        studentRoleButton.classList.add("active");
    }

    // Prevent browser restoring old form values
    const form = document.getElementById("registerForm");

    if (form) {
        form.setAttribute("autocomplete", "on");
    }

    if (typeof populateCollegeDropdown === "function") {
        populateCollegeDropdown("regCollegeName", "rec_sonbhadra");
    }
});
// --------------------------------
// Dark Mode Toggle
// --------------------------------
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

document.addEventListener("DOMContentLoaded", initTheme);
