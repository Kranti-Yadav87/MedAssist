let currentUser = null;
let currentUserData = null;
let selectedService = "";
let requestSubmitting = false;


// ===============================
// AUTH CHECK
// ===============================

auth.onAuthStateChanged(async (user) => {

    if (!user) {
        window.location.href = "index.html";
        return;
    }

    try {

        currentUser = user;

        const userDoc = await db
            .collection("users")
            .doc(user.uid)
            .get();

        if (!userDoc.exists) {
            alert("Your account information was not found.");
            await auth.signOut();
            window.location.href = "index.html";
            return;
        }

        currentUserData = userDoc.data();

        // Admin should use admin panel
        if (currentUserData.role === "Admin") {
            window.location.href = "admin.html";
            return;
        }

        // Check approval status
        if (currentUserData.approvalStatus === "pending") {

            alert(
                "Your account is still waiting for admin approval."
            );

            await auth.signOut();
            window.location.href = "index.html";
            return;
        }

        if (currentUserData.approvalStatus === "rejected") {

            alert(
                "Your account has been rejected by the administrator."
            );

            await auth.signOut();
            window.location.href = "index.html";
            return;
        }

        if (currentUserData.approvalStatus !== "approved") {

            alert(
                "Your account is not approved yet."
            );

            await auth.signOut();
            window.location.href = "index.html";
            return;
        }

        // Show user information
        const userName = document.getElementById("userName");
        const userRole = document.getElementById("userRole");

        if (userName) {
            userName.textContent =
                currentUserData.name || "User";
        }

        if (userRole) {
            userRole.textContent =
                currentUserData.role || "Student";
        }

    } catch (error) {

        console.error("Dashboard authentication error:", error);

        alert(
            "Unable to load your account. Please try again."
        );

        await auth.signOut();

        window.location.href = "index.html";
    }
});


// ===============================
// OPEN MEDICAL REQUEST
// ===============================

function openRequest(service) {

    selectedService = service;

    const selectedServiceElement =
        document.getElementById("selectedService");

    const modal =
        document.getElementById("requestModal");

    if (selectedServiceElement) {
        selectedServiceElement.textContent = service;
    }

    if (modal) {
        modal.classList.add("active");
    }
}


// ===============================
// EMERGENCY HELP
// ===============================

function openEmergency() {

    openRequest("Emergency Assistance");
}


// ===============================
// CLOSE REQUEST MODAL
// ===============================

function closeRequest() {

    const modal =
        document.getElementById("requestModal");

    if (modal) {
        modal.classList.remove("active");
    }

    selectedService = "";

    const location =
        document.getElementById("requestLocation");

    const room =
        document.getElementById("requestRoom");

    const description =
        document.getElementById("requestDescription");

    if (location) {
        location.value = "";
    }

    if (room) {
        room.value = "";
    }

    if (description) {
        description.value = "";
    }
}


// ===============================
// SUBMIT MEDICAL REQUEST
// ===============================

async function submitMedicalRequest() {

    if (requestSubmitting) {
        return;
    }

    if (!currentUser || !currentUserData) {

        alert(
            "Your session is not ready. Please login again."
        );

        return;
    }

    const location =
        document.getElementById("requestLocation").value.trim();

    const room =
        document.getElementById("requestRoom").value.trim();

    const description =
        document.getElementById("requestDescription").value.trim();


    // Validation
    if (!selectedService) {

        alert("Please select a medical service.");

        return;
    }

    if (!location) {

        alert("Please select your campus location.");

        return;
    }

    if (!room) {

        alert("Please enter the room or exact area.");

        return;
    }

    if (!description) {

        alert("Please describe your situation.");

        return;
    }


    requestSubmitting = true;


    try {

        const isEmergency =
            selectedService === "Emergency Assistance";


        await db.collection("medical_requests").add({
            userId: currentUser.uid,
            userName: currentUserData.name || "Unknown User",
            collegeId: currentUserData.collegeId || "",
            phone: currentUserData.phone || currentUser.phoneNumber || "",
            role: currentUserData.role || "Student",
            requestType: selectedService,
            location,
            room,
            description,
            priority: isEmergency ? "urgent" : "normal",
            status: "pending",
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });


        alert(
            isEmergency
                ? "Emergency request submitted successfully. Please also call 112 for immediate emergency assistance."
                : "Medical assistance request submitted successfully."
        );


        closeRequest();


    } catch (error) {

        console.error(
            "Medical request error:",
            error
        );

        alert(
            "Unable to submit request. Please check your internet connection and try again."
        );

    } finally {

        requestSubmitting = false;
    }
}


// ===============================
// LOGOUT
// ===============================

async function logoutUser() {

    try {

        await auth.signOut();

        window.location.href = "index.html";

    } catch (error) {

        console.error(
            "Logout error:",
            error
        );

        alert(
            "Unable to logout. Please try again."
        );
    }
}


// ===============================
// CLOSE MODAL WHEN CLICKING OUTSIDE
// ===============================

window.addEventListener("click", function (event) {

    const modal =
        document.getElementById("requestModal");

    if (
        modal &&
        event.target === modal
    ) {
        closeRequest();
    }

});


// ===============================
// ESC KEY CLOSE MODAL
// ===============================

document.addEventListener("keydown", function (event) {

    if (event.key === "Escape") {
        closeRequest();
    }

});
const darkModeBtn = document.getElementById("darkModeBtn");

darkModeBtn.addEventListener("click", function () {
    document.body.classList.toggle("dark-mode");

    if (document.body.classList.contains("dark-mode")) {
        darkModeBtn.innerHTML = "☀️ Light Mode";
    } else {
        darkModeBtn.innerHTML = "🌙 Dark Mode";
    }
});