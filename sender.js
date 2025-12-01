const { default: makeWASocket, useMultiFileAuthState } = require("@whiskeysockets/baileys");

async function startSender(number) {
    const { state, saveCreds } = await useMultiFileAuthState("./auth_" + number);

    const sock = makeWASocket({
        auth: state,
        printQRInTerminal: false,
        browser: ["Web", "Chrome", "1.0"]
    });

    sock.ev.on("creds.update", saveCreds);

    if (!state.creds.registered) {
        setTimeout(async () => {
            try {
                const code = await sock.requestPairingCode(number);

                if (process.send) {
                    process.send({
                        type: "pairing",
                        number,
                        code
                    });
                }

            } catch (err) {
                if (process.send) {
                    process.send({
                        type: "error",
                        number,
                        error: err.toString()
                    });
                }
            }
        }, 2000);
    }
}

process.on("message", msg => {
    if (msg.type === "start") {
        startSender(msg.number);
    }
});