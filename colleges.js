// ========================================================
// PAN-INDIA COLLEGE & INSTITUTION DIRECTORY (MEDASSIST AI)
// Scalable Multi-College Directory for Campus HealthTech
// ========================================================

const COLLEGE_DIRECTORY = [
    {
        id: "rec_bijnor",
        name: "Rajkiya Engineering College, Bijnor",
        shortName: "REC Bijnor",
        affiliation: "Dr. A.P.J. Abdul Kalam Technical University (AKTU)",
        state: "Uttar Pradesh",
        type: "Government Engineering College",
        defaultEmergencyPhone: "+91 8787260787",
        dispensaryLocation: "Admin Block Ground Floor",
        ambulanceContact: "108",
        policeContact: "112"
    },
    {
        id: "rec_sonbhadra",
        name: "Rajkiya Engineering College, Sonbhadra",
        shortName: "REC Sonbhadra",
        affiliation: "AKTU",
        state: "Uttar Pradesh",
        type: "Government Engineering College"
    },
    {
        id: "rec_banda",
        name: "Rajkiya Engineering College, Banda",
        shortName: "REC Banda",
        affiliation: "AKTU",
        state: "Uttar Pradesh",
        type: "Government Engineering College"
    },
    {
        id: "rec_kannauj",
        name: "Rajkiya Engineering College, Kannauj",
        shortName: "REC Kannauj",
        affiliation: "AKTU",
        state: "Uttar Pradesh",
        type: "Government Engineering College"
    },
    {
        id: "rec_mainpuri",
        name: "Rajkiya Engineering College, Mainpuri",
        shortName: "REC Mainpuri",
        affiliation: "AKTU",
        state: "Uttar Pradesh",
        type: "Government Engineering College"
    },
    {
        id: "rec_azamgarh",
        name: "Rajkiya Engineering College, Azamgarh",
        shortName: "REC Azamgarh",
        affiliation: "AKTU",
        state: "Uttar Pradesh",
        type: "Government Engineering College"
    },
    {
        id: "rec_ambedkarnagar",
        name: "Rajkiya Engineering College, Ambedkar Nagar",
        shortName: "REC Ambedkar Nagar",
        affiliation: "AKTU",
        state: "Uttar Pradesh",
        type: "Government Engineering College"
    },
    {
        id: "iet_lucknow",
        name: "Institute of Engineering & Technology (IET), Lucknow",
        shortName: "IET Lucknow",
        affiliation: "AKTU Constituent Institute",
        state: "Uttar Pradesh",
        type: "State Government Autonomous"
    },
    {
        id: "biet_jhansi",
        name: "Bundelkhand Institute of Engineering & Technology (BIET), Jhansi",
        shortName: "BIET Jhansi",
        affiliation: "AKTU Constituent Institute",
        state: "Uttar Pradesh",
        type: "State Government Autonomous"
    },
    {
        id: "knit_sultanpur",
        name: "Kamla Nehru Institute of Technology (KNIT), Sultanpur",
        shortName: "KNIT Sultanpur",
        affiliation: "AKTU Constituent Institute",
        state: "Uttar Pradesh",
        type: "State Government Autonomous"
    },
    {
        id: "aktu_other",
        name: "Other AKTU / Affiliated Institute",
        shortName: "AKTU College",
        affiliation: "Dr. A.P.J. Abdul Kalam Technical University",
        state: "Uttar Pradesh",
        type: "University Affiliated"
    },
    {
        id: "other_college",
        name: "Other Indian University / Institute (Pan-India)",
        shortName: "Campus Partner",
        affiliation: "UGC / AICTE / State University",
        state: "Pan-India",
        type: "Higher Education Institute"
    }
];

const ACADEMIC_YEARS = [
    { value: "1st Year", label: "1st Year (Freshman - No College Email Yet)", badge: "1st Year" },
    { value: "2nd Year", label: "2nd Year (Sophomore)", badge: "2nd Year" },
    { value: "3rd Year", label: "3rd Year (Junior)", badge: "3rd Year" },
    { value: "4th Year", label: "4th Year (Senior / Final)", badge: "4th Year" },
    { value: "Postgraduate", label: "Postgraduate / M.Tech / PhD", badge: "PG/PhD" }
];

const ENGINEERING_BRANCHES = [
    { code: "CSE", name: "Computer Science & Engineering" },
    { code: "IT", name: "Information Technology" },
    { code: "AIDS", name: "Artificial Intelligence & Data Science" },
    { code: "AIML", name: "AI & Machine Learning" },
    { code: "ECE", name: "Electronics & Communication Engineering" },
    { code: "EE", name: "Electrical Engineering" },
    { code: "ME", name: "Mechanical Engineering" },
    { code: "CE", name: "Civil Engineering" },
    { code: "CHE", name: "Chemical Engineering" },
    { code: "OTHER", name: "Other Applied Science / Engineering Branch" }
];

function populateCollegeDropdown(selectId, defaultId = "rec_bijnor") {
    const select = document.getElementById(selectId);
    if (!select) return;
    select.innerHTML = "";
    COLLEGE_DIRECTORY.forEach((col) => {
        const opt = document.createElement("option");
        opt.value = col.name;
        opt.textContent = `${col.shortName} (${col.state})`;
        if (col.id === defaultId) opt.selected = true;
        select.appendChild(opt);
    });
}
