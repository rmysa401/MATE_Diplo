// Persönlicher Ergebnisbericht: schickt das Quiz-Ergebnis an die
// Supabase-Funktion "report-generieren" und zeigt den Text von Gemini an.
// In index.html NACH quiz.js einbinden.

// Adresse und öffentlicher Key von unserem Supabase-Projekt
var SUPABASE_URL = 'https://gefkobklmxykupuhdrkk.supabase.co';
var SUPABASE_KEY = 'sb_publishable_pqoreiS8SutbZepAqehp_A_QRm03fIZ';

// Knopfleiste (alle Knöpfe nebeneinander) und darunter der Bericht
var ergebnisBereich = document.getElementById('ergebnis');
var leiste = neuesElement('div', '', '', ergebnisBereich);
leiste.id = 'leiste';
leiste.appendChild(document.getElementById('neu'));   // vorhandenen Knopf verschieben
var berichtKnopf = neuesElement('button', '', 'Persönlichen Bericht erstellen', leiste);
berichtKnopf.id = 'hauptknopf';
var pdfKnopf = neuesElement('button', '', 'Als PDF speichern', leiste);
pdfKnopf.hidden = true;
var berichtFeld = neuesElement('div', '', '', ergebnisBereich);
berichtFeld.id = 'bericht';

var durchlauf = 0;   // zählt mit, damit keine alte Antwort angezeigt wird

// Hilfsfunktion: Element mit Klasse und Text anlegen
function neuesElement(art, klasse, text, eltern) {
  var element = document.createElement(art);
  element.className = klasse;
  element.textContent = text;
  eltern.appendChild(element);
  return element;
}

// Baut den Bericht: Balkendiagramm, Kreise für die Kurse, Texte der KI
function zeigeBericht(ergebnis, kiText) {
  berichtFeld.textContent = '';
  var kopf = neuesElement('div', 'r-kopf', '', berichtFeld);
  neuesElement('div', 'r-name-gross', 'Persönlicher Bildungsbericht', kopf);
  neuesElement('div', '', 'MATE · ' + new Date().toLocaleDateString('de-AT'), kopf);

  neuesElement('div', 'r-titel', 'Deine Interessen', berichtFeld);
  for (var bereich in kategorien) {
    var wert = ergebnis.interessen[bereich];
    var zeile = neuesElement('div', 'r-zeile', '', berichtFeld);
    neuesElement('div', 'r-name', kategorien[bereich], zeile);
    var spur = neuesElement('div', 'r-spur', '', zeile);
    neuesElement('div', 'r-balken', '', spur).style.width = wert + '%';
    neuesElement('div', 'r-wert', wert + ' %', zeile);
  }

  neuesElement('div', 'r-titel', 'Empfohlene Kurse', berichtFeld);
  var reihe = neuesElement('div', 'r-reihe', '', berichtFeld);
  for (var i = 0; i < ergebnis.kurse.length; i++) {
    var kurs = ergebnis.kurse[i];
    var karte = neuesElement('div', 'r-karte', '', reihe);
    var kreis = neuesElement('div', 'r-kreis', '', karte);
    kreis.style.background = 'conic-gradient(#B3072C ' + kurs.match + '%, #DAEDFB 0)';
    neuesElement('div', 'r-mitte', kurs.match + '%', kreis);
    neuesElement('div', '', kurs.titel, karte);
  }

  // Text der KI Zeile für Zeile durchgehen (mit oder ohne # davor)
  var zeilen = kiText.replace(/[*#]/g, '').split('\n');
  var kasten = null;     // aktueller Textblock
  var jobListe = null;   // gefüllt, solange Jobs kommen

  for (var z = 0; z < zeilen.length; z++) {
    var text = zeilen[z].trim();
    if (text === '' || text === '---') continue;
    var kurz = text.length < 45;   // Überschriften sind kurz

    if (kurz && text.indexOf('Berufsfeld') !== -1) {
      neuesElement('div', 'r-titel', 'Mögliche Berufsfelder', berichtFeld);
      jobListe = neuesElement('div', '', '', berichtFeld);
    } else if (kurz && (text.indexOf('Stärken') !== -1 || text.indexOf('Empfehlung') !== -1)) {
      jobListe = null;
      neuesElement('div', 'r-titel', text.replace(/^[\d. ]+/, '').replace(':', ''), berichtFeld);
      kasten = neuesElement('div', 'r-text', '', berichtFeld);
    } else if (jobListe !== null) {
      // jeder Job in eine eigene Zeile (auch wenn mehrere in einer Zeile stehen)
      var jobs = text.split('•');
      for (var j = 0; j < jobs.length; j++) {
        var job = jobs[j].replace(/^[-\d. ]+/, '').trim();
        if (job !== '') {
          neuesElement('div', 'r-job', job, jobListe);
        }
      }
    } else if (kasten === null) {
      kasten = neuesElement('div', 'r-text', text, berichtFeld);
    } else {
      kasten.textContent += (kasten.textContent === '' ? '' : '\n') + text;
    }
  }

  neuesElement('div', 'r-fuss', 'Dieser Bericht wurde mit KI-Unterstützung erstellt. Die Berufsfelder sind Vorschläge.', berichtFeld);
}

function erstelleBericht() {
  var ergebnis = berechneMatch(antworten);
  var meinDurchlauf = durchlauf;

  // Bereichs-Namen statt Kürzel schicken, damit die KI sie versteht
  var interessen = {};
  for (var bereich in kategorien) {
    interessen[kategorien[bereich]] = ergebnis.interessen[bereich] + ' %';
  }

  var meineKurse = [];
  for (var i = 0; i < ergebnis.kurse.length; i++) {
    meineKurse.push({
      titel: ergebnis.kurse[i].titel,
      match: ergebnis.kurse[i].match + ' %'
    });
  }

  berichtKnopf.disabled = true;
  pdfKnopf.hidden = true;
  berichtFeld.textContent = 'Dein Bericht wird erstellt …';

  fetch(SUPABASE_URL + '/functions/v1/report-generieren', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'apikey': SUPABASE_KEY
    },
    body: JSON.stringify({ interessen: interessen, kurse: meineKurse })
  })
    .then(function (antwort) {
      return antwort.json();
    })
    .then(function (daten) {
      if (meinDurchlauf !== durchlauf) return;   // Quiz wurde neu gestartet
      berichtKnopf.disabled = false;

      if (daten.bericht) {
        zeigeBericht(ergebnis, daten.bericht);
        pdfKnopf.hidden = false;
      } else {
        berichtFeld.textContent = daten.error || 'Der Bericht konnte nicht erstellt werden.';
      }
    })
    .catch(function (fehler) {
      console.error(fehler);
      if (meinDurchlauf !== durchlauf) return;
      berichtKnopf.disabled = false;
      berichtFeld.textContent = 'Keine Verbindung. Bitte versuche es noch einmal.';
    });
}

berichtKnopf.onclick = erstelleBericht;

// Zum Drucken eine Kopie des Berichts direkt in die Seite legen,
// alles andere wird beim Drucken ausgeblendet.
// Im Druckfenster "Als PDF speichern" auswählen.
pdfKnopf.onclick = function () {
  var kopie = berichtFeld.cloneNode(true);
  kopie.id = 'druck';
  document.body.appendChild(kopie);
  window.onafterprint = function () {
    kopie.remove();
  };
  window.print();
};

// Bei "Neu starten" den alten Bericht löschen
document.getElementById('neu').addEventListener('click', function () {
  durchlauf++;
  berichtFeld.textContent = '';
  berichtKnopf.disabled = false;
  pdfKnopf.hidden = true;
});



