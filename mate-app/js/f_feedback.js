(function () {
  var SPAETER_KEY = 'feedback_spaeter_';

  function getDb() {
    return window.supabaseClient || window.sb || window.supabase || null;
  }

  async function getKundeId() {
    var db = getDb();
    if (!db) return null;

    if (db.auth && typeof db.auth.getUser === 'function') {
      var authRes = await db.auth.getUser();
      var user = authRes && authRes.data ? authRes.data.user : null;

      if (!authRes.error && user && user.email) {
        var kundeRes = await db
          .from('Kunde')
          .select('k_id')
          .eq('email', user.email)
          .maybeSingle();

        if (!kundeRes.error && kundeRes.data && kundeRes.data.k_id) {
          return Number(kundeRes.data.k_id);
        }
      }
    }

    var id =
      window.aktuelleKundenId ||
      (window.currentUser && window.currentUser.k_id) ||
      localStorage.getItem('mate_k_id');

    return id ? Number(id) : null;
  }

  function heute() {
    return new Date().toISOString().split('T')[0];
  }

  async function ladeOffeneKurse(kundeId) {
    var db = getDb();
    if (!db || !kundeId || typeof db.from !== 'function') return [];

    var buchRes = await db
      .from('Buchung')
      .select('b_id, kurs_id, Kurs ( kurs_id, name, ende )')
      .eq('k_id', kundeId)
      .not('kurs_id', 'is', null);

    if (buchRes.error) {
      console.error('Buchung laden fehlgeschlagen:', buchRes.error);
      return [];
    }

    var beendet = (buchRes.data || []).filter(function (b) {
      return b.Kurs && b.Kurs.ende && b.Kurs.ende <= heute();
    });
    if (!beendet.length) return [];

    var fbRes = await db
      .from('Feedback')
      .select('kurs_id')
      .eq('k_id', kundeId)
      .not('kurs_id', 'is', null);

    if (fbRes.error) {
      console.error('Feedback laden fehlgeschlagen:', fbRes.error);
      return [];
    }

    var erledigt = new Set(
      (fbRes.data || []).map(function (f) {
        return Number(f.kurs_id);
      })
    );

    return beendet.filter(function (b) {
      return !erledigt.has(Number(b.kurs_id));
    });
  }

  function sternWertAusKlick(nummer, event) {
    var box = event.currentTarget.getBoundingClientRect();
    var linkeHaelfte =
      event.detail > 0 && event.clientX - box.left < box.width / 2;
    return linkeHaelfte ? nummer - 0.5 : nummer;
  }

  function zeigePopup(kurs, kundeId) {
    if (!kurs || !kundeId || document.getElementById('feedbackPopup')) return;

    var sterne = 0;
    var popup = document.createElement('div');
    popup.id = 'feedbackPopup';
    popup.className = 'feedback-bg';

    popup.innerHTML =
      '<div class="feedback-box">' +
        '<p class="feedback-label">Kurs abgeschlossen</p>' +
        '<h3>Wie war dein Kurs?</h3>' +
        '<p class="feedback-kurs">' + (kurs.name || 'Kurs #' + kurs.kurs_id) + '</p>' +
        '<div class="sterne-reihe" id="sterneReihe"></div>' +
        '<p class="sterne-wert" id="sterneWert">Noch nicht bewertet</p>' +
        '<textarea id="kommentar" class="feedback-text" placeholder="Optionaler Kommentar"></textarea>' +
        '<p id="fehler" class="feedback-fehler" hidden></p>' +
        '<div class="feedback-buttons">' +
          '<button type="button" id="spaeter" class="btn btn-outline">Später</button>' +
          '<button type="button" id="senden" class="btn btn-primary">Absenden</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(popup);

    var reihe = popup.querySelector('#sterneReihe');
    var wertEl = popup.querySelector('#sterneWert');
    var fehlerEl = popup.querySelector('#fehler');
    var sendenBtn = popup.querySelector('#senden');

    function renderSterne() {
      reihe.innerHTML = '';
      for (var s = 1; s <= 5; s++) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = '★';
        btn.setAttribute('aria-label', s + ' von 5 Sternen');

        btn.style.backgroundImage = '';
        btn.style.webkitBackgroundClip = '';
        btn.style.backgroundClip = '';
        btn.style.color = '';

        if (sterne >= s) {
          btn.className = 'stern an';
        } else if (sterne === s - 0.5) {
          btn.className = 'stern halb';
          btn.style.backgroundImage =
            'linear-gradient(90deg, #ffbb3d 50%, #cbd8e4 50%)';
          btn.style.webkitBackgroundClip = 'text';
          btn.style.backgroundClip = 'text';
          btn.style.color = 'transparent';
        } else {
          btn.className = 'stern';
        }

        btn.onclick = (function (nummer) {
          return function (event) {
            sterne = sternWertAusKlick(nummer, event);
            fehlerEl.hidden = true;
            wertEl.textContent = sterne + ' / 5 Sternen';
            renderSterne();
          };
        })(s);

        reihe.appendChild(btn);
      }
    }

    renderSterne();

    popup.querySelector('#spaeter').addEventListener('click', function () {
      sessionStorage.setItem(SPAETER_KEY + kurs.kurs_id, '1');
      popup.remove();
    });

    sendenBtn.addEventListener('click', async function () {
      if (!sterne) {
        fehlerEl.textContent = 'Bitte eine Bewertung (0,5 bis 5 Sterne) wählen.';
        fehlerEl.hidden = false;
        return;
      }

      var db = getDb();
      if (!db) {
        fehlerEl.textContent = 'Keine Datenbank-Verbindung.';
        fehlerEl.hidden = false;
        return;
      }

      sendenBtn.disabled = true;

      var insertRes = await db.from('Feedback').insert({
        k_id: kundeId,
        kurs_id: Number(kurs.kurs_id),
        bewertung: sterne,
        kommentar: popup.querySelector('#kommentar').value.trim() || null
      });

      if (insertRes.error) {
        console.error('Feedback speichern fehlgeschlagen:', insertRes.error);
        fehlerEl.textContent = 'Speichern fehlgeschlagen (Supabase-Rechte / Spaltentyp prüfen).';
        fehlerEl.hidden = false;
        sendenBtn.disabled = false;
        return;
      }

      popup.remove();
    });
  }

  async function pruefen() {
    var kundeId = await getKundeId();
    if (!kundeId) return;

    var offen = await ladeOffeneKurse(kundeId);
    var naechster = offen.find(function (b) {
      return sessionStorage.getItem(SPAETER_KEY + b.kurs_id) !== '1';
    });
    if (naechster) zeigePopup(naechster.Kurs, kundeId);
  }

  window.MATEFeedback = { pruefen: pruefen, ladeOffeneKurse: ladeOffeneKurse, zeigePopup: zeigePopup };
  document.addEventListener('DOMContentLoaded', function () {
    setTimeout(pruefen, 400);
  });
})();