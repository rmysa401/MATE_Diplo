(function () {
  "use strict";

  function getClient() {
    if (typeof supabaseClient !== "undefined") return supabaseClient;
    if (window.supabaseClient) return window.supabaseClient;
    return null;
  }

  async function getKundeId() {
    var client = getClient();
    if (!client) return null;

    var s = await client.auth.getSession();
    var user = s && s.data && s.data.session ? s.data.session.user : null;
    if (!user || !user.email) return null;

    var res = await client
      .from("Kunde")
      .select("k_id")
      .eq("email", user.email)
      .maybeSingle();

    if (res.error) throw res.error;
    return res.data ? res.data.k_id : null;
  }

  window.MateBericht = {
    speichern: async function (payload) {
      var client = getClient();
      if (!client) throw new Error("Supabase-Client fehlt");

      var kId = await getKundeId();
      if (!kId) return { saved: false, reason: "not_logged_in_or_no_kunde" };

      var res = await client
        .from("Kundenbericht")
        .upsert(
          {
            k_id: kId,
            interessen: payload.interessen || {},
            kurse: payload.kurse || [],
            bericht: payload.bericht || "",
            aktualisiert_am: new Date().toISOString()
          },
          { onConflict: "k_id" }
        )
        .select("bericht_id, k_id, aktualisiert_am")
        .single();

      if (res.error) throw res.error;
      return { saved: true, data: res.data };
    },

    laden: async function () {
      var client = getClient();
      if (!client) return null;

      var kId = await getKundeId();
      if (!kId) return null;

      var res = await client
        .from("Kundenbericht")
        .select("bericht_id, k_id, interessen, kurse, bericht, erstellt_am, aktualisiert_am")
        .eq("k_id", kId)
        .maybeSingle();

      if (res.error) throw res.error;
      return res.data;
    }
  };
})();