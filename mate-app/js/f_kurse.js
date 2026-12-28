/*kurse.js*/
var kurse = [];

async function ladeKurse() {
  if (!supabaseClient) return;

  var antwort = await supabaseClient.from('Kurs').select('name, bereich_id');
  if (antwort.error) {
    console.error('Kurse konnten nicht geladen werden:', antwort.error);
    return;
  }

  kurse = [];
  for (var i = 0; i < antwort.data.length; i++) {
    var zeile = antwort.data[i];
    if (zeile.bereich_id != null) {
      kurse.push({ titel: zeile.name, bereiche: [zeile.bereich_id] });
    }
  }
}

ladeKurse();