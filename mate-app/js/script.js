document.addEventListener("DOMContentLoaded", () => {
  // Dynamic navigation active state
  const navItems = document.querySelectorAll(".nav-item");

  navItems.forEach((item) => {
    item.addEventListener("click", function () {
      navItems.forEach((nav) => nav.classList.remove("active"));
      this.classList.add("active");
    });
  });

  // Action Cards Click handler
  const cards = document.querySelectorAll(".grid-card");

  cards.forEach((card) => {
    card.addEventListener("click", (e) => {
      const target = card.getAttribute("href");
      console.log(`Navigationsziel: ${target}`);
    });
  });
});

//TERMINEEEEEEEEEEEEEEEEEEEEEEEE
document.addEventListener("DOMContentLoaded", () => {
  // Navigation Active State
  const navItems = document.querySelectorAll(".nav-item");
  navItems.forEach((item) => {
    item.addEventListener("click", function () {
      navItems.forEach((nav) => nav.classList.remove("active"));
      this.classList.add("active");
    });
  });

  // ==========================================
  // INTERAKTIVER KALENDER
  // ==========================================
  const calendarDaysGrid = document.getElementById("calendarDaysGrid");
  const monthYearDisplay = document.getElementById("monthYearDisplay");
  const prevMonthBtn = document.getElementById("prevMonthBtn");
  const nextMonthBtn = document.getElementById("nextMonthBtn");
  const selectedDateTitle = document.getElementById("selectedDateTitle");

  if (calendarDaysGrid) {
    let currentDate = new Date(); // Startet beim heutigen Datum
    let selectedDate = new Date();

    const monthNames = [
      "Januar", "Februar", "März", "April", "Mai", "Juni",
      "Juli", "August", "September", "Oktober", "November", "Dezember"
    ];

    function renderCalendar() {
      const year = currentDate.getFullYear();
      const month = currentDate.getMonth();

      // Monatsname und Jahr im Header anzeigen
      monthYearDisplay.textContent = `${monthNames[month]} ${year}`;

      // Erster Tag des Monats (0 = So, 1 = Mo, ...)
      let firstDayIndex = new Date(year, month, 1).getDay();
      // Anpassung für europäische Woche (Montag = 0, Sonntag = 6)
      firstDayIndex = firstDayIndex === 0 ? 6 : firstDayIndex - 1;

      // Anzahl der Tage im aktuellen Monat
      const totalDays = new Date(year, month + 1, 0).getDate();

      // Grid leeren
      calendarDaysGrid.innerHTML = "";

      // Leere Felder für Tage des vorherigen Monats
      for (let i = 0; i < firstDayIndex; i++) {
        const emptyDiv = document.createElement("div");
        emptyDiv.classList.add("day-number", "empty");
        calendarDaysGrid.appendChild(emptyDiv);
      }

      // Tage des aktuellen Monats rendern
      for (let day = 1; day <= totalDays; day++) {
        const dayDiv = document.createElement("div");
        dayDiv.classList.add("day-number");
        dayDiv.textContent = day;

        const today = new Date();

        // Ist dieser Tag "Heute"?
        if (
          day === today.getDate() &&
          month === today.getMonth() &&
          year === today.getFullYear()
        ) {
          dayDiv.classList.add("today");
        }

        // Ist dieser Tag ausgewählt?
        if (
          day === selectedDate.getDate() &&
          month === selectedDate.getMonth() &&
          year === selectedDate.getFullYear()
        ) {
          dayDiv.classList.add("active");
        }

        // Klick-Event für Tage
        dayDiv.addEventListener("click", () => {
          // Vorherige Auswahl entfernen
          document.querySelectorAll(".day-number").forEach((d) => d.classList.remove("active"));
          
          // Neuen Tag aktivieren
          dayDiv.classList.add("active");
          selectedDate = new Date(year, month, day);

          // Titel über den Terminen aktualisieren
          if (selectedDateTitle) {
            selectedDateTitle.textContent = `Termine am ${day}. ${monthNames[month]} ${year}`;
          }
        });

        calendarDaysGrid.appendChild(dayDiv);
      }
    }

    // Event-Listener für Vor/Zurück-Buttons
    prevMonthBtn.addEventListener("click", () => {
      currentDate.setMonth(currentDate.getMonth() - 1);
      renderCalendar();
    });

    nextMonthBtn.addEventListener("click", () => {
      currentDate.setMonth(currentDate.getMonth() + 1);
      renderCalendar();
    });

    // Kalender beim Laden initialisieren
    renderCalendar();
  }
});