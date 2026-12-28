// Verbindung zur Datenbank (Supabase). Der Key ist ein "publishable" Key, er darf im Frontend stehen.
// Niemals einen "secret"-Key hier eintragen.
 
var SUPABASE_URL = 'https://gefkobklmxykupuhdrkk.supabase.co';
var SUPABASE_KEY = 'sb_publishable_pqoreiS8SutbZepAqehp_A_QRm03fIZ';
 
var supabaseClient = null;
 
if (window.supabase) {
  supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
} else {
  console.error('Supabase konnte nicht geladen werden (Internet prüfen).');
}
 
// Verbindungstest: zählt nur die Zeilen der Tabelle "Kunde". In der Konsole: testDatenbank()
async function testDatenbank() {
  if (!supabaseClient) return;
  var antwort = await supabaseClient.from('Kunde').select('*', { count: 'exact', head: true });
  if (antwort.error) {
    console.error('Datenbankfehler:', antwort.error);
  } else {
    console.log('Verbindung OK – Zeilen in "Kunde":', antwort.count);
  }
}
 
testDatenbank();

