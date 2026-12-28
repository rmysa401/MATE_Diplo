/*matching.js*/
function berechneMatch(antworten) {
  var erreicht = {};
  var moeglich = {};
  var bereich;

  for (bereich in kategorien) {
    erreicht[bereich] = 0;
    moeglich[bereich] = 0;
  }

  for (var i = 0; i < fragen.length; i++) {
    var frage = fragen[i];

    if (frage.typ === 'sterne') {
      var anteil = (antworten[i] - 0.5) / 4.5;

      for (bereich in frage.punkte) {
        erreicht[bereich] += frage.punkte[bereich] * anteil;
        moeglich[bereich] += frage.punkte[bereich];
      }

    } else {
      var gewaehlt = antworten[i];

      if (Array.isArray(gewaehlt)) {

        for (var a = 0; a < gewaehlt.length; a++) {
          var antwort = frage.antworten[gewaehlt[a]];

          for (bereich in antwort.punkte) {
            erreicht[bereich] += antwort.punkte[bereich];
          }
        }

      } else {
        var antwort = frage.antworten[gewaehlt];

        for (bereich in antwort.punkte) {
          erreicht[bereich] += antwort.punkte[bereich];
        }
      }

      // Maximale Punkte berechnen:
      // Bei Mehrfachauswahl die zwei höchsten Werte addieren.

      for (bereich in kategorien) {
        var werte = [];

        for (var a = 0; a < frage.antworten.length; a++) {
          var p = frage.antworten[a].punkte[bereich] || 0;
          werte.push(p);
        }

        werte.sort(function(x, y) {
          return y - x;
        });

        if (frage.mehrfach) {
          moeglich[bereich] +=
            (werte[0] || 0) + (werte[1] || 0);
        } else {
          moeglich[bereich] += werte[0] || 0;
        }
      }
    }
  }

  // Interessenprofil in Prozent

  var interessen = {};

  for (bereich in kategorien) {
    interessen[bereich] = moeglich[bereich] > 0
      ? Math.min(100, Math.round(
          erreicht[bereich] / moeglich[bereich] * 100
        ))
      : 0;
  }

  // Kurs-Matches berechnen

  var ergebnis = [];

  for (var k = 0; k < kurse.length; k++) {
    var summe = 0;

    for (var b = 0; b < kurse[k].bereiche.length; b++) {
      summe += interessen[kurse[k].bereiche[b]] || 0;
    }

    ergebnis.push({
      titel: kurse[k].titel,
      bereiche: kurse[k].bereiche,
      match: kurse[k].bereiche.length > 0
        ? Math.round(summe / kurse[k].bereiche.length)
        : 0
    });
  }

  // Beste zuerst, maximal drei Kurse

  ergebnis.sort(function(x, y) {
    return y.match - x.match;
  });

  ergebnis = ergebnis
    .filter(function(kurs) {
      return kurs.match > 0;
    })
    .slice(0, 3);

  return {
    interessen: interessen,
    kurse: ergebnis
  };
}





function erstelleBerichtDaten(ergebnis) {

  var profil = [];

  for (var bereich in ergebnis.interessen) {
    profil.push({
      id: bereich,
      name: kategorien[bereich],
      prozent: ergebnis.interessen[bereich]
    });
  }

  profil.sort(function(a, b) {
    return b.prozent - a.prozent;
  });

  return {
    interessenprofil: profil,

    topInteressen: profil.slice(0, 3),

    kurse: ergebnis.kurse.map(function(kurs) {
      return {
        titel: kurs.titel,
        match: kurs.match,
        bereiche: kurs.bereiche.map(function(id) {
          return kategorien[id];
        })
      };
    })
  };
}