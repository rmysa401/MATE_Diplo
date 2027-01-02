/* MATE – Profil (Supabase)
   Benötigt: supabase-js (CDN), js/datenbank.js (stellt "supabaseClient" bereit)
   und optional js/f_kundenbericht.js (stellt "window.MateBericht" bereit).
   - nicht eingeloggt  -> anmelden.html
   - legt beim ersten Login die Zeilen in "Kunde" / "Kundenadresse" an (Funktion kunde_anlegen, siehe supabase.sql)
   - zeigt alle Daten an und lässt sie bearbeiten (Funktion kunde_aktualisieren), Abmelden
   - lädt und zeigt den persönlichen Bericht aus "Kundenbericht" */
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
    menus: document.querySelectorAll(".menu-list"),
    berichtLink: $("menuBerichtLink"),
    berichtSection: $("mein-bericht-section"),
    berichtMeta: $("berichtMeta"),
    berichtText: $("berichtText"),
    berichtKurse: $("berichtKurse"),
    berichtPdfBtn: $("berichtPdfBtn"),
    berichtBox: $("bericht")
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
      .select("k_id, vorname, nachname, geburtsdatum, email, telefonnummer, a_id")
      .eq("email", email)
      .maybeSingle();
    if (res.error) { throw res.error; }
    return res.data;
  }

  async function ladeAdresse(aId) {
    if (aId === null || aId === undefined) { return null; }
    var res = await client
      .from("Kundenadresse")
      .select("strasse, hausnummer, tuernummer, plz, ort")
      .eq("a_id", aId)
      .maybeSingle();
    if (res.error) { throw res.error; }
    return res.data;
  }

  async function ladeKundenbericht(kId) {
    if (window.MateBericht && typeof window.MateBericht.laden === "function") {
      return await window.MateBericht.laden();
    }
    if (!kId) { return null; }
    var res = await client
      .from("Kundenbericht")
      .select("bericht_id, k_id, interessen, kurse, bericht, erstellt_am, aktualisiert_am")
      .eq("k_id", kId)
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
      p_ort: meta.ort,
      p_tuernummer: meta.tuernummer || null
    });
    return res.error || null;
  }

  /* ---------- Anzeige (nur textContent, nie innerHTML) ---------- */

  function datumDeutsch(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
    return m ? m[3] + "." + m[2] + "." + m[1] : (iso || "–");
  }

  function setText(id, value) {
    var node = $(id);
    if (!node) { return; }
    node.textContent = (value === null || value === undefined || value === "") ? "–" : String(value);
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
    setText("dTuer", current.adresse.tuernummer);
    setText("dPlz", current.adresse.plz);
    setText("dOrt", current.adresse.ort);

    el.editBtn.disabled = false;
  }

  function parseProzent(val) {
    var num = parseFloat(String(val || "0").replace(",", ".").replace("%", "").trim());
    if (isNaN(num)) { return 0; }
    return Math.max(0, Math.min(100, num));
  }

  function addEl(parent, tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) { node.className = cls; }
    if (text !== undefined && text !== null) { node.textContent = text; }
    parent.appendChild(node);
    return node;
  }

  function zeigeBericht(row) {
    if (!el.berichtSection || !el.berichtText || !el.berichtBox) { return; }

    el.berichtBox.textContent = "";
    if (el.berichtKurse) { el.berichtKurse.textContent = ""; }

    if (!row) {
      if (el.berichtMeta) { el.berichtMeta.textContent = ""; }
      el.berichtText.hidden = false;
      el.berichtText.textContent = "Noch kein Bericht gespeichert.";
      if (el.berichtPdfBtn) { el.berichtPdfBtn.hidden = true; }
      return;
    }

    var ts = row.aktualisiert_am || row.erstellt_am;
    var datumText = ts ? new Date(ts).toLocaleDateString("de-AT") : new Date().toLocaleDateString("de-AT");
    if (el.berichtMeta) {
      el.berichtMeta.textContent = ts ? ("Aktualisiert: " + new Date(ts).toLocaleString("de-AT")) : "";
    }

    var kiText = String(row.bericht || "").trim();
    var interessen = row.interessen && typeof row.interessen === "object" ? row.interessen : {};
    var kurse = Array.isArray(row.kurse) ? row.kurse : [];

    if (!kiText && Object.keys(interessen).length === 0 && kurse.length === 0) {
      el.berichtText.hidden = false;
      el.berichtText.textContent = "Noch kein Bericht gespeichert.";
      if (el.berichtPdfBtn) { el.berichtPdfBtn.hidden = true; }
      return;
    }

    el.berichtText.hidden = true;

    var kopf = addEl(el.berichtBox, "div", "r-kopf");
    addEl(kopf, "div", "r-name-gross", "Persönlicher Bildungsbericht");
    addEl(kopf, "div", "", "MATE · " + datumText);

    var intKeys = Object.keys(interessen);
    if (intKeys.length > 0) {
      addEl(el.berichtBox, "div", "r-titel", "Deine Interessen");
      intKeys.forEach(function (name) {
        var pct = parseProzent(interessen[name]);
        var zeile = addEl(el.berichtBox, "div", "r-zeile");
        addEl(zeile, "div", "r-name", name);
        var spur = addEl(zeile, "div", "r-spur");
        var balken = addEl(spur, "div", "r-balken");
        balken.style.width = pct + "%";
        addEl(zeile, "div", "r-wert", Math.round(pct) + " %");
      });
    }

    if (kurse.length > 0) {
      addEl(el.berichtBox, "div", "r-titel", "Empfohlene Kurse");
      var reihe = addEl(el.berichtBox, "div", "r-reihe");
      kurse.slice(0, 3).forEach(function (k) {
        var titel = typeof k === "string" ? k : (k.titel || k.name || "");
        var pct = parseProzent(k && k.match);
        var karte = addEl(reihe, "div", "r-karte");
        var kreis = addEl(karte, "div", "r-kreis");
        kreis.style.background = "conic-gradient(#B3072C " + pct + "%, #DAEDFB 0)";
        addEl(kreis, "div", "r-mitte", Math.round(pct) + "%");
        addEl(karte, "div", "", titel);
      });
    }

    var zeilen = kiText
      .replace(/([^\n])\s*#/g, "$1\n#")
      .replace(/[*#]/g, "")
      .split("\n");
    var kasten = null;
    var jobListe = null;

    zeilen.forEach(function (rawLine) {
      var text = rawLine.trim();
      if (!text || text === "---") { return; }
      var kurz = text.length < 45;

      if (kurz && text.indexOf("Berufsfeld") !== -1) {
        addEl(el.berichtBox, "div", "r-titel", "Mögliche Berufsfelder");
        jobListe = addEl(el.berichtBox, "div", "");
        kasten = null;
      } else if (kurz && (text.indexOf("Stärken") !== -1 || text.indexOf("Empfehlung") !== -1)) {
        jobListe = null;
        addEl(el.berichtBox, "div", "r-titel", text.replace(/^[\d. ]+/, "").replace(/:$/, ""));
        kasten = addEl(el.berichtBox, "div", "r-text", "");
      } else if (jobListe !== null) {
        text.split("•").forEach(function (j) {
          var job = j.replace(/^[-\d. ]+/, "").trim();
          if (job) { addEl(jobListe, "div", "r-job", job); }
        });
      } else if (!kasten) {
        kasten = addEl(el.berichtBox, "div", "r-text", text);
      } else {
        kasten.textContent += (kasten.textContent ? "\n" : "") + text;
      }
    });

    addEl(
      el.berichtBox,
      "div",
      "r-fuss",
      "Dieser persönliche Bericht wurde mithilfe unserer KI anhand deiner Antworten erstellt. Die Berufsfelder sind Vorschläge."
    );

    if (el.berichtPdfBtn) { el.berichtPdfBtn.hidden = false; }
  }

  /* ---------- Bearbeiten ---------- */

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
    $("eDoor").value = a.tuernummer || "";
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
    Array.prototype.forEach.call(el.menus, function (m) {
      if (m === el.berichtSection) {
        if (on) { m.hidden = true; }
        return;
      }
      m.hidden = on;
    });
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
    if (!HOUSE_RE.test(val("eNumber"))) { fail("eNumber", "Bitte gib eine gültige Hausnummer ein."); }
    if (val("eDoor") && !HOUSE_RE.test(val("eDoor"))) { fail("eDoor", "Bitte gib eine gültige Türnummer ein."); }
    if (!PLZ_RE.test(val("ePlz"))) { fail("ePlz", "Bitte 4 Ziffern."); }
    if (!CITY_RE.test(val("eCity"))) { fail("eCity", "Bitte gib einen gültigen Ort ein."); }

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
        p_ort: val("eCity"),
        p_tuernummer: val("eDoor") || null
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

    if (el.berichtLink && el.berichtSection) {
      el.berichtLink.addEventListener("click", function (e) {
        e.preventDefault();
        el.berichtSection.hidden = !el.berichtSection.hidden;
        if (!el.berichtSection.hidden && el.berichtSection.scrollIntoView) {
          el.berichtSection.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      });
    }

    if (el.berichtPdfBtn && el.berichtBox) {
      el.berichtPdfBtn.addEventListener("click", function () {
        var kopie = el.berichtBox.cloneNode(true);
        kopie.id = "druck";
        document.body.appendChild(kopie);
        window.onafterprint = function () {
          kopie.remove();
        };
        window.print();
      });
    }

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

      try {
        var berichtRow = await ladeKundenbericht(kunde.k_id);
        zeigeBericht(berichtRow);
      } catch (berichtErr) {
        console.error("Bericht konnte nicht geladen werden:", berichtErr);
      }
    } catch (err) {
      console.error(err);
      el.name.textContent = "Mein Profil";
      showError("Deine Daten konnten nicht geladen werden. Bitte versuche es später noch einmal.");
    }
  }

  init();
})();