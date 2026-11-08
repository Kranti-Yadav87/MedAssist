/**
 * REC MedAssist - Master SVG Icon System
 * Injects standard SVG symbols into the DOM for consistent icon rendering across the entire application.
 * Eliminates all raw emojis in favor of accessible, theme-aware vector icons.
 */

(function () {
    const SPRITE_ID = "rec-medassist-icon-sprite";

    const SVG_SYMBOLS = `
    <svg id="${SPRITE_ID}" style="display:none; position:absolute; width:0; height:0;" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
        <defs>
            <!-- User -->
            <symbol id="icon-user" viewBox="0 0 24 24">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                <circle cx="12" cy="7" r="4"/>
            </symbol>

            <!-- Users -->
            <symbol id="icon-users" viewBox="0 0 24 24">
                <path d="M17 21v-2a4 4 0 0 0-3-3.87"/>
                <path d="M7 21v-2a4 4 0 0 1 3-3.87"/>
                <path d="M9 17h6"/>
                <circle cx="9" cy="7" r="4"/>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
            </symbol>

            <!-- Stethoscope (Doctor / Medical Officer) -->
            <symbol id="icon-stethoscope" viewBox="0 0 24 24">
                <path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3"/>
                <path d="M8 15v1a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6v-4"/>
                <circle cx="20" cy="10" r="2"/>
            </symbol>

            <!-- Ambulance / Emergency Transport -->
            <symbol id="icon-ambulance" viewBox="0 0 24 24">
                <rect x="1" y="3" width="15" height="13" rx="2"/>
                <polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/>
                <circle cx="5.5" cy="18.5" r="2.5"/>
                <circle cx="18.5" cy="18.5" r="2.5"/>
                <line x1="8" y1="7" x2="8" y2="11"/>
                <line x1="6" y1="9" x2="10" y2="9"/>
            </symbol>

            <!-- Phone -->
            <symbol id="icon-phone" viewBox="0 0 24 24">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
            </symbol>

            <!-- Alert Triangle (Urgent / Warning) -->
            <symbol id="icon-alert" viewBox="0 0 24 24">
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>
                <line x1="12" y1="9" x2="12" y2="13"/>
                <line x1="12" y1="17" x2="12.01" y2="17"/>
            </symbol>

            <!-- Alert Circle -->
            <symbol id="icon-alert-circle" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
            </symbol>

            <!-- Check -->
            <symbol id="icon-check" viewBox="0 0 24 24">
                <polyline points="20 6 9 17 4 12"/>
            </symbol>

            <!-- Check Circle -->
            <symbol id="icon-check-circle" viewBox="0 0 24 24">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                <polyline points="22 4 12 14.01 9 11.01"/>
            </symbol>

            <!-- Cross / X -->
            <symbol id="icon-x" viewBox="0 0 24 24">
                <line x1="18" y1="6" x2="6" y2="18"/>
                <line x1="6" y1="6" x2="18" y2="18"/>
            </symbol>

            <!-- Cross Circle -->
            <symbol id="icon-x-circle" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="10"/>
                <line x1="15" y1="9" x2="9" y2="15"/>
                <line x1="9" y1="9" x2="15" y2="15"/>
            </symbol>

            <!-- Clock -->
            <symbol id="icon-clock" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="10"/>
                <polyline points="12 6 12 12 16 14"/>
            </symbol>

            <!-- Location / Map Pin -->
            <symbol id="icon-location" viewBox="0 0 24 24">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                <circle cx="12" cy="10" r="3"/>
            </symbol>

            <!-- Eye -->
            <symbol id="icon-eye" viewBox="0 0 24 24">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                <circle cx="12" cy="12" r="3"/>
            </symbol>

            <!-- Eye Off -->
            <symbol id="icon-eye-off" viewBox="0 0 24 24">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                <line x1="1" y1="1" x2="23" y2="23"/>
            </symbol>

            <!-- Trash -->
            <symbol id="icon-trash" viewBox="0 0 24 24">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                <line x1="10" y1="11" x2="10" y2="17"/>
                <line x1="14" y1="11" x2="14" y2="17"/>
            </symbol>

            <!-- Paperclip -->
            <symbol id="icon-paperclip" viewBox="0 0 24 24">
                <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
            </symbol>

            <!-- File Text / Document -->
            <symbol id="icon-file-text" viewBox="0 0 24 24">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
                <line x1="16" y1="13" x2="8" y2="13"/>
                <line x1="16" y1="17" x2="8" y2="17"/>
                <polyline points="10 9 9 9 8 9"/>
            </symbol>

            <!-- Clipboard -->
            <symbol id="icon-clipboard" viewBox="0 0 24 24">
                <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>
                <rect x="8" y="2" width="8" height="4" rx="1" ry="1"/>
            </symbol>

            <!-- Shield -->
            <symbol id="icon-shield" viewBox="0 0 24 24">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            </symbol>

            <!-- Shield Check -->
            <symbol id="icon-shield-check" viewBox="0 0 24 24">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                <polyline points="9 12 11 14 15 10"/>
            </symbol>

            <!-- Pill (Medication) -->
            <symbol id="icon-pill" viewBox="0 0 24 24">
                <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/>
                <path d="m8.5 8.5 7 7"/>
            </symbol>

            <!-- Infirmary Bed -->
            <symbol id="icon-bed" viewBox="0 0 24 24">
                <path d="M2 4v16"/>
                <path d="M2 8h18a2 2 0 0 1 2 2v10"/>
                <path d="M2 17h20"/>
                <path d="M6 8v9"/>
            </symbol>

            <!-- Hospital / Health Centre -->
            <symbol id="icon-hospital" viewBox="0 0 24 24">
                <path d="M12 6v4"/>
                <path d="M10 8h4"/>
                <path d="M18 22V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v18"/>
                <path d="M18 14h4v8"/>
                <path d="M2 22v-8h4"/>
            </symbol>

            <!-- Medical (Cross in circle) -->
            <symbol id="icon-medical" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="16"/>
                <line x1="8" y1="12" x2="16" y2="12"/>
            </symbol>

            <!-- Sparkles (AI) -->
            <symbol id="icon-sparkles" viewBox="0 0 24 24">
                <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z"/>
                <path d="M19 4v4M21 6h-4M5 18v2M6 19H4"/>
            </symbol>

            <!-- Chat / Message -->
            <symbol id="icon-chat" viewBox="0 0 24 24">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            </symbol>

            <!-- Save / Disk -->
            <symbol id="icon-save" viewBox="0 0 24 24">
                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
                <polyline points="17 21 17 13 7 13 7 21"/>
                <polyline points="7 3 7 8 15 8"/>
            </symbol>

            <!-- Activity / Pulse (ECG) -->
            <symbol id="icon-activity" viewBox="0 0 24 24">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
            </symbol>

            <!-- Heart -->
            <symbol id="icon-heart" viewBox="0 0 24 24">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
            </symbol>

            <!-- Droplet (Blood Group / Fluid) -->
            <symbol id="icon-droplet" viewBox="0 0 24 24">
                <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>
            </symbol>

            <!-- Sun (Light Mode) -->
            <symbol id="icon-sun" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="5"/>
                <line x1="12" y1="1" x2="12" y2="3"/>
                <line x1="12" y1="21" x2="12" y2="23"/>
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
                <line x1="1" y1="12" x2="3" y2="12"/>
                <line x1="21" y1="12" x2="23" y2="12"/>
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
            </symbol>

            <!-- Moon (Dark Mode) -->
            <symbol id="icon-moon" viewBox="0 0 24 24">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
            </symbol>

            <!-- Search -->
            <symbol id="icon-search" viewBox="0 0 24 24">
                <circle cx="11" cy="11" r="8"/>
                <line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </symbol>

            <!-- Logout -->
            <symbol id="icon-logout" viewBox="0 0 24 24">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                <polyline points="16 17 21 12 16 7"/>
                <line x1="21" y1="12" x2="9" y2="12"/>
            </symbol>

            <!-- Home (Hostel) -->
            <symbol id="icon-home" viewBox="0 0 24 24">
                <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                <polyline points="9 22 9 12 15 12 15 22"/>
            </symbol>

            <!-- Walk (Day Scholar) -->
            <symbol id="icon-walk" viewBox="0 0 24 24">
                <circle cx="13" cy="4" r="2"/>
                <path d="m14 12-2.5-3.5L9 11v4"/>
                <path d="m11.5 8.5 2 4.5 3 2.5"/>
                <path d="m10 15-2 6"/>
                <path d="m13.5 13 2.5 5 2.5 1"/>
            </symbol>

            <!-- Smartphone (Android / Mobile) -->
            <symbol id="icon-smartphone" viewBox="0 0 24 24">
                <rect x="5" y="2" width="14" height="20" rx="2" ry="2"/>
                <line x1="12" y1="18" x2="12.01" y2="18"/>
            </symbol>

            <!-- Apple (iOS) -->
            <symbol id="icon-apple" viewBox="0 0 24 24">
                <path d="M12 20.94c1.88 0 2.93-.87 4.29-.87 1.34 0 2.22.84 4.19.84 2.1 0 3.79-1.92 4.95-3.66-2.5-1.42-2.9-4.9-.4-6.84-1.2-1.87-3.23-2.93-5.32-2.93-2.05 0-3.29.98-4.52.98-1.26 0-2.65-.98-4.49-.98-2.62 0-5.18 1.63-6.49 4.13-2.02 3.86-.53 9.47 1.48 12.39 1.15 1.64 2.5 3.44 4.31 3.44zm2.84-15.72c1.07-1.33 1.8-3.18 1.6-5.04-1.58.07-3.44 1.07-4.52 2.37-1 1.17-1.87 3.06-1.63 4.88 1.77.14 3.51-.9 4.55-2.21z"/>
            </symbol>

            <!-- Monitor (Desktop) -->
            <symbol id="icon-monitor" viewBox="0 0 24 24">
                <rect x="2" y="3" width="20" height="14" rx="2" ry="2"/>
                <line x1="8" y1="21" x2="16" y2="21"/>
                <line x1="12" y1="17" x2="12" y2="21"/>
            </symbol>

            <!-- Download -->
            <symbol id="icon-download" viewBox="0 0 24 24">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="7 10 12 15 17 10"/>
                <line x1="12" y1="15" x2="12" y2="3"/>
            </symbol>

            <!-- Share -->
            <symbol id="icon-share" viewBox="0 0 24 24">
                <circle cx="18" cy="5" r="3"/>
                <circle cx="6" cy="12" r="3"/>
                <circle cx="18" cy="19" r="3"/>
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/>
                <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>
            </symbol>

            <!-- Package / First Aid Kit -->
            <symbol id="icon-package" viewBox="0 0 24 24">
                <line x1="16.5" y1="9.4" x2="7.5" y2="4.21"/>
                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
                <polyline points="3.27 6.96 12 12.01 20.73 6.96"/>
                <line x1="12" y1="22.08" x2="12" y2="12"/>
            </symbol>

            <!-- ID Card -->
            <symbol id="icon-id-card" viewBox="0 0 24 24">
                <rect x="2" y="4" width="20" height="16" rx="3"/>
                <circle cx="8" cy="11" r="2.5"/>
                <path d="M4 17c0-2 2-3 4-3s4 1 4 3M14 9h6M14 13h4M14 17h3"/>
            </symbol>

            <!-- ID / Badge -->
            <symbol id="icon-id" viewBox="0 0 24 24">
                <rect x="3" y="4" width="18" height="16" rx="2"/>
                <circle cx="9" cy="10" r="2"/>
                <line x1="15" y1="8" x2="17" y2="8"/>
                <line x1="15" y1="12" x2="17" y2="12"/>
                <path d="M7 16c0-1.5 1-2 2-2s2 .5 2 2"/>
            </symbol>

            <!-- Mail -->
            <symbol id="icon-mail" viewBox="0 0 24 24">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                <polyline points="22,6 12,13 2,6"/>
            </symbol>

            <!-- Lock -->
            <symbol id="icon-lock" viewBox="0 0 24 24">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
            </symbol>

            <!-- List -->
            <symbol id="icon-list" viewBox="0 0 24 24">
                <line x1="8" y1="6" x2="21" y2="6"/>
                <line x1="8" y1="12" x2="21" y2="12"/>
                <line x1="8" y1="18" x2="21" y2="18"/>
                <line x1="3" y1="6" x2="3.01" y2="6"/>
                <line x1="3" y1="12" x2="3.01" y2="12"/>
                <line x1="3" y1="18" x2="3.01" y2="18"/>
            </symbol>

            <!-- Refresh / Sync -->
            <symbol id="icon-refresh" viewBox="0 0 24 24">
                <polyline points="23 4 23 10 17 10"/>
                <polyline points="1 20 1 14 7 14"/>
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
            </symbol>

            <!-- Thermometer (Fever / Heat) -->
            <symbol id="icon-thermometer" viewBox="0 0 24 24">
                <path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/>
            </symbol>

            <!-- Wind (Breathing / Asthma) -->
            <symbol id="icon-wind" viewBox="0 0 24 24">
                <path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2"/>
            </symbol>

            <!-- Emergency Alarm -->
            <symbol id="icon-alarm" viewBox="0 0 24 24">
                <circle cx="12" cy="13" r="8"/>
                <path d="M12 9v4l2 2"/>
                <path d="m5 3 2 2"/>
                <path d="m19 3-2 2"/>
            </symbol>
        </defs>
    </svg>
    `;

    function injectSprite() {
        if (document.getElementById(SPRITE_ID)) return;
        const container = document.createElement("div");
        container.innerHTML = SVG_SYMBOLS;
        document.body.insertBefore(container.firstElementChild, document.body.firstChild);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", injectSprite);
    } else {
        injectSprite();
    }

    // Global icon helper function
    window.getIconHtml = function (name, extraClass = "") {
        return `<svg class="icon ${extraClass}" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
    };
})();
