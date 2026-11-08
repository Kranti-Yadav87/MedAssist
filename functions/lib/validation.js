const ROLES = new Set(["Student", "Staff", "MedicalOfficer"]);
const ADMIN_ROLES = new Set(["Student", "Staff", "MedicalOfficer", "Admin"]);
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
const STUDENT_STATUSES = new Set(["pending", "need_info", "cancelled"]);
const STAFF_STATUSES = new Set([
    "pending",
    "pending_mo_review",
    "accepted",
    "in_progress",
    "resolved",
    "cancelled"
]);
const MO_STATUSES = new Set([
    "pending",
    "pending_mo_review",
    "need_info",
    "mo_approved",
    "mo_rejected",
    "accepted",
    "in_progress",
    "resolved",
    "cancelled"
]);

function expectedPriority(type) {
    return type === "Emergency Assistance" || type === "Ambulance" ? "urgent" : "normal";
}

function cleanText(value, field, maxLength, { minLength = 1, pattern } = {}) {
    if (typeof value !== "string") {
        throw Object.assign(new Error(`${field} is required.`), { code: "invalid-argument" });
    }
    const result = value.trim().replace(/\s+/g, " ");
    if (result.length < minLength || result.length > maxLength || (pattern && !pattern.test(result))) {
        throw Object.assign(new Error(`Please provide a valid ${field}.`), { code: "invalid-argument" });
    }
    return result;
}

function idKey(collegeId) {
    return collegeId.toLowerCase().replace(/[^a-z0-9]/g, "_");
}

function digits10(value) {
    const digits = String(value || "").replace(/\D/g, "");
    if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
    if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
    return digits.slice(-10);
}

function claimsForRole(role) {
    if (role === "Admin") {
        return { role: "Admin", admin: true };
    }
    return { role, admin: false };
}

function roleFromClaims(token) {
    if (!token) return "";
    if (token.admin === true) return "Admin";
    return token.role || "";
}

module.exports = {
    ROLES,
    ADMIN_ROLES,
    SERVICES,
    STUDENT_STATUSES,
    STAFF_STATUSES,
    MO_STATUSES,
    expectedPriority,
    cleanText,
    idKey,
    digits10,
    claimsForRole,
    roleFromClaims
};
