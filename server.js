// Simple Node.js server for NOESIS Project (ÉLÉA Interface)
const path = require("path");
const express = require("express");
const http = require("http");
const WebSocket = require("ws");

const PORT = process.env.PORT || 3000;

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Serve /public (index.html, css, js)
app.use(express.static(path.join(__dirname, "public")));

// Healthcheck & basic info
app.get("/health", (_req, res) => {
  res.json({ status: "ok", clients: wss.clients.size, ts: Date.now() });
});

// Explicit "/" route (helps if index.html moves later)
app.get("/", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// --- WebSocket handling ---

// Simple heartbeat - drop dead connections cleanly
function heartbeat() { this.isAlive = true; }

wss.on("connection", (ws) => {
  ws.isAlive = true;
  ws.on("pong", heartbeat);

  console.log("ÉLÉA: client connected");

  ws.on("message", (data) => {
    // Accept both plain text and JSON, normalize to {type,text}
    let msg = data.toString();
    let payload = { type: "userMessage", text: msg };

    try {
      const parsed = JSON.parse(msg);
      if (typeof parsed === "object" && parsed !== null) {
        payload = parsed;
      }
    } catch (_) { /* ignore non-JSON */ }

    // Minimal router
    switch (payload.type) {
      case "ping":
        ws.send(JSON.stringify({ type: "pong", t: Date.now() }));
        return;

      case "userMessage": {
        const text = String(payload.text ?? "").trim();
        if (!text) return;

        // ⚙️ Placeholder “oracle” logic (echo + stub intent)
        const reply = {
          type: "elea",
          text: `You said: "${text}". (ÉLÉA stub reply)`,
          intent: inferIntent(text), // toy example
          t: Date.now(),
        };
        ws.send(JSON.stringify(reply));
        return;
      }

      default:
        ws.send(JSON.stringify({ type: "error", error: "Unknown message type" }));
        return;
    }
  });

  ws.on("close", () => console.log("ÉLÉA: client disconnected"));
});

// Kill dead sockets every 30s
const interval = setInterval(() => {
  wss.clients.forEach((ws) => {
    if (ws.isAlive === false) return ws.terminate();
    ws.isAlive = false;
    ws.ping();
  });
}, 30000);

wss.on("close", () => clearInterval(interval));

server.listen(PORT, () => {
  console.log(`NOESIS server running at http://localhost:${PORT}`);
});

// --- toy intent extractor ---
function inferIntent(text) {
  const t = text.toLowerCase();
  if (/\b(help|how|what|why)\b/.test(t)) return "question";
  if (/\bhello|hi|hey\b/.test(t)) return "greeting";
  return "statement";
}
// ------------------------------