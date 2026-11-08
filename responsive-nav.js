/* REC MedAssist responsive navigation */
(function () {
    function initResponsiveNavigation() {
        const header = document.querySelector(".topbar");
        const userArea = header && header.querySelector(".user-area");
        if (!header || !userArea || header.querySelector(".menu-toggle")) return;

        const menuItems = Array.from(userArea.querySelectorAll(
            ".command-center-switch-btn, .nav-switch-link, .btn-medical-id"
        ));
        if (!menuItems.length) return;

        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "menu-toggle";
        toggle.setAttribute("aria-label", "Open navigation menu");
        toggle.setAttribute("aria-expanded", "false");
        toggle.innerHTML = '<span></span><span></span><span></span>';

        const menu = document.createElement("nav");
        menu.className = "topbar-menu";
        menu.setAttribute("aria-label", "Main navigation");

        menuItems.forEach(function (item) {
            item.classList.add("topbar-menu-item");
            menu.appendChild(item);
        });

        toggle.addEventListener("click", function () {
            const isOpen = menu.classList.toggle("is-open");
            toggle.classList.toggle("is-active", isOpen);
            toggle.setAttribute("aria-expanded", String(isOpen));
            toggle.setAttribute("aria-label", isOpen ? "Close navigation menu" : "Open navigation menu");
        });

        menu.addEventListener("click", function (event) {
            if (event.target.closest("a, button")) {
                menu.classList.remove("is-open");
                toggle.classList.remove("is-active");
                toggle.setAttribute("aria-expanded", "false");
            }
        });

        header.appendChild(toggle);
        header.appendChild(menu);
        document.addEventListener("click", function (event) {
            if (!header.contains(event.target)) {
                menu.classList.remove("is-open");
                toggle.classList.remove("is-active");
                toggle.setAttribute("aria-expanded", "false");
            }
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initResponsiveNavigation);
    } else {
        initResponsiveNavigation();
    }
})();
