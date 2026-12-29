/*fragen.js*/
var kategorien = {};

async function ladeBereiche() {
  if (!supabaseClient) return;

  var antwort = await supabaseClient.from('Bereich').select('bereich_id, name');
  if (antwort.error) {
    console.error('Bereiche konnten nicht geladen werden:', antwort.error);
    return;
  }

  kategorien = {};
  for (var i = 0; i < antwort.data.length; i++) {
    kategorien[antwort.data[i].bereich_id] = antwort.data[i].name;
  }
}

ladeBereiche();

var fragen = [
  {
    text: 'Du hast einen freien Tag und volle Energie. Was würdest du am ehesten tun?',
    antworten: [
      { text: 'Etwas am PC ausprobieren', punkte: { 2: 2, 4: 1 } },
      { text: 'Einen Blog, ein Bild oder eine Idee entwerfen', punkte: { 1: 2, 2: 1 } },
      { text: 'Jemandem im Umfeld einen Gefallen tun', punkte: { 3: 2 } },
      { text: 'Endlich mal Struktur und Ordnung schaffen', punkte: { 1: 2, 6: 1 } },
      { text: 'Etwas Kaputtes reparieren oder aufbauen', punkte: { 4: 2 } },
      { text: 'Einen Ausflug in eine neue Umgebung machen', punkte: { 5: 2, 3: 1 } }
    ]
  },
  {
    text: 'Welche Aufgabe würde dir am meisten Spaß machen?',
    antworten: [
      { text: 'Digitale Lösungen am PC entwickeln', punkte: { 2: 2 } },
      { text: 'Werbung oder Inhalte gestalten', punkte: { 1: 2, 2: 1 } },
      { text: 'Menschen begleiten & unterstützen', punkte: { 3: 2 } },
      { text: 'Projekte oder Events organisieren', punkte: { 1: 2, 6: 1 } },
      { text: 'Maschinen & Anlagen bedienen', punkte: { 4: 2, 6: 1 } },
      { text: 'Übersetzen & vermitteln', punkte: { 5: 2 } }
    ]
  },
  {
    typ: 'sterne',
    text: 'Wie sehr trifft das auf dich zu? „Ich überlege mir gern Ideen, wie man etwas bekannter machen oder besser verkaufen kann.“',
    punkte: { 1: 2, 2: 1 }
  },
  {
    text: 'In einer Gruppenarbeit: Welche Rolle übernimmst du automatisch?',
    antworten: [
      { text: 'Ich kümmere mich um die Technik und Tools', punkte: { 2: 2 } },
      { text: 'Ich sorge dafür, dass es gut aussieht', punkte: { 1: 2, 2: 1 } },
      { text: 'Ich schaue, dass es allen im Team gut geht', punkte: { 3: 2 } },
      { text: 'Ich verteile die Aufgaben und halte die Zeit', punkte: { 1: 2, 6: 1 } },
      { text: 'Ich baue oder bastle den praktischen Teil', punkte: { 4: 2, 6: 1 } },
      { text: 'Ich präsentiere und erkläre unser Ergebnis', punkte: { 5: 2 } }
    ]
  },
  {
    mehrfach: true,
    text: 'Wofür fragen dich Freunde oder Familie am häufigsten um Rat?',
    antworten: [
      { text: 'Wenn Handy, Laptop oder WLAN streiken', punkte: { 2: 2, 4: 1 } },
      { text: 'Für kreative Tipps oder eine zweite Meinung', punkte: { 1: 2 } },
      { text: 'Wenn sie einfach jemanden zum Reden brauchen', punkte: { 3: 2, 5: 1 } },
      { text: 'Wenn ein Urlaub oder Fest geplant werden muss', punkte: { 1: 2, 6: 1 } },
      { text: 'Wenn etwas montiert oder angepackt werden muss', punkte: { 4: 2 } },
      { text: 'Wenn ein Text formuliert oder übersetzt wird', punkte: { 5: 2 } }
    ]
  },
  {
    typ: 'sterne',
    text: 'Wie sehr trifft das auf dich zu? „Ich höre anderen gern zu und helfe, wenn es jemandem schlecht geht.“',
    punkte: { 3: 2 }
  },
  {
    text: 'Ein neues Café in deiner Stadt eröffnet. Was fällt dir zuerst auf?',
    antworten: [
      { text: 'Wie gut das Bestellsystem oder WLAN läuft', punkte: { 2: 2 } },
      { text: 'Ob das Design, Logo und die Werbung stimmen', punkte: { 1: 2, 2: 1 } },
      { text: 'Wie freundlich das Personal mit Gästen umgeht', punkte: { 3: 2 } },
      { text: 'Ob die Abläufe hinter der Theke flüssig sind', punkte: { 1: 2, 6: 1 } },
      { text: 'Wie die Möbel und die Beleuchtung verarbeitet sind', punkte: { 4: 2 } },
      { text: 'Wie bunt und gemischt das Publikum dort ist', punkte: { 5: 2, 1: 1 } }
    ]
  },
  {
    typ: 'sterne',
    text: 'Wie sehr trifft das auf dich zu? „Ich arbeite gern mit Werkzeugen und baue oder repariere Dinge.“',
    punkte: { 4: 2 }
  },
  {
    text: 'Was wäre dir bei einer Weiterbildung besonders wichtig?',
    antworten: [
      { text: 'Digitale & technische Skills', punkte: { 2: 2 } },
      { text: 'Kreativität & Business-Wissen', punkte: { 1: 2 } },
      { text: 'Umgang mit Menschen & Helfen', punkte: { 3: 2 } },
      { text: 'Projekt- & Selbstorganisation', punkte: { 1: 2, 6: 1 } },
      { text: 'Praktische & handwerkliche Praxis', punkte: { 4: 2 } },
      { text: 'Sprachen & internationales Arbeiten', punkte: { 5: 2 } }
    ]
  },
  {
    text: 'Was beschreibt am besten, wonach du gerade suchst?',
    antworten: [
      { text: 'Etwas Technisches oder Digitales', punkte: { 2: 2, 4: 1 } },
      { text: 'Mehr Kreativität oder Wirtschaft', punkte: { 1: 2 } },
      { text: 'Sinnvolle Arbeit mit Menschen', punkte: { 3: 2 } },
      { text: 'Projekte & Abläufe organisieren', punkte: { 1: 2, 6: 1 } },
      { text: 'Praxis & Technik kombinieren', punkte: { 4: 2 } },
      { text: 'Sprachkenntnisse ausbauen', punkte: { 5: 2 } },
      { text: 'Kein Plan – zeig mir einfach, was zu mir passt', punkte: {} }
    ]
  }
];

window.kategorien = kategorien;