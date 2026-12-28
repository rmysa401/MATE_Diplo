// 1. Supabase-Verbindung herstellen
const SUPABASE_URL =
    "https://gefkobklmxykupuhdrkk.supabase.co";
 
const SUPABASE_KEY =
    "sb_publishable_pqoreiS8SutbZepAqehp_A_QRm03fIZ";
 
// 2. Supabase-Client erstellen
const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);
 
// 3. Testkunden abrufen
async function testDatabase() {
    const { data, error } = await supabaseClient
        .from("Kunde")
        .select("*");
 
    if (error) {
        console.error("Datenbankfehler:", error);
        return;
    }
 
    console.log("Gefundene Testkunden:", data);
}
 
// 4. Test starten
testDatabase();