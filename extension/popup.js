// Sends the page in the current tab to your My Novels site. Nothing is sent anywhere else.
const $ = (id) => document.getElementById(id);
const show = (el, on) => (el.hidden = !on);

const state = { server: "", token: "", novelId: "" };

function fail(message) {
  $("error").textContent = message;
}

async function api(path, options = {}) {
  let res;
  try {
    res = await fetch(state.server + path, {
      ...options,
      headers: { Authorization: `Bearer ${state.token}`, "Content-Type": "application/json" },
    });
  } catch {
    throw new Error("Couldn't reach your site. Is it running, and is the address right?");
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `The site answered with error ${res.status}.`);
  return body;
}

async function loadNovels() {
  const novels = await api("/api/extension/novels");
  const select = $("novel");
  select.replaceChildren();
  for (const n of novels) {
    const option = document.createElement("option");
    option.value = n.id;
    option.textContent = n.title;
    select.append(option);
  }
  if (novels.some((n) => n.id === state.novelId)) select.value = state.novelId;
  show($("add"), novels.length > 0);
  if (novels.length === 0) fail("Add a novel on your site first.");
}

async function start() {
  const saved = await chrome.storage.local.get(["server", "token", "novelId"]);
  Object.assign(state, saved);
  $("server").value = state.server || "http://127.0.0.1:3000";
  $("token").value = state.token || "";
  if (!state.server || !state.token) {
    $("settings").open = true;
    return;
  }
  try {
    await loadNovels();
  } catch (e) {
    $("settings").open = true;
    fail(e.message);
  }
}

$("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  fail("");
  const server = new URL($("server").value.trim()).origin;
  // Chrome asks once for a site beyond your own computer.
  if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(server)) {
    const ok = await chrome.permissions.request({ origins: [`${server}/*`] });
    if (!ok) return fail("The extension needs your permission to talk to that address.");
  }
  state.server = server;
  state.token = $("token").value.trim();
  try {
    await loadNovels();
    await chrome.storage.local.set({ server: state.server, token: state.token });
    $("settings").open = false;
  } catch (e) {
    fail(e.message);
  }
});

$("novel").addEventListener("change", () => {
  state.novelId = $("novel").value;
  void chrome.storage.local.set({ novelId: state.novelId });
});

$("send").addEventListener("click", async () => {
  fail("");
  show($("after"), false);
  $("result").textContent = "";
  const button = $("send");
  button.disabled = true;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !/^https?:/.test(tab.url || "")) throw new Error("Open a chapter page first.");
    const [{ result: html }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => document.documentElement.outerHTML,
    });
    const res = await api("/api/extension/chapters", {
      method: "POST",
      body: JSON.stringify({ novelId: $("novel").value, url: tab.url, html }),
    });
    $("result").textContent = `${res.existing ? "Already added" : "Added"}: ${res.title || "this chapter"} (${res.paragraphs} paragraphs). ${res.existing ? "" : "It is being translated."}`;
    $("open").href = `${state.server}/read/${res.chapterId}`;
    const next = $("next");
    show(next, Boolean(res.nextUrl));
    next.onclick = async () => {
      await chrome.tabs.update(tab.id, { url: res.nextUrl });
      window.close();
    };
    show($("after"), true);
  } catch (e) {
    fail(e.message);
  } finally {
    button.disabled = false;
  }
});

void start();
