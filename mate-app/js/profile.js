/* MATE – Profil (Supabase)
   Benötigt: supabase-js (CDN) und js/datenbank.js (stellt "supabaseClient" bereit).
   - nicht eingeloggt  -> anmelden.html
   - legt beim ersten Login die Zeilen in "Kunde" / "Adresse" an (Funktion kunde_anlegen, siehe supabase.sql)
   - zeigt alle Daten an und lässt sie bearbeiten (Funktion kunde_aktualisieren), Abmelden */
(function () {
  "use strict";
 
  var client = (typeof supabaseClient !== "undefined") ? supabaseClient : null;
 
  function $(id) { return document.getElementById(id); }
 
  var el = {
    message: $("profileMessage"),
    success: $("profileSuccess"),
    avatar: $("avatar"),
    name: $("profileName"),
    mail: $("profileMail"),
    logout: $("logoutBtn"),
    view: $("viewBlock"),
    editBtn: $("editBtn"),
    form: $("editForm"),
    cancel: $("cancelEdit"),
    save: $("saveEdit"),
    menus: document.querySelectorAll(".menu-list")
  };
 
  var current = null;   /* { kunde, adresse } */
  var saving = false;
 
  function showError(text) {
    el.message.textContent = text;
    el.message.hidden = false;
    if (el.message.scrollIntoView) { el.message.scrollIntoView({ block: "nearest" }); }
  }
 
  function hideError() {
    el.message.hidden = true;
    el.message.textContent = "";
  }
 
  function showSuccess(text) {
    el.success.textContent = text;
    el.success.hidden = false;
    if (el.success.scrollIntoView) { el.success.scrollIntoView({ block: "nearest" }); }
  }
 
  function hideSuccess() {
    el.success.hidden = true;
    el.success.textContent = "";
  }
 
  /* ---------- Daten holen ---------- */
 
  async function ladeKunde(email) {
    var res = await client
      .from("Kunde")
      .select("vorname, nachname, geburtsdatum, email, telefonnummer, a_id")
      .eq("email", email)
      .maybeSingle();
    if (res.error) { throw res.error; }
    return res.data;
  }
 
  async function ladeAdresse(aId) {
    if (aId === null || aId === undefined) { return null; }
    var res = await client
      .from("Adresse")
      .select("strasse, hausnummer, plz, ort")
      .eq("a_id", aId)
      .maybeSingle();
    if (res.error) { throw res.error; }
    return res.data;
  }
 
  /* Legt Kunde + Adresse an (nur wenn es zur E-Mail noch keinen Kunden gibt).
     Die Daten stammen aus der Registrierung (user_metadata). */
  async function legeKundeAn(meta) {
    var res = await client.rpc("kunde_anlegen", {
      p_vorname: meta.vorname,
      p_nachname: meta.nachname,
      p_geburtsdatum: meta.geburtsdatum,
      p_telefonnummer: meta.telefonnummer || null,
      p_strasse: meta.strasse,
      p_hausnummer: meta.hausnummer,
      p_plz: Number(meta.plz),
      p_ort: meta.ort
    });
    return res.error || null;
  }
 
  /* ---------- Anzeige (nur textContent, nie innerHTML) ---------- */
 
  function datumDeutsch(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
    return m ? m[3] + "." + m[2] + "." + m[1] : (iso || "–");
  }
 
  function setText(id, value) {
    $(id).textContent = (value === null || value === undefined || value === "") ? "–" : String(value);
  }
 
  function zeige(kunde, adresse) {
    current = { kunde: kunde, adresse: adresse || {} };
    var vor = (kunde.vorname || "").trim();
    var nach = (kunde.nachname || "").trim();
 
    el.name.textContent = (vor + " " + nach).trim() || "Mein Profil";
    el.mail.textContent = kunde.email || "";
    el.avatar.textContent = ((vor.charAt(0) + nach.charAt(0)) || "?").toUpperCase();
 
    setText("dVorname", vor);
    setText("dNachname", nach);
    setText("dEmail", kunde.email);
    setText("dGeburtsdatum", kunde.geburtsdatum ? datumDeutsch(kunde.geburtsdatum) : "");
    setText("dTelefon", kunde.telefonnummer);
    setText("dStrasse", current.adresse.strasse);
    setText("dHausnummer", current.adresse.hausnummer);
    setText("dPlz", current.adresse.plz);
    setText("dOrt", current.adresse.ort);
 
    el.editBtn.disabled = false;
  }
 
  /* ---------- Bearbeiten ---------- */
 
  var PHONE_RE = /^\+?[0-9 ()\/-]{6,20}$/;
  var PLZ_RE = /^\d{4}$/;
 
  function val(id) { return $(id).value.trim(); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
 
  function setFieldError(id, text) {
    var input = $(id);
    var field = input.closest(".form-field");
    field.classList.add("has-error");
    input.setAttribute("aria-invalid", "true");
    field.querySelector(".field-error").textContent = text;
  }
 
  function clearFieldErrors() {
    var fields = el.form.querySelectorAll(".form-field");
    var i;
    for (i = 0; i < fields.length; i++) {
      fields[i].classList.remove("has-error");
      fields[i].querySelector(".field-error").textContent = "";
    }
    var inputs = el.form.querySelectorAll("input");
    for (i = 0; i < inputs.length; i++) { inputs[i].removeAttribute("aria-invalid"); }
  }
 
  function startEdit() {
    if (!current) { return; }
    var k = current.kunde;
    var a = current.adresse;
 
    $("eFirst").value = k.vorname || "";
    $("eLast").value = k.nachname || "";
    $("eEmail").value = k.email || "";
    $("eBirth").value = k.geburtsdatum ? String(k.geburtsdatum).slice(0, 10) : "";
    $("ePhone").value = k.telefonnummer || "";
    $("eStreet").value = a.strasse || "";
    $("eNumber").value = a.hausnummer || "";
    $("ePlz").value = (a.plz === null || a.plz === undefined) ? "" : String(a.plz);
    $("eCity").value = a.ort || "";
 
    clearFieldErrors();
    hideError();
    hideSuccess();
    setEditing(true);
    $("eFirst").focus();
  }
 
  function setEditing(on) {
    el.view.hidden = on;
    el.form.hidden = !on;
    Array.prototype.forEach.call(el.menus, function (m) { m.hidden = on; });
    window.scrollTo(0, 0);
    var content = document.querySelector(".app-content");
    if (content) { content.scrollTop = 0; }
  }
 
  function validate() {
    var first = null;
    function fail(id, text) {
      setFieldError(id, text);
      if (!first) { first = id; }
    }
    clearFieldErrors();
 
    if (!val("eFirst")) { fail("eFirst", "Bitte gib deinen Vornamen ein."); }
    if (!val("eLast")) { fail("eLast", "Bitte gib deinen Nachnamen ein."); }
 
    var birth = $("eBirth").value;
    if (!birth) {
      fail("eBirth", "Bitte gib dein Geburtsdatum an.");
    } else if (birth > today()) {
      fail("eBirth", "Das Datum liegt in der Zukunft.");
    } else if (birth < "1900-01-01") {
      fail("eBirth", "Bitte gib ein gültiges Datum an.");
    }
 
    var phone = val("ePhone");
    if (phone && !PHONE_RE.test(phone)) { fail("ePhone", "Bitte gib eine gültige Telefonnummer ein."); }
 
    if (!val("eStreet")) { fail("eStreet", "Bitte ausfüllen."); }
    if (!val("eNumber")) { fail("eNumber", "Bitte ausfüllen."); }
    if (!PLZ_RE.test(val("ePlz"))) { fail("ePlz", "Bitte 4 Ziffern."); }
    if (!val("eCity")) { fail("eCity", "Bitte ausfüllen."); }
 
    if (first) { $(first).focus(); }
    return !first;
  }
 
  async function speichern() {
    if (saving || !validate()) { return; }
    saving = true;
    hideError();
    hideSuccess();
    el.save.disabled = true;
    el.cancel.disabled = true;
    var label = el.save.textContent;
    el.save.textContent = "Bitte warten …";
 
    try {
      var res = await client.rpc("kunde_aktualisieren", {
        p_vorname: val("eFirst"),
        p_nachname: val("eLast"),
        p_geburtsdatum: $("eBirth").value,
        p_telefonnummer: val("ePhone") || null,
        p_strasse: val("eStreet"),
        p_hausnummer: val("eNumber"),
        p_plz: Number(val("ePlz")),
        p_ort: val("eCity")
      });
      if (res.error) { throw res.error; }
 
      var kunde = await ladeKunde(current.kunde.email);
      var adresse = kunde ? await ladeAdresse(kunde.a_id) : null;
      if (!kunde) { throw new Error("Kunde nach dem Speichern nicht gefunden"); }
      zeige(kunde, adresse);
      setEditing(false);
      showSuccess("Deine Daten wurden gespeichert.");
    } catch (err) {
      console.error(err);
      showError("Speichern hat nicht geklappt. Bitte prüfe deine Eingaben und dein Internet und versuche es noch einmal.");
    } finally {
      saving = false;
      el.save.disabled = false;
      el.cancel.disabled = false;
      el.save.textContent = label;
    }
  }
 
  /* ---------- Abmelden ---------- */
 
  async function abmelden() {
    el.logout.disabled = true;
    hideError();
    try {
      var res = await client.auth.signOut({ scope: "local" });
      if (res && res.error) { throw res.error; }
      location.replace("anmelden.html#login");
    } catch (err) {
      console.error(err);
      el.logout.disabled = false;
      showError("Abmelden hat nicht geklappt. Bitte prüfe dein Internet und versuche es noch einmal.");
    }
  }
 
  /* ---------- Start ---------- */
 
  async function init() {
    if (!client) {
      el.name.textContent = "Profil";
      showError("Die Verbindung zur Datenbank fehlt (Supabase konnte nicht geladen werden). Bitte prüfe dein Internet und lade die Seite neu.");
      return;
    }
 
    el.logout.addEventListener("click", abmelden);
    el.editBtn.addEventListener("click", startEdit);
    el.cancel.addEventListener("click", function () { clearFieldErrors(); hideError(); setEditing(false); });
    el.form.addEventListener("submit", function (e) { e.preventDefault(); speichern(); });
    el.form.addEventListener("input", function (e) {
      var field = e.target.closest(".form-field");
      if (field) { field.classList.remove("has-error"); e.target.removeAttribute("aria-invalid"); }
    });
 
    var session = null;
    try {
      var s = await client.auth.getSession();
      session = s && s.data ? s.data.session : null;
    } catch (err) {
      console.error(err);
    }
 
    if (!session) {
      location.replace("anmelden.html#nosession");
      return;
    }
 
    var user = session.user;
    el.mail.textContent = user.email || "";
 
    try {
      var kunde = await ladeKunde(user.email);
 
      /* Erster Login (oder E-Mail wurde erst jetzt bestätigt): Zeilen anlegen. */
      if (!kunde) {
        var meta = user.user_metadata || {};
        if (meta.vorname && meta.nachname && meta.geburtsdatum && meta.strasse && meta.hausnummer && meta.plz && meta.ort) {
          var anlegenFehler = await legeKundeAn(meta);
          kunde = await ladeKunde(user.email);   /* auch nach einem Fehler: evtl. war es ein doppelter Aufruf */
          if (!kunde && anlegenFehler) { throw anlegenFehler; }
        }
      }
 
      if (!kunde) {
        el.name.textContent = "Mein Profil";
        showError("Zu deinem Konto sind noch keine Profildaten gespeichert.");
        return;
      }
 
      var adresse = await ladeAdresse(kunde.a_id);
      zeige(kunde, adresse);
    } catch (err) {
      console.error(err);
      el.name.textContent = "Mein Profil";
      showError("Deine Daten konnten nicht geladen werden. Bitte versuche es später noch einmal.");
    }
  }
 
  init();
})();
 