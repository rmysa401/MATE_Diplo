/* MATE – Anmelden / Registrieren (Supabase Auth)
   Benötigt: supabase-js (CDN) und js/datenbank.js (stellt "supabaseClient" bereit).
   Die Tabellenzeilen (Kunde / Adresse) werden NACH dem Login in js/profile.js angelegt. */
(function () {
  "use strict";

  var client = (typeof supabaseClient !== "undefined") ? supabaseClient : null;

  function $(id) { return document.getElementById(id); }

  var el = {
    message: $("formMessage"),
    tabs: document.querySelector(".tabs-segment"),
    tabRegister: $("tabRegister"),
    tabLogin: $("tabLogin"),
    registerForm: $("registerForm"),
    detailsForm: $("detailsForm"),
    loginForm: $("loginForm"),
    heroTitle: $("heroTitle"),
    heroText: $("heroText"),
    registerSubmit: $("registerSubmit"),
    loginSubmit: $("loginSubmit")
  };

  var HERO = {
    register: ["Erstelle dein Konto", "Melde dich an, um Termine zu buchen, deinen Match zu finden und alle Funktionen von MATE zu nutzen."],
    details: ["Fast geschafft!", "Noch ein paar Angaben zu dir, dann ist dein Konto fertig."],
    login: ["Willkommen zurück!", "Logge dich ein, um deine Termine und Matches zu sehen."]
  };

  var state = { tab: "register", step: 1 };
  var busy = false;

  /* ---------- Anzeige ---------- */

  function showMessage(text, type) {
    el.message.textContent = text;
    el.message.className = "notice" + (type === "error" ? " error" : "");
    el.message.hidden = false;
    if (el.message.scrollIntoView) { el.message.scrollIntoView({ block: "nearest" }); }
  }

  function hideMessage() {
    el.message.hidden = true;
    el.message.textContent = "";
  }

  function render() {
    var isRegister = state.tab === "register";
    var hero = isRegister ? (state.step === 2 ? HERO.details : HERO.register) : HERO.login;

    el.heroTitle.textContent = hero[0];
    el.heroText.textContent = hero[1];

    el.tabRegister.setAttribute("aria-selected", String(isRegister));
    el.tabLogin.setAttribute("aria-selected", String(!isRegister));
    el.tabs.hidden = isRegister && state.step === 2;

    el.registerForm.hidden = !(isRegister && state.step === 1);
    el.detailsForm.hidden = !(isRegister && state.step === 2);
    el.loginForm.hidden = isRegister;
  }

  function scrollTop() {
    var content = document.querySelector(".app-content");
    if (content) { content.scrollTop = 0; }
    window.scrollTo(0, 0);
  }

  function showTab(tab) {
    state.tab = tab;
    state.step = 1;
    hideMessage();
    render();
  }

  function setBusy(isBusy, button, busyText) {
    busy = isBusy;
    if (!button) { return; }
    if (isBusy) {
      button.dataset.html = button.innerHTML;
      button.textContent = busyText;
    } else if (button.dataset.html) {
      button.innerHTML = button.dataset.html;
    }
    button.disabled = isBusy;
  }

  /* ---------- Fehler pro Feld ---------- */

  function setError(id, text) {
    var input = $(id);
    var field = input.closest(".form-field");
    var out = field.querySelector(".field-error");
    field.classList.add("has-error");
    input.setAttribute("aria-invalid", "true");
    out.textContent = text;
  }

  function clearErrors(form) {
    var fields = form.querySelectorAll(".form-field");
    var i;
    for (i = 0; i < fields.length; i++) {
      fields[i].classList.remove("has-error");
      fields[i].querySelector(".field-error").textContent = "";
    }
    var inputs = form.querySelectorAll("input");
    for (i = 0; i < inputs.length; i++) { inputs[i].removeAttribute("aria-invalid"); }
  }

  /* Sammelt Fehler; der erste fehlerhafte Wert bekommt den Fokus. */
  function Check() {
    this.first = null;
    this.fail = function (id, text) {
      setError(id, text);
      if (!this.first) { this.first = id; }
    };
    this.done = function () {
      if (this.first) { $(this.first).focus(); }
      return !this.first;
    };
  }

  /* ---------- Prüfregeln ---------- */

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var PHONE_RE = /^\+?[0-9 ()\/-]{6,20}$/;
  var PLZ_RE = /^\d{4}$/;
  var CITY_RE = /^(?=.*\p{L})[\p{L} .'\-\/()]{2,50}$/u;       /* Buchstaben, keine reine Zahl */
  var HOUSE_RE = /^(?=.*[\p{L}\d])[\p{L}\d .\-\/]{1,10}$/u;   /* z. B. 12a, 3-5, 10/2, Top 5 */

  function val(id) { return $(id).value.trim(); }

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function validateStep1() {
    var c = new Check();
    clearErrors(el.registerForm);

    if (!val("regFirst")) { c.fail("regFirst", "Bitte gib deinen Vornamen ein."); }
    if (!val("regLast")) { c.fail("regLast", "Bitte gib deinen Nachnamen ein."); }

    if (!val("regEmail")) {
      c.fail("regEmail", "Bitte gib deine E-Mail-Adresse ein.");
    } else if (!EMAIL_RE.test(val("regEmail"))) {
      c.fail("regEmail", "Bitte gib eine gültige E-Mail-Adresse ein.");
    }

    var pw = $("regPw").value;
    if (pw.length < 8) { c.fail("regPw", "Das Passwort braucht mindestens 8 Zeichen."); }

    if (!$("regPw2").value) {
      c.fail("regPw2", "Bitte wiederhole dein Passwort.");
    } else if ($("regPw2").value !== pw) {
      c.fail("regPw2", "Die Passwörter stimmen nicht überein.");
    }

    if (!$("regTerms").checked) { c.fail("regTerms", "Bitte akzeptiere die Bedingungen."); }

    return c.done();
  }

  function validateStep2() {
    var c = new Check();
    clearErrors(el.detailsForm);

    var birth = $("regBirth").value;
    if (!birth) {
      c.fail("regBirth", "Bitte gib dein Geburtsdatum an.");
    } else if (birth > today()) {
      c.fail("regBirth", "Das Datum liegt in der Zukunft.");
    } else if (birth < "1900-01-01") {
      c.fail("regBirth", "Bitte gib ein gültiges Datum an.");
    }

    var phone = val("regPhone");
    if (phone && !PHONE_RE.test(phone)) { c.fail("regPhone", "Bitte gib eine gültige Telefonnummer ein."); }

    if (!val("regStreet")) { c.fail("regStreet", "Bitte ausfüllen."); }
    if (!HOUSE_RE.test(val("regNumber"))) { c.fail("regNumber", "Bitte gib eine gültige Hausnummer ein."); }
    if (val("regDoor") && !HOUSE_RE.test(val("regDoor"))) { c.fail("regDoor", "Bitte gib eine gültige Türnummer ein."); }
    if (!PLZ_RE.test(val("regPlz"))) { c.fail("regPlz", "Bitte 4 Ziffern."); }
    if (!CITY_RE.test(val("regCity"))) { c.fail("regCity", "Bitte gib einen gültigen Ort ein."); }

    return c.done();
  }

  function validateLogin() {
    var c = new Check();
    clearErrors(el.loginForm);

    if (!val("loginEmail")) {
      c.fail("loginEmail", "Bitte gib deine E-Mail-Adresse ein.");
    } else if (!EMAIL_RE.test(val("loginEmail"))) {
      c.fail("loginEmail", "Bitte gib eine gültige E-Mail-Adresse ein.");
    }
    if (!$("loginPw").value) { c.fail("loginPw", "Bitte gib dein Passwort ein."); }

    return c.done();
  }

  /* ---------- Fehlertexte von Supabase ---------- */

  function errorText(error) {
    var code = String((error && error.code) || "");
    var msg = String((error && error.message) || "").toLowerCase();
    var status = error && error.status;

    if (code === "invalid_credentials" || msg.indexOf("invalid login credentials") !== -1) {
      return "E-Mail oder Passwort stimmt nicht.";
    }
    if (code === "email_not_confirmed" || msg.indexOf("email not confirmed") !== -1) {
      return "Bitte bestätige zuerst deine E-Mail-Adresse (Link in der Bestätigungs-Mail).";
    }
    if (code === "user_already_exists" || msg.indexOf("already registered") !== -1) {
      return "Mit dieser E-Mail gibt es schon ein Konto. Bitte logge dich ein.";
    }
    if (status === 429 || code.indexOf("rate_limit") !== -1 || msg.indexOf("rate limit") !== -1) {
      return "Zu viele Versuche. Bitte warte kurz und probiere es dann noch einmal.";
    }
    if (code === "weak_password") {
      return "Dieses Passwort ist zu schwach. Bitte wähle ein anderes.";
    }
    if (code === "email_address_invalid" || msg.indexOf("invalid email") !== -1) {
      return "Diese E-Mail-Adresse wird nicht akzeptiert.";
    }
    if (code === "signup_disabled") {
      return "Registrierungen sind derzeit nicht möglich.";
    }
    if (error && (error.name === "AuthRetryableFetchError" || msg.indexOf("failed to fetch") !== -1 ||
        msg.indexOf("networkerror") !== -1 || msg.indexOf("network request failed") !== -1)) {
      return "Keine Verbindung zum Server. Bitte prüfe dein Internet.";
    }
    return "Das hat leider nicht geklappt. Bitte versuche es noch einmal.";
  }

  function isAlreadyRegistered(error) {
    var code = String((error && error.code) || "");
    var msg = String((error && error.message) || "").toLowerCase();
    return code === "user_already_exists" || msg.indexOf("already registered") !== -1;
  }

  /* Konto existiert schon -> zum Login wechseln, E-Mail übernehmen. */
  function goToLoginWithEmail(email, text, type) {
    showTab("login");
    $("loginEmail").value = email;
    $("loginPw").value = "";
    showMessage(text, type);
    $("loginPw").focus();
  }

  /* ---------- Aktionen ---------- */

  function goNext() {
    if (!validateStep1()) { return; }
    hideMessage();
    state.step = 2;
    render();
    scrollTop();
    $("regBirth").focus();
  }

  function goBack() {
    state.step = 1;
    hideMessage();
    render();
    scrollTop();
  }

  async function register() {
    if (busy || !client) { return; }
    if (!validateStep1()) { goBack(); return; }
    if (!validateStep2()) { return; }

    var email = val("regEmail").toLowerCase();
    var profile = {
      vorname: val("regFirst"),
      nachname: val("regLast"),
      geburtsdatum: $("regBirth").value,
      telefonnummer: val("regPhone"),
      strasse: val("regStreet"),
      hausnummer: val("regNumber"),
      tuernummer: val("regDoor"),
      plz: Number(val("regPlz")),
      ort: val("regCity")
    };

    hideMessage();
    setBusy(true, el.registerSubmit, "Bitte warten …");

    try {
      /* Die Profildaten reisen als user_metadata mit; js/profile.js schreibt sie
         nach dem Login in die Tabellen "Kunde" und "Adresse". */
      var res = await client.auth.signUp({
        email: email,
        password: $("regPw").value,
        options: { data: profile }
      });

      if (res.error) {
        if (isAlreadyRegistered(res.error)) {
          goToLoginWithEmail(email, errorText(res.error), "error");
        } else {
          showMessage(errorText(res.error), "error");
        }
        return;
      }

      var user = res.data && res.data.user;

      /* Bei aktivierter E-Mail-Bestätigung meldet Supabase eine schon vorhandene
         Adresse nicht als Fehler, sondern liefert einen User ohne "identities". */
      if (user && Array.isArray(user.identities) && user.identities.length === 0) {
        goToLoginWithEmail(email, "Mit dieser E-Mail gibt es schon ein Konto. Bitte logge dich ein.", "error");
        return;
      }

      if (res.data && res.data.session) {
        location.replace("profil.html");
        return;
      }

      /* Kein Session-Objekt = E-Mail-Bestätigung ist in Supabase eingeschaltet. */
      el.registerForm.reset();
      el.detailsForm.reset();
      goToLoginWithEmail(
        email,
        "Fast geschafft! Wir haben dir eine E-Mail geschickt. Bestätige deine Adresse über den Link und logge dich danach hier ein.",
        "info"
      );
    } catch (err) {
      console.error(err);
      showMessage(errorText(err), "error");
    } finally {
      setBusy(false, el.registerSubmit);
    }
  }

  async function login() {
    if (busy || !client) { return; }
    if (!validateLogin()) { return; }

    hideMessage();
    setBusy(true, el.loginSubmit, "Bitte warten …");

    try {
      var res = await client.auth.signInWithPassword({
        email: val("loginEmail").toLowerCase(),
        password: $("loginPw").value
      });

      if (res.error) {
        showMessage(errorText(res.error), "error");
        return;
      }
      location.replace("profil.html");
    } catch (err) {
      console.error(err);
      showMessage(errorText(err), "error");
    } finally {
      setBusy(false, el.loginSubmit);
    }
  }

  /* ---------- Start ---------- */

  function bind() {
    el.tabRegister.addEventListener("click", function () { showTab("register"); });
    el.tabLogin.addEventListener("click", function () { showTab("login"); });

    el.registerForm.addEventListener("submit", function (e) { e.preventDefault(); goNext(); });
    el.detailsForm.addEventListener("submit", function (e) { e.preventDefault(); register(); });
    el.loginForm.addEventListener("submit", function (e) { e.preventDefault(); login(); });
    $("backToStep1").addEventListener("click", goBack);

    /* Passwort anzeigen / verstecken */
    var toggles = document.querySelectorAll(".toggle-pw");
    Array.prototype.forEach.call(toggles, function (btn) {
      btn.addEventListener("click", function () {
        var input = $(btn.getAttribute("data-target"));
        var show = input.type === "password";
        input.type = show ? "text" : "password";
        btn.setAttribute("aria-label", show ? "Passwort verbergen" : "Passwort anzeigen");
        btn.firstElementChild.className = show ? "fa-regular fa-eye-slash" : "fa-regular fa-eye";
      });
    });

    /* Fehler verschwindet, sobald man weitertippt */
    document.addEventListener("input", function (e) {
      var field = e.target.closest && e.target.closest(".form-field");
      if (field && field.classList.contains("has-error")) {
        field.classList.remove("has-error");
        e.target.removeAttribute("aria-invalid");
      }
    });
    document.addEventListener("change", function (e) {
      var field = e.target.closest && e.target.closest(".form-field");
      if (field && field.classList.contains("has-error")) {
        field.classList.remove("has-error");
        e.target.removeAttribute("aria-invalid");
      }
    });
  }

  function init() {
    bind();

    /* #login    = normal (z. B. nach dem Abmelden)
       #nosession = die Profilseite hat keine Anmeldung gefunden */
    var hash = location.hash;
    if (hash === "#login" || hash === "#nosession") { state.tab = "login"; }
    render();

    if (!client) {
      showMessage("Die Verbindung zur Datenbank fehlt (Supabase konnte nicht geladen werden). Bitte prüfe dein Internet und lade die Seite neu.", "error");
      el.registerSubmit.disabled = true;
      el.loginSubmit.disabled = true;
      return;
    }

    client.auth.getSession().then(function (res) {
      var session = res && res.data && res.data.session;

      if (hash === "#nosession") {
        /* Hier NICHT weiterleiten, sonst springen die Seiten endlos hin und her. */
        if (!session) {
          showMessage("Bitte logge dich ein, um dein Profil zu sehen.", "info");
        } else if (location.protocol === "file:") {
          showMessage("Du hast die Seite direkt als Datei geöffnet. Dabei geht die Anmeldung zwischen den Seiten verloren. Öffne das Projekt über Live Server (VS Code: Rechtsklick auf index.html, dann \"Open with Live Server\").", "error");
        } else {
          showMessage("Deine Anmeldung wurde auf der Profilseite nicht erkannt. Bitte logge dich noch einmal ein.", "error");
          console.warn("MATE: anmelden.html sieht eine Session, profil.html nicht.");
        }
        return;
      }

      /* Wer schon eingeloggt ist, braucht diese Seite nicht. */
      if (session) { location.replace("profil.html"); }
    }).catch(function (err) { console.error(err); });
  }

  init();
})();