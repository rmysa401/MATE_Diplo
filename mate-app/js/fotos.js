/* MATE – Meine Fotos (Supabase) */
(function () {
  "use strict";

  var BUCKET = "Kundenfotos";
  var STATUS = "gesendet";
  var client = (typeof supabaseClient !== "undefined") ? supabaseClient : null;

  var items = [];     /* { foto, url } der geladenen Fotos */
  var current = -1;   /* Index des Fotos in der Großansicht */
  var viewer = null;

  function $(id) { return document.getElementById(id); }

  function fehler(text) {
    $("fotoHint").hidden = true;
    $("fotoMessage").textContent = text;
    $("fotoMessage").hidden = false;
  }

  /* "2026-12-16T08:32:00" -> "16.12.2026, 08:32" */
  function datum(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(v || ""));
    return m ? m[3] + "." + m[2] + "." + m[1] + ", " + m[4] + ":" + m[5] : "–";
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (text !== undefined) { e.textContent = text; }
    return e;
  }

  function icon(name) {
    var i = document.createElement("i");
    i.className = "fa-solid " + name;
    return i;
  }

  /* Label + Wert (Dateiname / Upload-Datum) */
  function felder(parent, foto, valueClass) {
    parent.append(
      el("div", "foto-label", "Dateiname"),
      el("div", valueClass, foto.dateiname || "–"),
      el("div", "foto-label", "Upload-Datum"),
      el("div", valueClass, datum(foto.upload_datum))
    );
  }

  /* ---------- Karten ---------- */

  async function karte(foto, index) {
    var card = el("article", "foto-card");
    var bild = el("div", "foto-bild");

    /* privater Bucket: kurzlebigen, signierten Link erzeugen */
    var s = await client.storage.from(BUCKET).createSignedUrl(foto.speicherort, 3600);
    var url = s.data && s.data.signedUrl;
    items[index] = { foto: foto, url: url || "" };

    function platzhalter() {
      bild.replaceChildren(el("div", "foto-fehlt", "Bild konnte nicht geladen werden."));
    }

    if (url) {
      var btn = el("button", "foto-open");
      btn.type = "button";
      btn.setAttribute("aria-label", "Foto vergrößern: " + (foto.dateiname || ""));
      var img = document.createElement("img");
      img.alt = foto.dateiname || "Foto";
      img.loading = "lazy";
      img.src = url;
      img.addEventListener("error", platzhalter);
      btn.appendChild(img);
      btn.addEventListener("click", function () { open(index); });
      bild.appendChild(btn);

      /* Download-Knopf direkt auf der Karte (rechts oben) */
      var dl = el("button", "foto-dl");
      dl.type = "button";
      dl.setAttribute("aria-label", "Herunterladen: " + (foto.dateiname || "Foto"));
      dl.appendChild(icon("fa-download"));
      dl.addEventListener("click", function () { herunterladen(foto, dl, fehler); });
      bild.appendChild(dl);
    } else {
      platzhalter();
    }

       var info = el("div", "foto-info");
    felder(info, foto, "foto-name");

    /* Download-Knopf direkt auf der Karte (rechts unten, neben dem Upload-Datum) */
    if (url) {
      var dl = el("button", "foto-dl");
      dl.type = "button";
      dl.setAttribute("aria-label", "Herunterladen: " + (foto.dateiname || "Foto"));
      dl.appendChild(icon("fa-download"));
      dl.addEventListener("click", function () { herunterladen(foto, dl, fehler); });
      info.appendChild(dl);
    }
    card.append(bild, info);
    return card;
  }

  /* ---------- Großansicht ---------- */

  function buildViewer() {
    var v = el("div", "foto-viewer");
    v.hidden = true;
    v.setAttribute("role", "dialog");
    v.setAttribute("aria-modal", "true");
    v.setAttribute("aria-label", "Foto Großansicht");

    var bar = el("div", "viewer-bar");
    var back = el("button", "viewer-btn");
    back.type = "button";
    back.append(icon("fa-arrow-left"), el("span", "", "Zurück"));
    back.addEventListener("click", close);

    var count = el("span", "viewer-count");
    var dl = el("button", "viewer-btn viewer-download");
    dl.type = "button";
    dl.append(icon("fa-download"), el("span", "", "Herunterladen"));
    dl.addEventListener("click", download);
    bar.append(back, count, dl);

    var stage = el("div", "viewer-stage");
    var prev = el("button", "viewer-nav viewer-prev");
    prev.type = "button";
    prev.setAttribute("aria-label", "Vorheriges Foto");
    prev.appendChild(icon("fa-chevron-left"));
    prev.addEventListener("click", function () { open(current - 1); });
    var img = document.createElement("img");
    img.className = "viewer-img";
    img.alt = "";
    var next = el("button", "viewer-nav viewer-next");
    next.type = "button";
    next.setAttribute("aria-label", "Nächstes Foto");
    next.appendChild(icon("fa-chevron-right"));
    next.addEventListener("click", function () { open(current + 1); });
    stage.append(prev, img, next);

    var info = el("div", "viewer-info");
    var msg = el("p", "viewer-msg");
    msg.hidden = true;

    v.append(bar, stage, info, msg);
    document.body.appendChild(v);

    v.addEventListener("click", function (e) { if (e.target === v || e.target === stage) { close(); } });
    document.addEventListener("keydown", function (e) {
      if (v.hidden) { return; }
      if (e.key === "Escape") { close(); }
      if (e.key === "ArrowLeft") { open(current - 1); }
      if (e.key === "ArrowRight") { open(current + 1); }
    });

    return { root: v, count: count, img: img, info: info, msg: msg, prev: prev, next: next, dl: dl };
  }

  function open(index) {
    if (index < 0 || index >= items.length || !items[index].url) { return; }
    if (!viewer) { viewer = buildViewer(); }
    current = index;

    var it = items[index];
    viewer.img.src = it.url;
    viewer.img.alt = it.foto.dateiname || "Foto";
    viewer.count.textContent = (index + 1) + " / " + items.length;
    viewer.info.replaceChildren();
    felder(viewer.info, it.foto, "viewer-wert");
    viewer.msg.hidden = true;
    viewer.prev.hidden = index === 0;
    viewer.next.hidden = index === items.length - 1;
    viewer.root.hidden = false;
  }

  function close() {
    if (viewer) { viewer.root.hidden = true; viewer.img.removeAttribute("src"); }
    current = -1;
  }

  /* Download: signierter Link mit Dateinamen, der den Browser zum Speichern auffordert */
  async function herunterladen(foto, knopf, melde) {
    knopf.disabled = true;
    try {
      var s = await client.storage.from(BUCKET).createSignedUrl(foto.speicherort, 60, { download: foto.dateiname || true });
      if (s.error || !s.data || !s.data.signedUrl) { throw s.error || new Error("kein Link"); }
      var a = document.createElement("a");
      a.href = s.data.signedUrl;
      a.download = foto.dateiname || "foto";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      console.error(err);
      melde("Download hat nicht geklappt. Bitte versuche es noch einmal.");
    } finally {
      knopf.disabled = false;
    }
  }

  /* Download aus der Großansicht */
  function download() {
    if (current < 0) { return; }
    viewer.msg.hidden = true;
    herunterladen(items[current].foto, viewer.dl, function (text) {
      viewer.msg.textContent = text;
      viewer.msg.hidden = false;
    });
  }

  /* ---------- Start ---------- */

  async function init() {
    if (!client) { fehler("Keine Verbindung zur Datenbank. Bitte Seite neu laden."); return; }

    try {
      var s = await client.auth.getSession();
      var session = s.data && s.data.session;
      if (!session) { location.replace("anmelden.html#nosession"); return; }

      var k = await client.from("Kunde").select("k_id").eq("email", session.user.email).maybeSingle();
      if (k.error) { throw k.error; }

      var fotos = [];
      if (k.data) {
        var f = await client.from("Fotos")
          .select("f_id, dateiname, speicherort, upload_datum")
          .eq("k_id", k.data.k_id)
          .ilike("versandstatus", STATUS)
          .order("upload_datum", { ascending: false });
        if (f.error) { throw f.error; }
        fotos = f.data || [];
      }

      $("fotoHint").hidden = true;
      if (!fotos.length) { $("fotoEmpty").hidden = false; return; }

      var karten = await Promise.all(fotos.map(karte));
      $("fotoList").append.apply($("fotoList"), karten);
    } catch (err) {
      console.error(err);
      fehler("Deine Fotos konnten nicht geladen werden. Bitte versuche es später noch einmal.");
    }
  }

  init();
})();