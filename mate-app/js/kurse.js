//GILT FÜR KURSE.HTML und KURS.HTML


(function () {
  "use strict";

  var client = (typeof supabaseClient !== "undefined") ? supabaseClient : null;
  var KURS_FELDER = "*";   /* alle Spalten: fehlt eine (z. B. ort), geht die Seite trotzdem */

  function $(id) { return document.getElementById(id); }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (text !== undefined) { e.textContent = text; }
    return e;
  }

  function icon(classes) {
    var i = document.createElement("i");
    i.className = classes;
    return i;
  }

  function fehler(text) {
    $("kursHint").hidden = true;
    $("kursMessage").textContent = text;
    $("kursMessage").hidden = false;
  }

  /* ---------- Formatierung ---------- */

  /* "2027-03-07" -> "07.03.2027";  "2027-03-07T11:00:00" -> "07.03.2027, 11:00 Uhr" */
  function datum(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(String(v || ""));
    if (!m) { return "–"; }
    var text = m[3] + "." + m[2] + "." + m[1];
    if (m[4] !== undefined && !(m[4] === "00" && m[5] === "00")) { text += ", " + m[4] + ":" + m[5] + " Uhr"; }
    return text;
  }

  function preis(v) {
    if (v === null || v === undefined || v === "" || isNaN(Number(v))) { return "–"; }
    return Number(v).toLocaleString("de-AT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
  }

  function zahl(v) { return (v === null || v === undefined || v === "") ? "–" : String(v); }
  function text(v) { return (v === null || v === undefined || String(v).trim() === "") ? "–" : String(v); }

  /* ---------- Daten ---------- */

  async function ladeBereiche() {
    var r = await client.from("Bereich").select("bereich_id, name");
    if (r.error) { throw r.error; }
    var map = {};
    (r.data || []).forEach(function (b) { map[b.bereich_id] = b.name; });
    return map;
  }
    /* ---------- Liste ---------- */

  function karte(k, bereiche) {
    var card = el("a", "kurs-card");
    card.href = "kurs.html?id=" + encodeURIComponent(k.kurs_id);

    var top = el("div", "kurs-top");
    var tag = bereiche[k.bereich_id];
    top.appendChild(tag ? el("span", "kurs-tag", tag) : el("span"));
    top.appendChild(el("span", "kurs-preis", preis(k.preis)));

    var titel = el("div", "kurs-titel-zeile");
    titel.append(el("h4", "kurs-titel", text(k.name)), icon("fa-solid fa-chevron-right kurs-pfeil"));

    var desc = el("p", "kurs-text", k.beschreibung || "");

    var ort = el("div", "kurs-meta");
    var o = el("span", "kurs-ort");
    o.append(icon("fa-solid fa-location-dot"), document.createTextNode(" " + text(k.ort)));
    ort.append(o, el("span", "kurs-einheiten", zahl(k.einheiten) + (Number(k.einheiten) === 1 ? " Einheit" : " Einheiten")));

    var zeiten = el("div", "kurs-zeiten");
    [["Beginn", k.beginn], ["Ende", k.ende]].forEach(function (z) {
      var box = el("div");
      box.append(el("span", "kurs-label", z[0]), el("strong", "kurs-wert", datum(z[1])));
      zeiten.appendChild(box);
    });

    card.append(top, titel, desc, ort, zeiten);
    return card;
  }
    /* ----- Filter & Sortieren ----- */

  var STANDARD_SORT = "beginn-auf";
  var SORTIERUNGEN = [
    { id: "beginn-auf", label: "Beginn aufsteigend" },
    { id: "beginn-ab", label: "Beginn absteigend" },
    { id: "preis-auf", label: "Preis aufsteigend" },
    { id: "preis-ab", label: "Preis absteigend" },
    { id: "name-auf", label: "Name A–Z" }
  ];
  var GRUPPEN = ["bereich", "ort", "preis", "beginn"];   /* Reihenfolge im Fenster */
  var CHIP_GRUPPEN = ["bereich", "ort", "beginn"];       /* hier kann man mehrere gleichzeitig wählen */
  var GRUPPEN_TITEL = { bereich: "Bereich", ort: "Ort", preis: "Preis", beginn: "Kursbeginn" };
  var MONATE = ["Jänner", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  var SPEICHER = "mate_kurse_ansicht2";

  var alle = [];
  var bereiche = {};
  var optionen = {};
  var preisGrenzen = { min: 0, max: 0 };   /* kleinster / größter Preis aller Kurse (ganze Euro) */
  var preisUi = null;
  var zustand = { filter: { bereich: [], ort: [], beginn: [] }, preis: { min: null, max: null }, sort: STANDARD_SORT };
  var letzterFokus = null;

  function preisZahl(v) {
    if (v === null || v === undefined || v === "") { return NaN; }
    return Number(v);
  }

  function euro(n) { return Number(n).toLocaleString("de-AT") + " €"; }

  /* "Messe Graz · Raum C1" -> "Messe Graz" (Filter nach dem Messeort, nicht nach dem Raum) */
  function ortHaupt(v) {
    return String(v || "").split(/\s[·|–\-]\s|,/)[0].trim();
  }

  /* Welchen Wert hat ein Kurs in einer Filter-Gruppe? ("" = keinen) */
  var WERT = {
    bereich: function (k) { return (k.bereich_id === null || k.bereich_id === undefined) ? "" : String(k.bereich_id); },
    ort: function (k) { return ortHaupt(k.ort); },
    beginn: function (k) {
      var m = /^(\d{4}-\d{2})/.exec(String(k.beginn || ""));
      return m ? m[1] : "";
    }
  };

  function optionLabel(gruppe, id) {
    if (gruppe === "bereich") { return bereiche[id] || id; }
    if (gruppe === "beginn") { return MONATE[Number(id.slice(5, 7)) - 1] + " " + id.slice(0, 4); }
    return id;
  }

  /* Filter-Optionen kommen aus den echten Daten */
  function baueOptionen() {
    CHIP_GRUPPEN.forEach(function (g) {
      var ids = [];
      alle.forEach(function (k) {
        var w = WERT[g](k);
        if (w && ids.indexOf(w) === -1) { ids.push(w); }
      });
      if (g === "bereich") {   /* alle Bereiche aus der Datenbank, auch ohne Kurse */
        Object.keys(bereiche).forEach(function (id) { if (ids.indexOf(id) === -1) { ids.push(id); } });
      }
      if (g === "beginn") {
        ids.sort();
      } else {
        ids.sort(function (a, b) { return optionLabel(g, a).localeCompare(optionLabel(g, b), "de"); });
      }
      optionen[g] = ids.map(function (id) { return { id: id, label: optionLabel(g, id) }; });
    });

    var preise = alle.map(function (k) { return preisZahl(k.preis); }).filter(function (p) { return !isNaN(p); });
    preisGrenzen = preise.length
      ? { min: Math.floor(Math.min.apply(null, preise)), max: Math.ceil(Math.max.apply(null, preise)) }
      : { min: 0, max: 0 };
  }

  function vergleiche(a, b, feld) {
    var x = a[feld], y = b[feld];
    var xLeer = (x === null || x === undefined || x === "");
    var yLeer = (y === null || y === undefined || y === "");
    if (xLeer || yLeer) { return xLeer === yLeer ? 0 : (xLeer ? 1 : -1); }   /* Leere immer zuletzt */
    return x < y ? -1 : (x > y ? 1 : 0);
  }

  function sortiere(liste) {
    var s = zustand.sort;
    var richtung = /-ab$/.test(s) ? -1 : 1;
    var feld = s.split("-")[0];
    return liste.slice().sort(function (a, b) {
      var r;
      if (feld === "name") {
        r = text(a.name).localeCompare(text(b.name), "de", { sensitivity: "base" });
      } else if (feld === "preis") {
        var pa = preisZahl(a.preis), pb = preisZahl(b.preis);
        if (isNaN(pa) || isNaN(pb)) { return (isNaN(pa) ? 1 : 0) - (isNaN(pb) ? 1 : 0); }
        r = (pa - pb) * richtung;
      } else {
        var xa = a.beginn, xb = b.beginn;
        if (!xa || !xb) { return (xa ? 0 : 1) - (xb ? 0 : 1); }
        r = vergleiche(a, b, "beginn") * richtung;
      }
      return r || text(a.name).localeCompare(text(b.name), "de", { sensitivity: "base" });
    });
  }

  /* ----- Preis-Filter (Schieberegler) ----- */

  function preisAktiv() { return zustand.preis.min !== null || zustand.preis.max !== null; }
  function preisMin() { return zustand.preis.min === null ? preisGrenzen.min : zustand.preis.min; }
  function preisMax() { return zustand.preis.max === null ? preisGrenzen.max : zustand.preis.max; }

  /* null = keine Grenze. Werte außerhalb der Preise der Kurse werden zurechtgerückt. */
  function setzePreis(min, max) {
    function ganz(v) { return (typeof v === "number" && isFinite(v)) ? Math.round(v) : null; }
    min = ganz(min);
    max = ganz(max);
    if (min !== null) { min = Math.max(min, preisGrenzen.min); }
    if (max !== null) { max = Math.min(max, preisGrenzen.max); }
    if (min !== null && max !== null && min > max) { min = max; }
    if (min !== null && min <= preisGrenzen.min) { min = null; }
    if (max !== null && max >= preisGrenzen.max) { max = null; }
    zustand.preis = { min: min, max: max };
  }

  function preisText() {
    var p = zustand.preis;
    if (p.max === 0) { return "Kostenlos"; }
    if (p.min === 1 && p.max === null) { return "Kostenpflichtig"; }
    if (p.min !== null && p.max !== null) { return euro(p.min) + " – " + euro(p.max); }
    return p.min !== null ? "ab " + euro(p.min) : "bis " + euro(p.max);
  }

  function gefiltert() {
    return alle.filter(function (k) {
      var ok = CHIP_GRUPPEN.every(function (g) {
        var w = zustand.filter[g];
        return !w.length || w.indexOf(WERT[g](k)) !== -1;
      });
      if (!ok) { return false; }
      if (!preisAktiv()) { return true; }
      var p = preisZahl(k.preis);
      if (isNaN(p)) { return false; }
      return (zustand.preis.min === null || p >= zustand.preis.min) && (zustand.preis.max === null || p <= zustand.preis.max);
    });
  }

  /* Texte für die blaue Leiste: pro Gruppe einer, mehrere Werte einer Gruppe mit Komma */
  function filterTexte() {
    var teile = [];
    GRUPPEN.forEach(function (g) {
      if (g === "preis") {
        if (preisAktiv()) { teile.push(preisText()); }
      } else if (zustand.filter[g].length) {
        teile.push(zustand.filter[g].map(function (id) { return optionLabel(g, id); }).join(", "));
      }
    });
    return teile;
  }

  function anzahlFilter() {
    return CHIP_GRUPPEN.reduce(function (n, g) { return n + zustand.filter[g].length; }, 0) + (preisAktiv() ? 1 : 0);
  }

  function speichern() {
    try { sessionStorage.setItem(SPEICHER, JSON.stringify(zustand)); } catch (e) { /* egal */ }
  }

  /* Die letzte Auswahl bleibt erhalten, wenn man in einen Kurs geht und zurückkommt */
  function laden() {
    try {
      var s = JSON.parse(sessionStorage.getItem(SPEICHER) || "null");
      if (!s) { return; }
      CHIP_GRUPPEN.forEach(function (g) {
        var a = (s.filter && Array.isArray(s.filter[g])) ? s.filter[g] : [];
        zustand.filter[g] = a.filter(function (id) { return optionen[g].some(function (o) { return o.id === id; }); });
      });
      if (s.preis) { setzePreis(s.preis.min, s.preis.max); }
      if (SORTIERUNGEN.some(function (o) { return o.id === s.sort; })) { zustand.sort = s.sort; }
    } catch (e) { /* egal */ }
  }

  function istGewaehlt(g, id) {
    if (g === "preis") {
      var p = zustand.preis;
      if (id === "") { return !preisAktiv(); }
      if (id === "gratis") { return p.max === 0 && p.min === null; }
      return p.min === 1 && p.max === null;
    }
    var w = zustand.filter[g];
    return id === "" ? w.length === 0 : w.indexOf(id) !== -1;
  }

  function preisAnzeigen() {
    var u = preisUi;
    if (!u) { return; }
    var mn = preisMin(), mx = preisMax();
    var span = Math.max(1, preisGrenzen.max - preisGrenzen.min);
    u.rMin.value = mn; u.rMax.value = mx;
    u.fMin.value = mn; u.fMax.value = mx;
    u.fuell.style.left = ((mn - preisGrenzen.min) / span * 100) + "%";
    u.fuell.style.right = ((preisGrenzen.max - mx) / span * 100) + "%";
    /* liegen beide Regler am rechten Ende, muss der linke oben liegen, sonst kommt man nicht dran */
    u.rMin.style.zIndex = (mn - preisGrenzen.min) > span / 2 ? 4 : 2;
    u.rMax.style.zIndex = 3;
  }

  function zeichne() {
    var sichtbar = sortiere(gefiltert());
    var list = $("kursList");
    list.textContent = "";
    sichtbar.forEach(function (k) { list.appendChild(karte(k, bereiche)); });

    var teile = filterTexte();
    $("kursAktiv").hidden = !teile.length;
    $("kursAktivText").textContent = teile.join(" · ");

    var anzahl = anzahlFilter();
    var badge = $("filterBadge");
    badge.hidden = !anzahl;
    badge.textContent = anzahl;
    $("btnFilter").classList.toggle("aktiv", anzahl > 0);
    $("btnSort").classList.toggle("aktiv", zustand.sort !== STANDARD_SORT);

    var n = sichtbar.length;
    var count = $("kursCount");
    count.textContent = (n === alle.length) ? (n + (n === 1 ? " Kurs" : " Kurse")) : (n + " von " + alle.length + " Kursen");
    count.hidden = false;
    $("kursKeine").hidden = n > 0;

    /* Auswahl in den Fenstern markieren */
    Array.prototype.forEach.call(document.querySelectorAll(".chip"), function (c) {
      var an = istGewaehlt(c.dataset.gruppe, c.dataset.id);
      c.classList.toggle("gewaehlt", an);
      c.setAttribute("aria-pressed", an ? "true" : "false");
    });
    Array.prototype.forEach.call(document.querySelectorAll(".sort-option"), function (o) {
      var an = zustand.sort === o.dataset.id;
      o.classList.toggle("gewaehlt", an);
      o.setAttribute("aria-checked", an ? "true" : "false");
    });
    preisAnzeigen();
    speichern();
  }

  function filterZuruecksetzen() {
    zustand.filter = { bereich: [], ort: [], beginn: [] };
    zustand.preis = { min: null, max: null };
    zeichne();
  }

  /* ----- Fenster (Bottom-Sheets) ----- */

  function chip(gruppe, id, label) {
    var b = el("button", "chip", label);
    b.type = "button";
    b.dataset.gruppe = gruppe;
    b.dataset.id = id;
    b.addEventListener("click", function () {
      if (gruppe === "preis") {
        /* Voreinstellungen: Alle / Kostenlos / Kostenpflichtig (nochmal tippen = wieder Alle) */
        if (id === "" || istGewaehlt("preis", id)) { setzePreis(null, null); }
        else if (id === "gratis") { setzePreis(null, 0); }
        else { setzePreis(1, null); }
      } else {
        /* Mehrfachauswahl: tippen schaltet an/aus, "Alle" löscht die Gruppe */
        var w = zustand.filter[gruppe];
        if (id === "") { zustand.filter[gruppe] = []; }
        else if (w.indexOf(id) === -1) { w.push(id); }
        else { w.splice(w.indexOf(id), 1); }
      }
      zeichne();
    });
    return b;
  }

  function chipGruppe(g) {
    var sec = el("div", "sheet-gruppe");
    sec.appendChild(el("h4", "", GRUPPEN_TITEL[g]));
    var reihe = el("div", "chips");
    reihe.appendChild(chip(g, "", "Alle"));
    optionen[g].forEach(function (o) { reihe.appendChild(chip(g, o.id, o.label)); });
    sec.appendChild(reihe);
    return sec;
  }

  function rangeInput(klasse, label) {
    var i = document.createElement("input");
    i.type = "range";
    i.className = "range-input " + klasse;
    i.min = preisGrenzen.min;
    i.max = preisGrenzen.max;
    i.step = 1;
    i.setAttribute("aria-label", label);
    return i;
  }

  function zahlFeld(label) {
    var wrap = el("label", "preis-feld");
    var inp = document.createElement("input");
    inp.type = "number";
    inp.inputMode = "numeric";
    inp.min = preisGrenzen.min;
    inp.max = preisGrenzen.max;
    inp.step = 1;
    wrap.append(el("span", "", label), inp, el("em", "", "€"));
    return { wrap: wrap, input: inp };
  }

  function preisGruppe() {
    var sec = el("div", "sheet-gruppe");
    sec.appendChild(el("h4", "", GRUPPEN_TITEL.preis));

    /* Kostenlos / Kostenpflichtig nur, wenn es beides gibt */
    var gratis = alle.some(function (k) { return preisZahl(k.preis) === 0; });
    var bezahlt = alle.some(function (k) { return preisZahl(k.preis) > 0; });
    if (gratis && bezahlt) {
      var reihe = el("div", "chips");
      reihe.append(chip("preis", "", "Alle"), chip("preis", "gratis", "Kostenlos"), chip("preis", "bezahlt", "Kostenpflichtig"));
      sec.appendChild(reihe);
    }

    var box = el("div", "preis-box");
    var grenzen = el("div", "preis-grenzen");
    grenzen.append(el("span", "", euro(preisGrenzen.min)), el("span", "", euro(preisGrenzen.max)));

    var range = el("div", "range");
    var spur = el("div", "range-spur");
    var fuell = el("div", "range-fuell");
    spur.appendChild(fuell);
    var rMin = rangeInput("range-min", "Mindestpreis");
    var rMax = rangeInput("range-max", "Höchstpreis");
    range.append(spur, rMin, rMax);

    var felder = el("div", "preis-felder");
    var fMin = zahlFeld("Mindestpreis"), fMax = zahlFeld("Höchstpreis");
    felder.append(fMin.wrap, fMax.wrap);
    box.append(grenzen, range, felder);
    sec.appendChild(box);

    preisUi = { rMin: rMin, rMax: rMax, fMin: fMin.input, fMax: fMax.input, fuell: fuell };

    /* Regler ziehen: der linke darf nicht über den rechten, und umgekehrt */
    rMin.addEventListener("input", function () { setzePreis(Math.min(Number(rMin.value), preisMax()), zustand.preis.max); zeichne(); });
    rMax.addEventListener("input", function () { setzePreis(zustand.preis.min, Math.max(Number(rMax.value), preisMin())); zeichne(); });

    /* Zahlen tippen: übernommen wird beim Verlassen des Feldes bzw. mit Enter */
    function feldWert(inp, leer) {
      var t = String(inp.value).trim();
      var v = t === "" ? leer : Number(t);
      return isNaN(v) ? leer : v;
    }
    fMin.input.addEventListener("change", function () {
      var v = Math.min(Math.max(feldWert(fMin.input, preisGrenzen.min), preisGrenzen.min), preisMax());
      setzePreis(v, zustand.preis.max); zeichne();
    });
    fMax.input.addEventListener("change", function () {
      var v = Math.max(Math.min(feldWert(fMax.input, preisGrenzen.max), preisGrenzen.max), preisMin());
      setzePreis(zustand.preis.min, v); zeichne();
    });
    return sec;
  }

  function baueFenster() {
    var box = $("filterGruppen");
    GRUPPEN.forEach(function (g) {
      if (g === "preis") {
        /* ohne unterschiedliche Preise gibt es nichts zu verschieben */
        if (preisGrenzen.max > preisGrenzen.min) { box.appendChild(preisGruppe()); }
      } else if (optionen[g].length >= 2) {   /* ein einziger Wert zum Filtern bringt nichts */
        box.appendChild(chipGruppe(g));
      }
    });

    var sl = $("sortListe");
    SORTIERUNGEN.forEach(function (s) {
      var b = el("button", "sort-option");
      b.type = "button";
      b.setAttribute("role", "radio");
      b.dataset.id = s.id;
      b.append(el("span", "sort-kreis"), document.createTextNode(s.label));
      b.addEventListener("click", function () {
        zustand.sort = s.id;
        zeichne();
        setTimeout(schliesse, 180);   /* kurz sichtbar lassen, dass der Kreis gefüllt ist */
      });
      sl.appendChild(b);
    });
  }

  function oeffne(sheetId) {
    letzterFokus = document.activeElement;
    $("sheetOverlay").hidden = false;
    $("sheetFilter").hidden = sheetId !== "sheetFilter";
    $("sheetSort").hidden = sheetId !== "sheetSort";
    var btn = $(sheetId).querySelector(".sheet-close");
    if (btn) { btn.focus(); }
  }

  function schliesse() {
    if ($("sheetOverlay").hidden) { return; }
    $("sheetOverlay").hidden = true;
    $("sheetFilter").hidden = true;
    $("sheetSort").hidden = true;
    if (letzterFokus && letzterFokus.focus) { letzterFokus.focus(); }
  }

  function verbinde() {
    $("btnFilter").addEventListener("click", function () { oeffne("sheetFilter"); });
    $("btnSort").addEventListener("click", function () { oeffne("sheetSort"); });
    Array.prototype.forEach.call(document.querySelectorAll("[data-close]"), function (b) { b.addEventListener("click", schliesse); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") { schliesse(); } });
    $("filterReset").addEventListener("click", filterZuruecksetzen);
    $("aktivReset").addEventListener("click", filterZuruecksetzen);
    $("keineReset").addEventListener("click", filterZuruecksetzen);
  }

  async function liste() {
    try {
      var r = await client.from("Kurs").select(KURS_FELDER).order("beginn", { ascending: true });
      if (r.error) { throw r.error; }
      bereiche = await ladeBereiche();

      $("kursHint").hidden = true;
      alle = r.data || [];
      if (!alle.length) { $("kursEmpty").hidden = false; return; }

      baueOptionen();
      baueFenster();
      laden();
      verbinde();
      /* Gibt es nichts zum Filtern (z. B. nur ein Ort, ein Bereich, ein Preis), braucht man den Knopf nicht */
      $("btnFilter").hidden = !$("filterGruppen").children.length;
      $("btnFilter").disabled = false;
      $("btnSort").disabled = false;
      zeichne();
    } catch (err) {
      console.error(err);
      fehler("Die Kurse konnten nicht geladen werden. Bitte versuche es später noch einmal.");
    }
  }
  /* ---------- Details ---------- */

  function nichtGefunden() {
    $("kursHint").hidden = true;
    $("kursMessage").textContent = "Dieser Kurs wurde nicht gefunden.";
    $("kursMessage").hidden = false;
    $("kursBack").hidden = false;
  }

  async function details() {
    var id = new URLSearchParams(location.search).get("id");
    if (!/^\d+$/.test(id || "")) { nichtGefunden(); return; }

    try {
      var r = await client.from("Kurs").select(KURS_FELDER).eq("kurs_id", Number(id)).maybeSingle();
      if (r.error) { throw r.error; }
      if (!r.data) { nichtGefunden(); return; }
      var k = r.data;
      var bereiche = await ladeBereiche();

      document.title = "MATE - " + text(k.name);
      $("kBereich").textContent = bereiche[k.bereich_id] || "Kurs";
      $("kName").textContent = text(k.name);
      $("kBeschreibung").textContent = k.beschreibung || "";
      $("kOrt").textContent = text(k.ort);
      $("kBeginn").textContent = datum(k.beginn);
      $("kEnde").textContent = datum(k.ende);
      $("kEinheiten").textContent = zahl(k.einheiten);
      $("kPlaetze").textContent = zahl(k.plaetze_gesamt);
      $("kPreis").textContent = preis(k.preis);
      /* Die Terminseite bekommt die Kurs-ID mit (termine.html?kurs_id=3) */
      $("kBuchen").href = "termine.html?kurs_id=" + encodeURIComponent(k.kurs_id);

      $("kursHint").hidden = true;
      $("kursDetail").hidden = false;
    } catch (err) {
      console.error(err);
      fehler("Die Kurse konnten nicht geladen werden. Bitte versuche es später noch einmal. [" + (err && err.message ? err.message : err) + "]");
      $("kursBack").hidden = false;
    }
  }

  /* ---------- Start ---------- */

  if (!client) {
    fehler("Keine Verbindung zur Datenbank. Bitte Seite neu laden.");
  } else if ($("kursList")) {
    liste();
  } else if ($("kursDetail")) {
    details();
  }
})();