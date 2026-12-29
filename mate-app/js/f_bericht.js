// Persönlicher Ergebnisbericht + sessionStorage-Zustand für Tab-/Seitenwechsel.

var SUPABASE_URL = 'https://gefkobklmxykupuhdrkk.supabase.co';
var SUPABASE_KEY = 'sb_publishable_pqoreiS8SutbZepAqehp_A_QRm03fIZ';
var ZUSTAND_KEY = 'mate_kurs_finder_zustand_v1';

var ergebnisBereich = document.getElementById('ergebnis');
var leiste = neuesElement('div', '', '', ergebnisBereich);
leiste.id = 'leiste';
leiste.appendChild(document.getElementById('neu'));
var berichtKnopf = neuesElement('button', '', 'Persönlichen Bericht erstellen', leiste);
berichtKnopf.id = 'hauptknopf';
var pdfKnopf = neuesElement('button', '', 'Als PDF speichern', leiste);
pdfKnopf.hidden = true;
var berichtFeld = neuesElement('div', '', '', ergebnisBereich);
berichtFeld.id = 'bericht';
var speicherStatus = neuesElement('p', 'r-fuss', '', ergebnisBereich);
speicherStatus.id = 'speicher-status';
speicherStatus.hidden = true;

var durchlauf = 0;
var letzterErgebnis = null;
var pausiereObserver = false;

function neuesElement(art, klasse, text, eltern) {
  var el = document.createElement(art);
  el.className = klasse;
  el.textContent = text;
  eltern.appendChild(el);
  return el;
}

function setSpeicherStatus(text) {
  speicherStatus.textContent = text;
  speicherStatus.hidden = !text;
}

function getClient() {
  return (typeof supabaseClient !== 'undefined' && supabaseClient) || window.supabaseClient || null;
}

async function getSessionUserId() {
  var client = getClient();
  if (!client || !client.auth) return null;
  try {
    var s = await client.auth.getSession();
    var user = s && s.data && s.data.session ? s.data.session.user : null;
    return user ? user.id : null;
  } catch (e) {
    return null;
  }
}

function leseGespeichertenZustand() {
  try {
    var raw = sessionStorage.getItem(ZUSTAND_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function loescheGespeichertenZustand() {
  try { sessionStorage.removeItem(ZUSTAND_KEY); } catch (e) {}
}

function hatEchteNamen(map) {
  if (!map || typeof map !== 'object') return false;
  var keys = Object.keys(map);
  return keys.length > 0 && keys.some(function (k) {
    var v = String(map[k] || '').trim();
    return v !== '' && v !== String(k);
  });
}

function getKategorienMap() {
  if (typeof kategorien !== 'undefined' && kategorien && hatEchteNamen(kategorien)) return kategorien;
  if (window.kategorien && hatEchteNamen(window.kategorien)) return window.kategorien;
  var saved = leseGespeichertenZustand();
  if (saved && hatEchteNamen(saved.kategorienSnapshot)) return saved.kategorienSnapshot;
  return (typeof kategorien !== 'undefined' && kategorien) || window.kategorien || null;
}

function getKategorienKeys(interessen) {
  var map = getKategorienMap();
  var keys = map ? Object.keys(map) : [];
  Object.keys(interessen || {}).forEach(function (k) {
    if (keys.indexOf(k) === -1) keys.push(k);
  });
  return keys;
}

function bereichName(bereich) {
  var map = getKategorienMap();
  return (map && Object.prototype.hasOwnProperty.call(map, bereich) && map[bereich])
    ? map[bereich]
    : String(bereich);
}

async function schreibeZustand(patch) {
  var userId = await getSessionUserId();
  var aktuell = leseGespeichertenZustand() || {};
  if (aktuell.userId && userId && aktuell.userId !== userId) aktuell = {};

  var map = getKategorienMap();
  var snap = null;
  if (map && hatEchteNamen(map)) {
    snap = {};
    Object.keys(map).forEach(function (k) { snap[k] = map[k]; });
  }

  var neu = Object.assign({}, aktuell, patch, {
    userId: userId || null,
    kategorienSnapshot: snap || (hatEchteNamen(aktuell.kategorienSnapshot) ? aktuell.kategorienSnapshot : null),
    gespeichertAm: Date.now()
  });
  try { sessionStorage.setItem(ZUSTAND_KEY, JSON.stringify(neu)); } catch (e) {}
}

function baueKursUrl(kurs) {
  var id = kurs && (kurs.kurs_id ?? kurs.id);
  if (id !== undefined && id !== null && String(id) !== '') return 'kurs.html?id=' + encodeURIComponent(id);
  var titel = kurs && kurs.titel ? String(kurs.titel).trim() : '';
  return titel ? 'kurs.html?name=' + encodeURIComponent(titel) : 'kurse.html';
}

function farbeFuerMatch(prozent) {
  if (typeof matchFarbe === 'function') return matchFarbe(prozent);
  if (prozent >= 70) return '#00b81f';
  if (prozent >= 40) return '#f5b800';
  return '#e60023';
}

function macheKursLink(url, klasse, kinder) {
  var link = document.createElement('a');
  link.href = url;
  link.className = klasse || 'kurs';
  link.style.cssText = 'position:relative;display:block;text-decoration:none;color:inherit;cursor:pointer;';
  kinder.forEach(function (node) { link.appendChild(node); });

  var pfeil = document.createElement('span');
  pfeil.className = 'kurs-match-pfeil';
  pfeil.textContent = '→';
  pfeil.setAttribute('aria-hidden', 'true');
  pfeil.style.cssText = 'position:absolute;top:12px;right:14px;color:#003770;font-weight:700;';
  link.appendChild(pfeil);
  return link;
}

function zeichneProfil(interessen) {
  var profil = document.getElementById('profil');
  if (!profil || !interessen || typeof interessen !== 'object') return;
  profil.textContent = '';

  getKategorienKeys(interessen).forEach(function (bereich) {
    var wert = Number(interessen[bereich] || 0);
    var zeile = document.createElement('p');
    zeile.textContent = bereichName(bereich) + ': ' + wert + ' %';
    var balken = document.createElement('progress');
    balken.max = 100;
    balken.value = wert;
    profil.append(zeile, balken);
  });
}

function zeichneErgebnisKurse(kurseListe) {
  var container = document.getElementById('kurse');
  if (!container || !Array.isArray(kurseListe)) return;
  container.textContent = '';

  kurseListe.forEach(function (kurs) {
    var nodes = [];
    var h3 = document.createElement('h3');
    h3.textContent = kurs.titel || '';
    nodes.push(h3);

    var match = document.createElement('p');
    match.className = 'prozent';
    match.textContent = (kurs.match || 0) + ' % Match';
    match.style.color = farbeFuerMatch(kurs.match || 0);
    nodes.push(match);

    if (Array.isArray(kurs.bereiche) && kurs.bereiche.length) {
      var namen = kurs.bereiche.map(bereichName);
      var p = document.createElement('p');
      p.textContent = 'Passt zu deinem Interesse an ' + namen.join(' und ') + '.';
      nodes.push(p);
    }
    container.appendChild(macheKursLink(baueKursUrl(kurs), 'kurs', nodes));
  });
}

function verlinkeErgebnisKurse() {
  var container = document.getElementById('kurse');
  if (!container) return;
  var ergebnis = (typeof berechneMatch === 'function' && typeof antworten !== 'undefined' && antworten.length)
    ? berechneMatch(antworten)
    : letzterErgebnis;
  var matchKurse = (ergebnis && ergebnis.kurse) || [];

  Array.prototype.slice.call(container.children).forEach(function (karte, i) {
    if (karte.tagName === 'A') return;
    var kursObj = matchKurse[i] || {};
    var titelEl = karte.querySelector('h3, h4, strong, .kurs-titel');
    var url = baueKursUrl({ kurs_id: kursObj.kurs_id, id: kursObj.id, titel: titelEl ? titelEl.textContent.trim() : kursObj.titel });
    karte.replaceWith(macheKursLink(url, karte.className, Array.prototype.slice.call(karte.childNodes)));
  });
}

var kurseBox = document.getElementById('kurse');
if (kurseBox && typeof MutationObserver !== 'undefined') {
  new MutationObserver(function () {
    if (pausiereObserver) return;
    verlinkeErgebnisKurse();
    if (typeof berechneMatch === 'function' && typeof antworten !== 'undefined' && antworten.length) {
      var akt = berechneMatch(antworten);
      if (akt && akt.kurse && akt.kurse.length) {
        letzterErgebnis = akt;
        schreibeZustand({ antworten: antworten, ergebnis: akt });
      }
    }
  }).observe(kurseBox, { childList: true });
}

function zeigeBericht(ergebnis, kiText) {
  berichtFeld.textContent = '';
  var kopf = neuesElement('div', 'r-kopf', '', berichtFeld);
  neuesElement('div', 'r-name-gross', 'Persönlicher Bildungsbericht', kopf);
  neuesElement('div', '', 'MATE · ' + new Date().toLocaleDateString('de-AT'), kopf);

  neuesElement('div', 'r-titel', 'Deine Interessen', berichtFeld);
  getKategorienKeys(ergebnis.interessen).forEach(function (bereich) {
    var wert = (ergebnis.interessen && ergebnis.interessen[bereich]) || 0;
    var zeile = neuesElement('div', 'r-zeile', '', berichtFeld);
    neuesElement('div', 'r-name', bereichName(bereich), zeile);
    var spur = neuesElement('div', 'r-spur', '', zeile);
    neuesElement('div', 'r-balken', '', spur).style.width = wert + '%';
    neuesElement('div', 'r-wert', wert + ' %', zeile);
  });

  neuesElement('div', 'r-titel', 'Empfohlene Kurse', berichtFeld);
  var reihe = neuesElement('div', 'r-reihe', '', berichtFeld);
  (ergebnis.kurse || []).forEach(function (kurs) {
    var karte = neuesElement('a', 'r-karte', '', reihe);
    karte.href = baueKursUrl(kurs);
    karte.style.cssText = 'text-decoration:none;color:inherit;';
    var kreis = neuesElement('div', 'r-kreis', '', karte);
    kreis.style.background = 'conic-gradient(#B3072C ' + kurs.match + '%, #DAEDFB 0)';
    neuesElement('div', 'r-mitte', kurs.match + '%', kreis);
    neuesElement('div', '', kurs.titel, karte);
  });

  var kasten = null;
  var jobListe = null;
  String(kiText || '').replace(/[*#]/g, '').split('\n').forEach(function (raw) {
    var text = raw.trim();
    if (!text || text === '---') return;
    var kurz = text.length < 45;
    if (kurz && text.indexOf('Berufsfeld') !== -1) {
      neuesElement('div', 'r-titel', 'Mögliche Berufsfelder', berichtFeld);
      jobListe = neuesElement('div', '', '', berichtFeld);
    } else if (kurz && (text.indexOf('Stärken') !== -1 || text.indexOf('Empfehlung') !== -1)) {
      jobListe = null;
      neuesElement('div', 'r-titel', text.replace(/^[\d. ]+/, '').replace(':', ''), berichtFeld);
      kasten = neuesElement('div', 'r-text', '', berichtFeld);
    } else if (jobListe !== null) {
      text.split('•').forEach(function (j) {
        var job = j.replace(/^[-\d. ]+/, '').trim();
        if (job) neuesElement('div', 'r-job', job, jobListe);
      });
    } else if (!kasten) {
      kasten = neuesElement('div', 'r-text', text, berichtFeld);
    } else {
      kasten.textContent += '\n' + text;
    }
  });

  neuesElement('div', 'r-fuss', 'Dieser persönliche Bericht wurde mithilfe unserer KI anhand deiner Antworten erstellt. Die Berufsfelder sind Vorschläge.', berichtFeld);
}

function speichereAmAccount(interessen, kurse, berichtText, meinDurchlauf) {
  if (!window.MateBericht || typeof window.MateBericht.speichern !== 'function') return;
  setSpeicherStatus('Bericht wird in deinem Account gespeichert …');
  window.MateBericht.speichern({ interessen: interessen, kurse: kurse, bericht: berichtText })
    .then(function (res) {
      if (meinDurchlauf !== durchlauf) return;
      setSpeicherStatus(res && res.saved ? 'In deinem Account gespeichert / aktualisiert.' : 'Nicht eingeloggt – Bericht wurde nicht dauerhaft gespeichert.');
      schreibeZustand({ speicherStatus: speicherStatus.textContent });
    })
    .catch(function () {
      if (meinDurchlauf !== durchlauf) return;
      setSpeicherStatus('Speichern im Account fehlgeschlagen.');
    });
}

function erstelleBericht() {
  var ergebnis = (typeof berechneMatch === 'function' && typeof antworten !== 'undefined' && antworten.length)
    ? berechneMatch(antworten)
    : letzterErgebnis;
  if (!ergebnis) return;

  var meinDurchlauf = durchlauf;
  var interessen = {};
  getKategorienKeys(ergebnis.interessen).forEach(function (b) {
    interessen[bereichName(b)] = ergebnis.interessen[b] + ' %';
  });
  var meineKurse = (ergebnis.kurse || []).map(function (k) {
    return { kurs_id: k.kurs_id || null, titel: k.titel, match: k.match + ' %' };
  });

  berichtKnopf.disabled = true;
  pdfKnopf.hidden = true;
  setSpeicherStatus('');
  berichtFeld.textContent = 'Dein Bericht wird erstellt …';

  fetch(SUPABASE_URL + '/functions/v1/report-generieren', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY },
    body: JSON.stringify({ interessen: interessen, kurse: meineKurse })
  })
    .then(function (r) { return r.json(); })
    .then(function (daten) {
      if (meinDurchlauf !== durchlauf) return;
      berichtKnopf.disabled = false;
      if (daten.bericht) {
        zeigeBericht(ergebnis, daten.bericht);
        pdfKnopf.hidden = false;
        schreibeZustand({ ergebnis: ergebnis, kiText: daten.bericht, pdfSichtbar: true });
        speichereAmAccount(interessen, meineKurse, daten.bericht, meinDurchlauf);
      } else {
        berichtFeld.textContent = daten.error || 'Der Bericht konnte nicht erstellt werden.';
      }
    })
    .catch(function () {
      if (meinDurchlauf !== durchlauf) return;
      berichtKnopf.disabled = false;
      berichtFeld.textContent = 'Keine Verbindung. Bitte versuche es noch einmal.';
    });
}

berichtKnopf.onclick = erstelleBericht;

pdfKnopf.onclick = function () {
  var kopie = berichtFeld.cloneNode(true);
  kopie.id = 'druck';
  document.body.appendChild(kopie);
  window.onafterprint = function () { kopie.remove(); };
  window.print();
};

document.getElementById('neu').addEventListener('click', function () {
  durchlauf++;
  letzterErgebnis = null;
  loescheGespeichertenZustand();
  berichtFeld.textContent = '';
  setSpeicherStatus('');
  berichtKnopf.disabled = false;
  pdfKnopf.hidden = true;
});

var authClient = getClient();
if (authClient && authClient.auth && typeof authClient.auth.onAuthStateChange === 'function') {
  authClient.auth.onAuthStateChange(function (event) {
    if (event === 'SIGNED_OUT') loescheGespeichertenZustand();
  });
}

async function wiederherstellen() {
  var userId = await getSessionUserId();
  var saved = leseGespeichertenZustand();
  if (!saved || !saved.ergebnis) return;
  if (!userId || (saved.userId && saved.userId !== userId)) {
    loescheGespeichertenZustand();
    return;
  }

  pausiereObserver = true;
  try {
    letzterErgebnis = saved.ergebnis;
    if (Array.isArray(saved.antworten) && typeof antworten !== 'undefined') antworten = saved.antworten;

    ['start', 'quiz'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.hidden = true;
    });
    if (ergebnisBereich) ergebnisBereich.hidden = false;

    zeichneProfil(saved.ergebnis.interessen || {});
    var kurseContainer = document.getElementById('kurse');
    if (kurseContainer && !kurseContainer.children.length) {
      zeichneErgebnisKurse(saved.ergebnis.kurse || []);
    } else {
      verlinkeErgebnisKurse();
    }

    if (typeof meldungHappy === 'function') meldungHappy('Diese Weiterbildungen passen zu deinen Antworten.');
    if (saved.kiText) {
      zeigeBericht(saved.ergebnis, saved.kiText);
      pdfKnopf.hidden = !saved.pdfSichtbar;
    }
    if (saved.speicherStatus) setSpeicherStatus(saved.speicherStatus);
  } finally {
    setTimeout(function () { pausiereObserver = false; }, 0);
  }
}

function starteRestoreMitRetry(versuche) {
  wiederherstellen().then(function () {
    var saved = leseGespeichertenZustand();
    if (saved && saved.ergebnis && !hatEchteNamen(getKategorienMap()) && versuche > 0) {
      setTimeout(function () { starteRestoreMitRetry(versuche - 1); }, 150);
    }
  });
}

if (document.readyState === 'complete') {
  starteRestoreMitRetry(6);
} else {
  window.addEventListener('load', function () { starteRestoreMitRetry(6); }, { once: true });
}
window.addEventListener('pageshow', function (e) {
  if (e.persisted) starteRestoreMitRetry(4);
});