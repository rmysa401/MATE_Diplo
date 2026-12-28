/* quiz.js */

var aktuelleFrage = 0;
var antworten = [];
var matchGrenze = 80;

// Farbe für Match-Werte: ab 70 % grün, ab 40 % gelb, darunter rot
function matchFarbe(prozent) {
  if (prozent >= 70) return '#00b81f';
  if (prozent >= 40) return '#f5b800';
  return '#e60023';
}

function zeige(name) {
  document.getElementById('start').hidden = name !== 'start';
  document.getElementById('quiz').hidden = name !== 'quiz';
  document.getElementById('ergebnis').hidden = name !== 'ergebnis';
}

function startQuiz() {
  aktuelleFrage = 0;
  antworten = [];

  document.getElementById('profil').innerHTML = '';
  document.getElementById('kurse').innerHTML = '';

  meldungBereit('Wähle die Antwort, die am besten zu dir passt.');

  zeige('quiz');
  zeigeFrage();
}

function klickAufStern(nummer, event) {
  var stern = event.currentTarget.getBoundingClientRect();

  var linkeHaelfte =
    event.detail > 0 &&
    (event.clientX - stern.left) < stern.width / 2;

  if (linkeHaelfte) {
    waehleAntwort(nummer - 0.5);
  } else {
    waehleAntwort(nummer);
  }
}

function zeigeFrage() {
  var frage = fragen[aktuelleFrage];

  document.getElementById('schritt').textContent =
    'Frage ' + (aktuelleFrage + 1) + ' von ' + fragen.length;

  document.getElementById('frage').textContent = frage.text;

  var liste = document.getElementById('antworten');
  liste.innerHTML = '';

  if (frage.typ === 'sterne') {
    meldungBereit('Tipp: Ein Klick auf die linke Hälfte eines Sterns gibt einen halben Stern.');

    var sterne = document.createElement('div');
    sterne.className = 'sterne';

    var wert = antworten[aktuelleFrage];

    for (var s = 1; s <= 5; s++) {
      var stern = document.createElement('button');

      stern.type = 'button';
      stern.textContent = '★';

      if (wert >= s) {
        stern.className = 'stern an';

      } else if (wert === s - 0.5) {
        stern.className = 'stern halb';
        stern.style.backgroundImage =
          'linear-gradient(90deg, #ffbb3d 50%, #cbd8e4 50%)';
        stern.style.webkitBackgroundClip = 'text';
        stern.style.backgroundClip = 'text';
        stern.style.color = 'transparent';

      } else {
        stern.className = 'stern';
      }

      stern.setAttribute('aria-label', s + ' von 5 Sternen');
      stern.onclick = klickAufStern.bind(null, s);

      sterne.appendChild(stern);
    }

    liste.appendChild(sterne);

    var hinweis = document.createElement('div');
    hinweis.className = 'sterne-text';

    hinweis.innerHTML =
      '<span>trifft gar nicht zu</span><span>trifft voll zu</span>';

    liste.appendChild(hinweis);

  } else {
    meldungBereit('Wähle die Antwort, die am besten zu dir passt.');

    for (var i = 0; i < frage.antworten.length; i++) {
      var knopf = document.createElement('button');

      knopf.type = 'button';
      knopf.textContent = frage.antworten[i].text;

      if (frage.mehrfach) {
        if (
          Array.isArray(antworten[aktuelleFrage]) &&
          antworten[aktuelleFrage].includes(i)
        ) {
          knopf.className = 'gewaehlt';
        }

      } else if (antworten[aktuelleFrage] === i) {
        knopf.className = 'gewaehlt';
      }

      knopf.onclick = waehleAntwort.bind(null, i);

      liste.appendChild(knopf);
    }

    if (frage.mehrfach) {
      var hinweisMehrfach = document.createElement('p');
      hinweisMehrfach.textContent =
        'Du kannst maximal 2 Antworten auswählen.';

      liste.appendChild(hinweisMehrfach);
    }
  }

  document.getElementById('weiter').disabled =
    antworten[aktuelleFrage] === undefined ||
    (Array.isArray(antworten[aktuelleFrage]) &&
      antworten[aktuelleFrage].length === 0);

  document.getElementById('weiter').textContent =
    aktuelleFrage === fragen.length - 1
      ? 'Ergebnis anzeigen'
      : 'Weiter';
}

function waehleAntwort(nummer) {
  var frage = fragen[aktuelleFrage];

  if (frage.mehrfach) {
    if (!Array.isArray(antworten[aktuelleFrage])) {
      antworten[aktuelleFrage] = [];
    }

    var auswahl = antworten[aktuelleFrage];
    var index = auswahl.indexOf(nummer);

    if (index !== -1) {
      auswahl.splice(index, 1);

    } else if (auswahl.length < 2) {
      auswahl.push(nummer);
    }

  } else {
    antworten[aktuelleFrage] = nummer;
  }

  zeigeFrage();
}

/* Interessenprofil mit Prozentbalken */
function zeigeInteressenprofil(ergebnis) {
  var profil = document.getElementById('profil');
  profil.innerHTML = '';

  for (var bereich in kategorien) {
    var wert = ergebnis.interessen[bereich] || 0;

    var zeile = document.createElement('p');

    zeile.textContent =
      kategorien[bereich] + ': ' + wert + ' %';

    var balken = document.createElement('progress');

    balken.max = 100;
    balken.value = wert;

    profil.appendChild(zeile);
    profil.appendChild(balken);
  }
}

/* Kurskarten anzeigen */
function zeigeKurse(ergebnis) {
  var liste = document.getElementById('kurse');
  liste.innerHTML = '';

  for (var i = 0; i < ergebnis.kurse.length; i++) {
    var kurs = ergebnis.kurse[i];
    var namen = [];

    for (var b = 0; b < kurs.bereiche.length; b++) {
      namen.push(kategorien[kurs.bereiche[b]]);
    }

    var karte = document.createElement('div');
    karte.className = 'kurs';

    var titel = document.createElement('h3');
    titel.textContent = kurs.titel;

    var match = document.createElement('p');
    match.className = 'prozent';
    match.textContent = kurs.match + ' % Match';
    match.style.color = matchFarbe(kurs.match);

    var beschreibung = document.createElement('p');
    beschreibung.textContent =
      'Passt zu deinem Interesse an ' + namen.join(' und ') + '.';

    karte.appendChild(titel);
    karte.appendChild(match);
    karte.appendChild(beschreibung);

    liste.appendChild(karte);
  }
}

/* Ergebnisse anzeigen */
function zeigeErgebnis() {
  var ergebnis = berechneMatch(antworten);

  zeigeInteressenprofil(ergebnis);
  zeigeKurse(ergebnis);

  if (
    ergebnis.kurse.length > 0 &&
    ergebnis.kurse[0].match >= matchGrenze
  ) {
    meldungMatch('Dein perfektes Match: ' + ergebnis.kurse[0].titel);

  } else {
    meldungHappy('Diese Weiterbildungen passen zu deinen Antworten.');
  }

  zeige('ergebnis');
}

/* Navigation */
document.getElementById('los').onclick = startQuiz;
document.getElementById('neu').onclick = startQuiz;

document.getElementById('zurueck').onclick = function () {
  if (aktuelleFrage === 0) {
    zeige('start');

  } else {
    aktuelleFrage--;
    zeigeFrage();
  }
};

document.getElementById('weiter').onclick = function () {
  if (aktuelleFrage === fragen.length - 1) {
    meldungLaden('Deine Antworten werden ausgewertet …');
    setTimeout(zeigeErgebnis, 600);

  } else {
    aktuelleFrage++;
    zeigeFrage();
  }
};

meldungHappy('Entdecke mit ' + fragen.length +
  ' Fragen deine Interessen!');
