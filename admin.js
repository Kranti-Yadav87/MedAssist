let currentAdmin = null;
let currentAdminData = null;


// ===============================
// ADMIN AUTH CHECK
// ===============================

auth.onAuthStateChanged(async (user) => {

    if (!user) {

        window.location.href =
            "index.html";

        return;
    }


    try {

        currentAdmin = user;


        const adminDoc =
            await db
                .collection("users")
                .doc(user.uid)
                .get();


        if (!adminDoc.exists) {

            await auth.signOut();

            window.location.href =
                "index.html";

            return;
        }


        currentAdminData =
            adminDoc.data();


        if (
            currentAdminData.role !==
            "Admin"
        ) {

            alert(
                "Unauthorized access."
            );

            await auth.signOut();

            window.location.href =
                "index.html";

            return;
        }


        if (
            currentAdminData.approvalStatus !==
            "approved"
        ) {

            alert(
                "Admin account is not authorized."
            );

            await auth.signOut();

            window.location.href =
                "index.html";

            return;
        }


        // Load admin dashboard
        loadRequests();
        loadUsers();


    } catch (error) {

        console.error(
            "Admin authentication error:",
            error
        );

        await auth.signOut();

        window.location.href =
            "index.html";
    }
});


// ===============================
// LOAD MEDICAL REQUESTS
// ===============================

function loadRequests() {

    db.collection("medical_requests")
        .orderBy(
            "createdAt",
            "desc"
        )
        .onSnapshot(
            (snapshot) => {

                const container =
                    document.getElementById(
                        "requestsContainer"
                    );


                if (!container) {
                    return;
                }


                container.innerHTML = "";


                let pending = 0;
                let active = 0;
                let resolved = 0;


                if (snapshot.empty) {

                    container.innerHTML = `
                        <div class="empty-state">
                            No medical requests found.
                        </div>
                    `;

                }


                snapshot.forEach(
                    (doc) => {

                        const data =
                            doc.data();


                        if (
                            data.status ===
                            "pending"
                        ) {
                            pending++;
                        }


                        if (
                            data.status ===
                                "accepted" ||
                            data.status ===
                                "in_progress"
                        ) {
                            active++;
                        }


                        if (
                            data.status ===
                            "resolved"
                        ) {
                            resolved++;
                        }


                        container.innerHTML +=
                            createRequestCard(
                                doc.id,
                                data
                            );
                    }
                );


                updateText(
                    "pendingCount",
                    pending
                );

                updateText(
                    "activeCount",
                    active
                );

                updateText(
                    "resolvedCount",
                    resolved
                );
            },

            (error) => {

                console.error(
                    "Requests listener error:",
                    error
                );

                const container =
                    document.getElementById(
                        "requestsContainer"
                    );

                if (container) {

                    container.innerHTML = `
                        <div class="empty-state">
                            Unable to load medical requests.
                        </div>
                    `;
                }
            }
        );
}


// ===============================
// REQUEST CARD
// ===============================

function createRequestCard(
    id,
    data
) {

    const priorityClass =
        data.priority === "urgent"
            ? "urgent"
            : "";


    const date =
        data.createdAt &&
        data.createdAt.toDate
            ? data.createdAt
                .toDate()
                .toLocaleString("en-IN")
            : "Just now";


    const status =
        data.status ||
        "pending";


    return `
        <div class="admin-card ${priorityClass}">

            <div class="admin-card-header">

                <div>

                    <h3>
                        ${escapeHTML(
                            data.requestType ||
                            "Medical Assistance"
                        )}
                    </h3>

                    <span class="status-badge ${escapeHTML(status)}">
                        ${escapeHTML(
                            formatStatus(status)
                        )}
                    </span>

                </div>

                ${
                    data.priority === "urgent"
                        ? `
                            <strong class="urgent-label">
                                URGENT
                            </strong>
                        `
                        : ""
                }

            </div>


            <div class="admin-card-body">

                <p>
                    <strong>Student:</strong>
                    ${escapeHTML(
                        data.userName ||
                        "Unknown"
                    )}
                </p>

                <p>
                    <strong>College ID:</strong>
                    ${escapeHTML(
                        data.collegeId ||
                        "-"
                    )}
                </p>

                <p>
                    <strong>Phone:</strong>
                    ${escapeHTML(
                        data.phone ||
                        "-"
                    )}
                </p>

                <p>
                    <strong>Location:</strong>
                    ${escapeHTML(
                        data.location ||
                        "-"
                    )}
                </p>

                <p>
                    <strong>Room / Area:</strong>
                    ${escapeHTML(
                        data.room ||
                        "-"
                    )}
                </p>

                <p>
                    <strong>Description:</strong>
                    ${escapeHTML(
                        data.description ||
                        "-"
                    )}
                </p>

                <p class="request-time">
                    ${escapeHTML(date)}
                </p>

            </div>


            <div class="admin-actions">

                ${
                    status === "pending"
                        ? `
                            <button
                                onclick="updateRequest('${id}', 'accepted')"
                                class="admin-btn"
                            >
                                Accept
                            </button>

                            <button
                                onclick="updateRequest('${id}', 'in_progress')"
                                class="admin-btn"
                            >
                                In Progress
                            </button>
                        `
                        : ""
                }


                ${
                    status === "accepted"
                        ? `
                            <button
                                onclick="updateRequest('${id}', 'in_progress')"
                                class="admin-btn"
                            >
                                In Progress
                            </button>
                        `
                        : ""
                }


                ${
                    status !== "resolved"
                        ? `
                            <button
                                onclick="updateRequest('${id}', 'resolved')"
                                class="admin-btn success"
                            >
                                Resolved
                            </button>
                        `
                        : ""
                }

            </div>

        </div>
    `;
}


// ===============================
// UPDATE REQUEST STATUS
// ===============================

async function updateRequest(
    requestId,
    status
) {

    try {

        await db.collection("medical_requests").doc(requestId).update({
            status,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedBy: currentAdmin.uid
        });


    } catch (error) {

        console.error(
            "Update request error:",
            error
        );

        alert(
            "Unable to update request."
        );
    }
}


// ===============================
// LOAD PENDING USERS
// ===============================

function loadUsers() {

    db.collection("users")
        .where(
            "approvalStatus",
            "==",
            "pending"
        )
        .onSnapshot(
            (snapshot) => {

                const container =
                    document.getElementById(
                        "usersContainer"
                    );


                if (!container) {
                    return;
                }


                container.innerHTML = "";


                updateText(
                    "userCount",
                    snapshot.size
                );


                if (snapshot.empty) {

                    container.innerHTML = `
                        <div class="empty-state">
                            No pending user approvals.
                        </div>
                    `;

                    return;
                }


                snapshot.forEach(
                    (doc) => {

                        const data =
                            doc.data();


                        container.innerHTML +=
                            createUserCard(
                                doc.id,
                                data
                            );
                    }
                );
            },

            (error) => {

                console.error(
                    "Users listener error:",
                    error
                );
            }
        );
}


// ===============================
// USER CARD
// ===============================

function createUserCard(
    id,
    data
) {

    return `
        <div class="admin-card">

            <div class="admin-card-header">

                <div>

                    <h3>
                        ${escapeHTML(
                            data.name ||
                            "Unknown User"
                        )}
                    </h3>

                    <span>
                        ${escapeHTML(
                            data.role ||
                            "Student"
                        )}
                    </span>

                </div>

            </div>


            <div class="admin-card-body">

                <p>
                    <strong>College ID:</strong>
                    ${escapeHTML(
                        data.collegeId ||
                        "-"
                    )}
                </p>

                <p>
                    <strong>Department:</strong>
                    ${escapeHTML(
                        data.department ||
                        "-"
                    )}
                </p>

                <p>
                    <strong>Email:</strong>
                    ${escapeHTML(
                        data.email ||
                        "-"
                    )}
                </p>

                <p>
                    <strong>Phone:</strong>
                    ${escapeHTML(
                        data.phone ||
                        "-"
                    )}
                </p>

            </div>


            <div class="admin-actions">

                <button
                    onclick="approveUser('${id}')"
                    class="admin-btn success"
                >
                    Approve
                </button>


                <button
                    onclick="rejectUser('${id}')"
                    class="admin-btn danger"
                >
                    Reject
                </button>

            </div>

        </div>
    `;
}


// ===============================
// APPROVE USER
// ===============================

async function approveUser(
    userId
) {

    try {

        await db.collection("users").doc(userId).update({
            approvalStatus: "approved",
            approvedAt: firebase.firestore.FieldValue.serverTimestamp(),
            approvedBy: currentAdmin.uid
        });


        alert(
            "User approved successfully."
        );


    } catch (error) {

        console.error(
            "Approve user error:",
            error
        );

        alert(
            "Unable to approve user."
        );
    }
}


// ===============================
// REJECT USER
// ===============================

async function rejectUser(
    userId
) {

    const confirmed =
        confirm(
            "Are you sure you want to reject this user?"
        );


    if (!confirmed) {
        return;
    }


    try {

        await db.collection("users").doc(userId).update({
            approvalStatus: "rejected",
            rejectedAt: firebase.firestore.FieldValue.serverTimestamp(),
            rejectedBy: currentAdmin.uid
        });


        alert(
            "User rejected."
        );


    } catch (error) {

        console.error(
            "Reject user error:",
            error
        );

        alert(
            "Unable to reject user."
        );
    }
}


// ===============================
// LOGOUT ADMIN
// ===============================

async function logoutAdmin() {

    try {

        await auth.signOut();

        window.location.href =
            "index.html";

    } catch (error) {

        console.error(
            "Admin logout error:",
            error
        );
    }
}


// ===============================
// HELPERS
// ===============================

function updateText(
    elementId,
    value
) {

    const element =
        document.getElementById(
            elementId
        );

    if (element) {
        element.textContent = value;
    }
}


function formatStatus(
    status
) {

    const map = {

        pending:
            "Pending",

        accepted:
            "Accepted",

        in_progress:
            "In Progress",

        resolved:
            "Resolved"
    };


    return map[status] ||
        status;
}


function escapeHTML(
    value
) {

    return String(value)
        .replace(
            /&/g,
            "&amp;"
        )
        .replace(
            /</g,
            "&lt;"
        )
        .replace(
            />/g,
            "&gt;"
        )
        .replace(
            /"/g,
            "&quot;"
        )
        .replace(
            /'/g,
            "&#039;"
        );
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