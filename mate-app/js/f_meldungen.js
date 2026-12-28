/*meldungen.js*/


var aktuellerTyp = 'bereit';

// Überschrift pro Meldung (leer lassen = keine Überschrift)
var titel = {
  bereit: 'Bereit', happy: '', laden: 'Laden', erfolg: 'Geschafft', warnung: 'Warnung',
  fehler: 'Fehler', email: 'Neue E-Mail', download: 'Download', upload: 'Upload',
  herz: 'Herz', sprache: 'Sprache', match: 'Dein Match ist da! 🎉'
};

function zeigeMeldung(typ, text) {
  aktuellerTyp = typ;
  document.getElementById('meldung-titel').textContent = titel[typ];
  document.getElementById('meldung-text').textContent = text;
  document.getElementById('meldung-fortschritt').hidden = true;

  // Gesicht passend zur Meldung zeigen (bei "match" das glückliche Gesicht)
  var gesicht = typ === 'match' ? 'happy' : typ;
  var symbole = document.querySelectorAll('#meldung [data-icon]');
  for (var i = 0; i < symbole.length; i++) {
    symbole[i].style.display = symbole[i].getAttribute('data-icon') === gesicht ? 'inline' : 'none';
  }
}

function meldungBereit(text)    { zeigeMeldung('bereit',   text || 'Ich bin da. Was gibt\u2019s zu tun?'); }
function meldungHappy(text)     { zeigeMeldung('happy',    text || 'Das freut mich!'); }
function meldungLaden(text)     { zeigeMeldung('laden',    text || 'Einen Moment, bitte …'); }
function meldungErfolg(text)    { zeigeMeldung('erfolg',   text || 'Alles hat geklappt!'); }
function meldungWarnung(text)   { zeigeMeldung('warnung',  text || 'Bitte prüfe deine Eingabe.'); }
function meldungFehler(text)    { zeigeMeldung('fehler',   text || 'Das hat leider nicht geklappt.'); }
function meldungEmail(text)     { zeigeMeldung('email',    text || 'Du hast neue Post!'); }
function meldungDownload(text)  { zeigeMeldung('download', text || 'Deine Datei wird heruntergeladen …'); }
function meldungUpload(text)    { zeigeMeldung('upload',   text || 'Deine Datei wird hochgeladen …'); }
function meldungHerz(text)      { zeigeMeldung('herz',     text || 'Schön, dass du da bist.'); }
function meldungSprache(text)   { zeigeMeldung('sprache',  text || 'Ich höre dir zu …'); }
function meldungMatch(text)     { zeigeMeldung('match',    text || 'Dein perfektes Match!'); }
function meldungReset()         { meldungBereit(); }

// Fortschrittsbalken (0 bis 100). Bei 100 % nach Download/Upload kommt "Geschafft".
function meldungFortschritt(zahl) {
  zahl = Number(zahl);
  if (isNaN(zahl)) return;
  if (zahl < 0) zahl = 0;
  if (zahl > 100) zahl = 100;

  var balken = document.getElementById('meldung-fortschritt');
  balken.hidden = false;
  balken.value = zahl;

  if (zahl === 100 && (aktuellerTyp === 'download' || aktuellerTyp === 'upload')) {
    meldungErfolg();
  }
}

// Startzustand
meldungBereit();