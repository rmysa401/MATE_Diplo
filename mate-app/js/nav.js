(function () {
  // 1. Aktuelle Datei ermitteln (z. B. "kurse.html" oder "index.html")
  const path = window.location.pathname;
  const page = path.substring(path.lastIndexOf("/") + 1) || "index.html";

  // 2. Zentrale Bottom-Navigation (hier einmal ändern = überall geändert!)
  const navItems = [
    { href: "index.html", icon: "fa-solid fa-house", label: "Home" },
    { href: "termine.html", icon: "fa-regular fa-calendar-days", label: "Termine" },
    { href: "kurse.html", icon: "fa-solid fa-graduation-cap", label: "Kurse" },
    { href: "kurs_finder.html", icon: "fa-solid fa-heart", label: "Match" },
    { href: "profil.html", icon: "fa-regular fa-user", label: "Profil" },
  ];

  // kurs.html (Kursdetail) soll auch "Kurse" in der Nav aktiv markieren
  const activePage = page === "kurs.html" ? "kurse.html" : page;

  const navHTML = `
    <nav class="bottom-nav">
      ${navItems
        .map((item) => {
          const isActive = activePage === item.href;
          return `
            <a href="${item.href}" class="nav-item${isActive ? " active" : ""}"${
              isActive ? ' aria-current="page"' : ""
            }>
              <i class="${item.icon}"></i>
              <span>${item.label}</span>
            </a>
          `;
        })
        .join("")}
    </nav>
  `;

  // In .app-container einfügen (bzw. alte Nav ersetzen, falls noch eine da ist)
  const appContainer = document.querySelector(".app-container");
  if (appContainer) {
    const oldNav = appContainer.querySelector(".bottom-nav");
    if (oldNav) {
      oldNav.outerHTML = navHTML;
    } else {
      appContainer.insertAdjacentHTML("beforeend", navHTML);
    }
  }
})();