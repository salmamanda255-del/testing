const express = require("express");
const { fork } = require("child_process");
const WebSocket = require("ws");
const path = require("path");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

const senders = {};
const server = require("http").createServer(app);
const wss = new WebSocket.Server({ server });

let wsClients = {};

wss.on("connection", ws => {
    ws.on("message", raw => {
        try {
            const msg = JSON.parse(raw);

            if (msg.type === "register" && msg.number) {
                wsClients[msg.number] = ws;
                ws.send(JSON.stringify({ status: "registered", number: msg.number }));
            }

        } catch {}
    });
});

app.post("/api/sender/start", (req, res) => {
    const { number } = req.body;

    if (!number) {
        return res.json({ status: false, msg: "Nomor tidak ditemukan." });
    }

    if (senders[number]) {
        return res.json({ status: false, msg: "Sender sudah berjalan." });
    }

    const child = fork(path.join(__dirname, "sender.js"));
    senders[number] = child;

    child.send({
        type: "start",
        number
    });

    child.on("message", data => {
        if (data.type === "pairing") {
            if (wsClients[number]) {
                wsClients[number].send(JSON.stringify({
                    type: "pairing",
                    number,
                    code: data.code
                }));
            }
        }

        if (data.type === "error") {
            if (wsClients[number]) {
                wsClients[number].send(JSON.stringify({
                    type: "error",
                    number,
                    error: data.error
                }));
            }
        }
    });

    res.json({
        status: true,
        msg: "Sender dimulai.",
        number
    });
});

app.use(express.static("public"));

server.listen(PORT, () => {
    console.log("RUNNING ON", PORT);
});