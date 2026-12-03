(() => {
  "use strict";
  const gate = document.getElementById("gate");
  const workspace = document.getElementById("workspace");
  const gateStatus = document.getElementById("gate-status");
  const engineStatus = document.getElementById("engine-status");
  const engineDetail = document.getElementById("engine-detail");
  const engineDot = document.getElementById("engine-dot");
  const fileInput = document.getElementById("file-context");
  const contextState = document.getElementById("context-state");
  const messages = document.getElementById("messages");
  const promptInput = document.getElementById("prompt");
  const form = document.getElementById("chat-form");
  const sendButton = document.getElementById("send-button");
  const chatStatus = document.getElementById("chat-status");
  let history = [];
  let loadedPaths = [];

  async function sessionRequest(options = {}) {
    const response = await fetch("/api/studio-access", { credentials: "same-origin", cache: "no-store", ...options });
    const data = await response.json().catch(() => ({}));
    return { response, data };
  }
  function enter() {
    gate.hidden = true;
    workspace.hidden = false;
    checkEngine();
  }
  async function checkEngine() {
    try {
      const response = await fetch("/api/obsidian-chat", { method: "GET", credentials: "same-origin", cache: "no-store" });
      const data = await response.json();
      if (response.ok && data.configured) {
        engineStatus.textContent = "AI engine configured";
        engineDetail.textContent = data.model || "Provider ready";
        engineDot.style.background = "var(--green)";
      } else {
        engineStatus.textContent = "AI engine needs setup";
        engineDetail.textContent = data.message || "Add provider settings in Vercel";
        engineDot.style.background = "#d59b45";
      }
    } catch (_) {
      engineStatus.textContent = "AI engine unavailable";
      engineDetail.textContent = "Could not check server configuration";
    }
  }
  function addMessage(role, text) {
    const article = document.createElement("article");
    article.className = "message " + (role === "user" ? "user" : "assistant");
    const label = document.createElement("span");
    label.className = "speaker";
    label.textContent = role === "user" ? "YOU" : "OBSIDIAN AI";
    const body = document.createElement("p");
    body.textContent = text;
    article.append(label, body);
    messages.append(article);
    messages.scrollTop = messages.scrollHeight;
  }
  async function loadFiles() {
    const paths = fileInput.value.split(/\r?\n|,/).map(x => x.trim()).filter(Boolean);
    if (!paths.length) { contextState.textContent = "Enter at least one file path."; return; }
    if (paths.length > 4) { contextState.textContent = "Maximum 4 files per context load."; return; }
    contextState.textContent = "Loading repository files…";
    const response = await fetch("/api/obsidian-chat", {
      method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "read-files", paths })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || "Could not load files.");
    loadedPaths = (data.files || []).map(file => file.path);
    contextState.textContent = loadedPaths.length + " file(s) selected from " + (data.branch || "Studio branch") + ".";
  }
  document.getElementById("load-context").addEventListener("click", async () => {
    try { await loadFiles(); } catch (error) { contextState.textContent = error.message; }
  });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const prompt = promptInput.value.trim();
    if (!prompt || sendButton.disabled) return;
    addMessage("user", prompt);
    history.push({ role: "user", content: prompt });
    promptInput.value = "";
    sendButton.disabled = true;
    sendButton.textContent = "THINKING…";
    chatStatus.textContent = "Contacting the private AI endpoint…";
    try {
      const response = await fetch("/api/obsidian-chat", {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "chat", messages: history.slice(-12), paths: loadedPaths })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "AI request failed.");
      const answer = String(data.reply || "The model returned an empty response.");
      history.push({ role: "assistant", content: answer });
      addMessage("assistant", answer);
      chatStatus.textContent = "Response complete · " + (data.model || "AI model");
    } catch (error) {
      history.pop();
      addMessage("assistant", "Request could not be completed: " + error.message);
      chatStatus.textContent = "Check AI provider configuration and try again.";
    } finally {
      sendButton.disabled = false;
      sendButton.textContent = "SEND REQUEST ↗";
      promptInput.focus();
    }
  });
  document.getElementById("lock-button").addEventListener("click", async () => {
    try {
      await sessionRequest({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "logout" }) });
    } finally { window.location.href = "/studio.html"; }
  });
  sessionRequest().then(({ response, data }) => {
    if (response.ok && data.authenticated) enter();
    else {
      gateStatus.textContent = "Private session required. Sign in through MASSYNE Studio first.";
      const link = document.createElement("a");
      link.className = "back-link";
      link.href = "/studio.html";
      link.textContent = "Open the Studio sign-in";
      gateStatus.append(document.createElement("br"), link);
    }
  }).catch(() => { gateStatus.textContent = "Could not verify the private session. Refresh and try again."; });
})();