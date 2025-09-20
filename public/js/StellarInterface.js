// StellarInterface.js
// Client-side script for NOESIS (ÉLÉA Interface)(non-module, single resilient WS client)

// ---- DOM ----
const input = document.getElementById("message-input");
const sendBtn = document.getElementById("send-button");
const messagesContainer = document.getElementById("messages-container");
const typingIndicator = document.getElementById("typing-indicator"); // <--- grab the typing div

// ---- UI helpers ----
function addMessage(sender, text) {
  const msg = document.createElement("div");
  msg.className =
    sender === "user"
      ? "user-message"
      : sender === "elea"
      ? "elea-message"
      : "sys-message";
  msg.textContent = `${
    sender === "user" ? "You" : sender === "elea" ? "ÉLÉA" : "System"
  }: ${text}`;
  messagesContainer.appendChild(msg);
  messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// ---- Resilient WebSocket ----
(function initSocket() {
  let ws = null;
  let heartbeat = null;
  let reconnectDelay = 500; // ms
  const maxDelay = 5000;

  function connect() {
    ws = new WebSocket(`ws://${window.location.host}`);

    ws.addEventListener("open", () => {
      addMessage("sys", "Connected.");
      // heartbeat ping every 20s
      heartbeat = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "ping", t: Date.now() }));
        }
      }, 20000);
      reconnectDelay = 500; // reset backoff
    });

    ws.addEventListener("message", (ev) => {
      try {
        const m = JSON.parse(ev.data);
        if (m.type === "elea") {
          addMessage("elea", m.text ?? "");
          typingIndicator?.classList.remove("show"); // <--- hide typing
        } else if (m.type === "pong") {
          // heartbeat ok; no UI needed
        } else if (m.type === "error") {
          addMessage("sys", `Error: ${m.error}`);
          typingIndicator?.classList.remove("show"); // <--- hide typing on error too
        } else {
          // unknown type -> show raw
          addMessage("elea", ev.data);
          typingIndicator?.classList.remove("show");
        }
      } catch {
        // non-JSON fallback (e.g., echo server)
        addMessage("elea", ev.data);
        typingIndicator?.classList.remove("show");
      }
    });

    ws.addEventListener("close", () => {
      if (heartbeat) clearInterval(heartbeat);
      addMessage("sys", "Disconnected. Reconnecting…");
      typingIndicator?.classList.remove("show"); // <--- hide if we lost connection
      setTimeout(connect, reconnectDelay);
      reconnectDelay = Math.min(reconnectDelay * 2, maxDelay);
    });

    ws.addEventListener("error", () => {
      try {
        ws.close();
      } catch (_) {}
    });

    // wire send after (re)connect
    function sendMessage() {
      const text = input.value.trim();
      if (!text) return;
      if (ws.readyState !== WebSocket.OPEN) {
        addMessage("sys", "Not connected yet.");
        return;
      }
      addMessage("user", text);
      ws.send(JSON.stringify({ type: "userMessage", text }));
      input.value = "";
      typingIndicator?.classList.add("show"); // <--- show typing when user sends
    }

    sendBtn.onclick = sendMessage;
    input.onkeydown = (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    };
  }

  connect();
})();
