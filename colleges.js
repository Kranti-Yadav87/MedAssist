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
        id: "rec_gonda",
        name: "Maa Pateshwari Devi Rajkiya Engineering College, Gonda",
        shortName: "REC Gonda",
        affiliation: "Dr. A.P.J. Abdul Kalam Technical University (AKTU)",
        state: "Uttar Pradesh",
        type: "Government Engineering College"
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
        name: "Other (Enter College Name Manually)",
        shortName: "Other College",
        affiliation: "Other University / Institute",
        state: "India",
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

function populateCollegeDropdown(selectId) {
    const select = document.getElementById(selectId);
    if (!select) return;

    // पहले से मौजूद options हटाएँ
    select.innerHTML = "";

    // Default placeholder: कोई कॉलेज selected नहीं होगा
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Please select your college";
    placeholder.disabled = true;
    placeholder.selected = true;

    select.appendChild(placeholder);

    // Directory से वास्तविक कॉलेज दिखाएँ
    COLLEGE_DIRECTORY
        .filter(col => !["aktu_other", "other_college"].includes(col.id))
        .forEach(col => {
            const option = document.createElement("option");

            option.value = col.name;
            option.textContent = `${col.shortName} (${col.state})`;

            select.appendChild(option);
        });

    // Manual entry का सामान्य विकल्प
    const otherOption = document.createElement("option");
    otherOption.value = "__other__";
    otherOption.textContent = "Other (Enter College Name Manually)";

    select.appendChild(otherOption);

    // Custom input की visibility update करें
    if (typeof handleCustomCollegeChange === "function") {
        handleCustomCollegeChange();
    }
}