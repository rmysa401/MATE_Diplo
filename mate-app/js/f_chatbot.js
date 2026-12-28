
/* chatbot.js */

document.addEventListener("DOMContentLoaded", function () {

    var toggle = document.getElementById("chatbot-toggle");
    var panel = document.getElementById("chatbot-panel");
    var close = document.getElementById("chatbot-close");
    var form = document.getElementById("chatbot-form");
    var input = document.getElementById("chatbot-input");
    var messages = document.getElementById("chatbot-messages");

    var URL = "https://gefkobklmxykupuhdrkk.supabase.co/functions/v1/func1";
    var KEY = "sb_publishable_pqoreiS8SutbZepAqehp_A_QRm03fIZ";

    var FALLBACK_FEHLER =
        "Entschuldigung, ich kann gerade leider nicht antworten. Bitte versuche es später noch einmal oder kontaktiere uns unter test@mate.at.";

    // Prüfen, ob alle HTML-Elemente vorhanden sind
    if (!toggle || !panel || !close || !form || !input || !messages) {
        console.error("MATE Chatbot: Ein HTML-Element wurde nicht gefunden.");
        return;
    }

    // Chat öffnen
    toggle.addEventListener("click", function () {
        panel.hidden = false;
        toggle.hidden = true;
        input.focus();
    });

    // Chat schließen
    close.addEventListener("click", function () {
        panel.hidden = true;
        toggle.hidden = false;
    });

    // Nachrichten anzeigen
    function addMessage(text, type) {

        var div = document.createElement("div");
        div.className = "chatbot-message " + type;

        if (type === "bot-message") {

            var sicher = String(text || "")
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;");

            sicher = sicher
                .replace(/:\s+-\s+/g, ":\n- ")
                .replace(/\)\.\s+-\s+/g, ").\n- ");

            sicher = sicher.replace(
                /\*\*(.+?)\*\*/g,
                "<strong>$1</strong>"
            );

            var zeilen = sicher.split("\n");
            var html = "";
            var inListe = false;

            for (var i = 0; i < zeilen.length; i++) {

                var z = zeilen[i].trim();

                if (z.indexOf("- ") === 0) {

                    if (!inListe) {
                        html += "<ul>";
                        inListe = true;
                    }

                    html += "<li>" + z.slice(2) + "</li>";

                } else {

                    if (inListe) {
                        html += "</ul>";
                        inListe = false;
                    }

                    if (z !== "") {
                        html += "<p>" + z + "</p>";
                    }
                }
            }

            if (inListe) {
                html += "</ul>";
            }

            div.innerHTML = html;

        } else {
            div.textContent = text;
        }

        messages.appendChild(div);
        messages.scrollTop = messages.scrollHeight;

        return div;
    }

    // Nachricht senden
    form.addEventListener("submit", async function (event) {

        event.preventDefault();

        var text = input.value.trim();

        if (text === "") {
            return;
        }

        addMessage(text, "user-message");
        input.value = "";

        var sendButton = form.querySelector("button");

        if (!sendButton) {
            console.error("MATE Chatbot: Senden-Button fehlt.");
            return;
        }

        sendButton.disabled = true;

        var loading = addMessage(
            "MATE denkt nach ...",
            "bot-message"
        );

        try {

            var response = await fetch(URL, {
                method: "POST",

                headers: {
                    "Content-Type": "application/json",
                    "apikey": KEY,
                    "Authorization": "Bearer " + KEY
                },

                body: JSON.stringify({
                    message: text
                })
            });

            var data;

            try {
                data = await response.json();
            } catch (jsonError) {
                throw new Error("Der Server hat keine gültige Antwort gesendet.");
            }

            loading.remove();

            if (!response.ok) {
                console.error("Chatbot Serverfehler:", response.status, data);

                throw new Error(
                    data && data.error
                        ? data.error
                        : FALLBACK_FEHLER
                );
            }

            if (!data || typeof data.answer !== "string" || !data.answer.trim()) {
                console.error("Ungültige Chatbot-Antwort:", data);
                throw new Error(FALLBACK_FEHLER);
            }

            addMessage(data.answer, "bot-message");

        } catch (error) {

            loading.remove();

            console.error("MATE Chatbot Fehler:", error);

            addMessage(
                error.message || FALLBACK_FEHLER,
                "bot-message"
            );

        } finally {

            sendButton.disabled = false;
            input.focus();

        }
    });

});
