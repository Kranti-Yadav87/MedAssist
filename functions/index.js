const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

initializeApp();

const db = getFirestore();
const auth = getAuth();
const ROLES = new Set(["Student", "Staff"]);
const SERVICES = new Set([
  "First Aid",
  "Wound Dressing",
  "Doctor Consultation",
  "Fever / Minor Illness",
  "Vomiting / Nausea",
  "Minor Injury",
  "Ambulance",
  "Wheelchair",
  "Stretcher",
  "Emergency Assistance"
]);
const STATUSES = new Set(["accepted", "in_progress", "resolved"]);

function requireUser(request) {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Please sign in first.");
  }
  return request.auth.uid;
}

function requireAdmin(request) {
  const uid = requireUser(request);
  if (request.auth.token.admin !== true) {
    throw new HttpsError("permission-denied", "Administrator access is required.");
  }
  return uid;
}

function cleanText(value, field, maxLength, { minLength = 1, pattern } = {}) {
  if (typeof value !== "string") {
    throw new HttpsError("invalid-argument", `${field} is required.`);
  }
  const result = value.trim().replace(/\s+/g, " ");
  if (result.length < minLength || result.length > maxLength || (pattern && !pattern.test(result))) {
    throw new HttpsError("invalid-argument", `Please provide a valid ${field}.`);
  }
  return result;
}

function idKey(collegeId) {
  return collegeId.toLowerCase().replace(/[^a-z0-9]/g, "_");
}

exports.registerProfile = onCall({ enforceAppCheck: false, region: "asia-south1" }, async (request) => {
  const uid = requireUser(request);
  const data = request.data || {};
  const name = cleanText(data.name, "name", 80, { minLength: 2 });
  const collegeId = cleanText(data.collegeId, "college ID", 40, {
    pattern: /^[A-Za-z0-9][A-Za-z0-9/_-]*$/
  });
  const department = cleanText(data.department, "department", 100);
  const role = data.role;
  if (!ROLES.has(role)) {
    throw new HttpsError("invalid-argument", "Invalid role.");
  }

  const userRecord = await auth.getUser(uid);
  if (!userRecord.phoneNumber) {
    throw new HttpsError("failed-precondition", "A verified phone number is required.");
  }

  const profileRef = db.collection("users").doc(uid);
  const idRef = db.collection("user_ids").doc(idKey(collegeId));
  await db.runTransaction(async (transaction) => {
    const [profile, existingId] = await Promise.all([
      transaction.get(profileRef),
      transaction.get(idRef)
    ]);
    if (profile.exists) {
      throw new HttpsError("failed-precondition", "This mobile number already has a registered account.");
    }
    if (existingId.exists) {
      throw new HttpsError("already-exists", "This college ID is already registered.");
    }
    transaction.set(profileRef, {
      uid,
      name,
      collegeId,
      department,
      phone: userRecord.phoneNumber,
      role,
      approvalStatus: "pending",
      createdAt: FieldValue.serverTimestamp()
    });
    transaction.set(idRef, { uid, createdAt: FieldValue.serverTimestamp() });
  });
  return { ok: true };
});

exports.createMedicalRequest = onCall({ enforceAppCheck: false, region: "asia-south1" }, async (request) => {
  const uid = requireUser(request);
  const data = request.data || {};
  const requestType = data.requestType;
  if (!SERVICES.has(requestType)) {
    throw new HttpsError("invalid-argument", "Invalid medical service.");
  }
  const location = cleanText(data.location, "location", 100);
  const room = cleanText(data.room, "room or area", 100);
  const description = cleanText(data.description, "description", 1000, { minLength: 5 });
  const profile = await db.collection("users").doc(uid).get();
  if (!profile.exists || profile.data().approvalStatus !== "approved" || !ROLES.has(profile.data().role)) {
    throw new HttpsError("permission-denied", "Only approved users can submit a request.");
  }
  const user = profile.data();
  const isEmergency = requestType === "Emergency Assistance";
  const requestRef = await db.collection("medical_requests").add({
    userId: uid,
    userName: user.name,
    collegeId: user.collegeId,
    phone: user.phone,
    role: user.role,
    requestType,
    location,
    room,
    description,
    priority: isEmergency ? "urgent" : "normal",
    status: "pending",
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp()
  });
  return { id: requestRef.id };
});

exports.updateMedicalRequest = onCall({ enforceAppCheck: false, region: "asia-south1" }, async (request) => {
  const adminUid = requireAdmin(request);
  const data = request.data || {};
  const requestId = cleanText(data.requestId, "request ID", 200);
  const status = data.status;
  if (!STATUSES.has(status)) {
    throw new HttpsError("invalid-argument", "Invalid request status.");
  }
  const ref = db.collection("medical_requests").doc(requestId);
  if (!(await ref.get()).exists) {
    throw new HttpsError("not-found", "Request not found.");
  }
  await ref.update({ status, updatedAt: FieldValue.serverTimestamp(), updatedBy: adminUid });
  return { ok: true };
});

exports.reviewUser = onCall({ enforceAppCheck: false, region: "asia-south1" }, async (request) => {
  const adminUid = requireAdmin(request);
  const data = request.data || {};
  const userId = cleanText(data.userId, "user ID", 200);
  const decision = data.decision;
  if (decision !== "approved" && decision !== "rejected") {
    throw new HttpsError("invalid-argument", "Invalid review decision.");
  }
  const ref = db.collection("users").doc(userId);
  const profile = await ref.get();
  if (!profile.exists || !ROLES.has(profile.data().role)) {
    throw new HttpsError("not-found", "User not found.");
  }
  await ref.update({
    approvalStatus: decision,
    [`${decision}At`]: FieldValue.serverTimestamp(),
    [`${decision}By`]: adminUid
  });
  return { ok: true };
});
