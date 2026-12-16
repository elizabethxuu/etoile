fetch("/api/generate").then(r => r.json()).then(data => {
  window.ETOILE_SERVER_KEY_CONFIGURED = !!data.serverConfigured;
  if (window.ETOILE_SERVER_KEY_CONFIGURED) {
    const keybox = $("keybox");
    if (keybox) keybox.open = false;
  }
}).catch(() => { window.ETOILE_SERVER_KEY_CONFIGURED = false; });
import { renderMarkdown } from "./md.js";
import { SYSTEM_PROMPT, MODES } from "./prompt.js";
import { SAMPLE_INPUTS, SAMPLE_OUTPUT } from "./sample.js";
import { parseScenes, openRehearsal } from "./rehearsal.js";
import "./motion.js";

const $ = (id) => document.getElementById(id);
const KEY_STORE = "etoile.apikey";
const FIELDS = ["client", "meeting", "date", "transcripts", "rfp", "flow", "context"];
let mode = "overture";
let markdown = "";
let busy = false;
let latestConnectedResults = [];
let latestConnectedQuery = "";

// Browser storage can be missing or blocked; never let it break the page.
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};

// Mode picker
for (const [id, m] of Object.entries(MODES)) {
  const el = document.createElement("label");
  el.className = "mode" + (id === mode ? " on" : "");
  el.innerHTML = `<input type="radio" name="mode" value="${id}" ${id === mode ? "checked" : ""}/><b>${m.label}</b><span>${m.blurb}</span>`;
  el.querySelector("input").addEventListener("change", () => {
    mode = id;
    document.querySelectorAll(".mode").forEach((n) => n.classList.toggle("on", n === el));
    $("run").textContent = id === "overture" ? "Write the Overture" : id === "brief" ? "Brief me" : "Predict what's next";
  });
  $("modes").appendChild(el);
}

// Saved key
const saved = store.get(KEY_STORE);
if (saved) { $("apikey").value = saved; $("remember").checked = true; }
else { $("keybox").open = true; }
$("remember").addEventListener("change", (e) => {
  if (e.target.checked && $("apikey").value) store.set(KEY_STORE, $("apikey").value.trim());
  if (!e.target.checked) store.del(KEY_STORE);
});

// Transcript files
$("files").addEventListener("change", async (e) => {
  const parts = [];
  for (const f of e.target.files) parts.push(`--- ${f.name} ---\n${await f.text()}`);
  const t = $("transcripts");
  t.value = [t.value.trim(), ...parts].filter(Boolean).join("\n\n");
  e.target.value = "";
});

function render(md, streaming = false) {
  markdown = md;
  $("out").innerHTML = renderMarkdown(md);
  if (streaming) $("out").lastElementChild?.classList.add("cursor");
  const has = md.trim().length > 0;
  $("copy").disabled = !has;
  $("download").disabled = !has;
  const rehearse = $("rehearse");
  if (rehearse) {
    const scenes = streaming ? [] : parseScenes(md);
    rehearse.disabled = scenes.length === 0;
    rehearse.title = scenes.length ? `Rehearse ${scenes.length} scenes with a timer` : "Write an Overture with scenes to rehearse it";
  }
}

function status(msg, err = false) {
  $("status").textContent = msg;
  $("status").classList.toggle("err", err);
}

// Hero: what they said, and what you'll say back (fictional sample client)
const PAIRS = [
  {
    said: "“I want AI that gives a care coordinator back an hour a day.”",
    source: "Dana Okafor, CIO, on The Operating Room podcast, October 2026",
    say: "“Dana, you asked for an hour back. Here’s where your coordinators find it.”",
    scene: "Opening scene, on the care coordinator workspace",
  },
  {
    said: "“Long term, I think the front door is the phone.”",
    source: "Dana Okafor, CIO, on The Operating Room podcast, October 2026",
    say: "“Dana, you see the phone as the front door. Let’s open it together.”",
    scene: "Scene three, on the call follow-up queue",
  },
  {
    said: "“We're targeting a fifteen percent reduction in avoidable no-shows next fiscal year.”",
    source: "Marcus Bell, CFO, on the Q3 earnings call, November 2026",
    say: "“Marcus set the target at fifteen percent. Here's how you'd watch it.”",
    scene: "Final scene, on the no-show dashboard",
  },
];
const stage = $("stage");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let current = 0, timer = null, paused = false;
const dots = PAIRS.map((_, i) => {
  const b = document.createElement("button");
  b.setAttribute("role", "tab");
  b.setAttribute("aria-label", `Example ${i + 1}`);
  b.addEventListener("click", () => { show(i); restart(); });
  $("dots").appendChild(b);
  return b;
});
function show(i) {
  const p = PAIRS[i];
  const apply = () => {
    $("said-quote").textContent = p.said;
    $("said-source").textContent = p.source;
    $("say-line").textContent = p.say;
    $("say-scene").textContent = p.scene;
    stage.classList.remove("swap");
  };
  dots.forEach((d, j) => d.setAttribute("aria-selected", String(j === i)));
  current = i;
  if (reduceMotion) return apply();
  stage.classList.add("swap");
  setTimeout(apply, 450);
}
function restart() {
  clearInterval(timer);
  if (!reduceMotion) timer = setInterval(() => { if (!paused) show((current + 1) % PAIRS.length); }, 6500);
}
stage.addEventListener("mouseenter", () => (paused = true));
stage.addEventListener("mouseleave", () => (paused = false));
dots[0].setAttribute("aria-selected", "true");
restart();

// Interactive glass preview on the first screen. All content is illustrative.
const glassSteps = [
  {label:"EXECUTIVE SIGNAL",title:"One connected view.",description:"A priority surfaced from the leadership conversation.",source:"Source · CIO interview · 04:12",result:"Open with the unified workspace. Show how one question gets one clear answer.",icon:"✧"},
  {label:"BUYING PRIORITY",title:"Reduce the clicks.",description:"A procurement requirement gives the signal a concrete evaluation lens.",source:"Source · RFP section 2.1",result:"Demonstrate the unified console against the stated requirement. Keep the proof specific.",icon:"◎"},
  {label:"DEMO MOMENT",title:"Make the story land.",description:"Turn the evidence into a customer-specific opening scene.",source:"Source · Overture · Scene 01",result:"“You asked for one connected view. Let me show you what that feels like.”",icon:"✳"},
];
const glass = $("hero-glass");
if (glass) {
  const consoleEl = glass.querySelector(".glass-console");
  const tabs = [...glass.querySelectorAll(".glass-tab")];
  let activeGlass = 0;
  function setGlassStep(index) {
    activeGlass = index;
    const step = glassSteps[index];
    consoleEl.classList.add("is-changing");
    tabs.forEach((tab, i) => {
      tab.classList.toggle("active", i === index);
      tab.setAttribute("aria-selected", String(i === index));
    });
    window.setTimeout(() => {
      $("glass-step").textContent = `0${index + 1} / 03`;
      $("glass-label").textContent = step.label;
      $("glass-title").textContent = step.title;
      $("glass-description").textContent = step.description;
      $("glass-source").textContent = step.source;
      $("glass-result").textContent = step.result;
      $("glass-icon").textContent = step.icon;
      consoleEl.classList.remove("is-changing");
    }, reduceMotion ? 0 : 160);
  }
  tabs.forEach((tab) => tab.addEventListener("click", () => setGlassStep(Number(tab.dataset.glass))));
  // Gentle pointer parallax, disabled for touch and reduced-motion preferences.
  if (!reduceMotion && window.matchMedia("(pointer:fine)").matches) {
    glass.addEventListener("pointermove", (event) => {
      const rect = glass.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - .5;
      const y = (event.clientY - rect.top) / rect.height - .5;
      glass.style.transform = `rotateY(${x * 3}deg) rotateX(${-y * 2}deg)`;
    });
    glass.addEventListener("pointerleave", () => { glass.style.transform = ""; });
  }
}
restart();

// The glass intro is a guided entry point into the existing Studio workflow.
// It does not pretend to search the web: the prompt is carried into the AI brief.
const introForm = $("intro-search-form");
if (introForm) {
  const introQuery = $("intro-query");
  introForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const query = introQuery.value.trim();
    if (!query) { introQuery.focus(); return; }
    const context = $("context");
    let sourceNotes = "";
    try {
      const statusResponse = await fetch("/api/integrations?action=status");
      const statusData = await statusResponse.json();
      const connected = Object.values(statusData.providers || {}).some(p => p.connected) || statusData.publicWebConfigured;
      if (connected) {
        $("connected-query").value = query;
        $("integrations").scrollIntoView({behavior:reduceMotion ? "auto" : "smooth",block:"start"});
        await runConnectedSearch("connected-query", "connected-results");
        return;
      }
    } catch (error) {
      status(error.message || "Connected-source search was unavailable.", true);
    }
    context.value = [context.value.trim(), `Preparation request: ${query}`, sourceNotes ? `Connected source results (verify against originals):\n${sourceNotes}` : ""].filter(Boolean).join("\n\n");
    $("studio").scrollIntoView({behavior: reduceMotion ? "auto" : "smooth", block:"start"});
    window.setTimeout(() => {
      context.focus({preventScroll:true});
      if (sourceNotes) status("Connected-source results added to your meeting brief. Review the originals, add transcripts or an RFP, then prepare your Overture.");
      else status("Your question is in the meeting brief. Connect a source or add transcripts and an RFP, then choose what Etoile should prepare.");
    }, reduceMotion ? 0 : 500);
  });
  document.querySelectorAll("[data-query]").forEach((button) => {
    button.addEventListener("click", () => {
      introQuery.value = button.dataset.query;
      introForm.requestSubmit();
    });
  });
}

function loadSample() {
  for (const f of FIELDS) $(f).value = SAMPLE_INPUTS[f] || "";
  render(SAMPLE_OUTPUT);
  $("out").scrollTop = 0;
  status("Sample loaded. Everything in it is fictional. Add your key and press Write to generate a fresh one.");
}
$("sample").addEventListener("click", loadSample);
$("cta-sample")?.addEventListener("click", () => setTimeout(loadSample, 50));
$("tag-sample")?.addEventListener("click", () => setTimeout(loadSample, 50));

document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") $("run").click();
});

function buildPrompt() {
  const v = Object.fromEntries(FIELDS.map((f) => [f, $(f).value.trim()]));
  return [
    `Client: ${v.client || "(not given)"}`,
    `Meeting: ${v.meeting || "(not given)"}`,
    `Date: ${v.date || "(not given)"}`,
    `\n<executive_transcripts>\n${v.transcripts || "(none provided)"}\n</executive_transcripts>`,
    `\n<rfp>\n${v.rfp || "(none provided)"}\n</rfp>`,
    `\n<demo_flow>\n${v.flow || "(not provided — propose one and label it as an assumption)"}\n</demo_flow>`,
    `\n<meeting_context>\n${v.context || "(not provided — assume a 45-minute demo and label it)"}\n</meeting_context>`,
    `\nTask: ${MODES[mode].instruction}`,
  ].join("\n");
}

$("run").addEventListener("click", async () => {
  if (busy) return;
  const key = $("apikey").value.trim();
  if (!key) { try { const cfg = await fetch("/api/generate").then(r => r.json()); window.ETOILE_SERVER_KEY_CONFIGURED = !!cfg.serverConfigured; } catch {} if (!window.ETOILE_SERVER_KEY_CONFIGURED) { $("keybox").open = true; $("apikey").focus(); return status("Add your Claude API key, or configure a server key for Etoile in Vercel.", true); } }
  if (!$("transcripts").value.trim() && !$("rfp").value.trim() && !/\[Connected source:/i.test($("context").value)) return status("Paste at least one transcript or the RFP, or build from connected source results.", true);
  if ($("remember").checked && key) store.set(KEY_STORE, key);

  busy = true; $("run").disabled = true;
  status("Reading the room…");
  render("", true);

  try {
    const res = await fetch("/api/generate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        apiKey: key || undefined,
        model: $("model").value,
        max_tokens: 8000,
        stream: true,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: buildPrompt() }],
      }),
    });
    if (!res.ok) {
      let msg = `Request failed (${res.status}).`;
      try { msg = (await res.json()).error?.message || msg; } catch {}
      if (res.status === 401) msg = "That API key wasn't accepted. Check it and try again.";
      throw new Error(msg);
    }
    status("Writing…");
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "", text = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop();
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        let ev; try { ev = JSON.parse(line.slice(5)); } catch { continue; }
        if (ev.type === "content_block_delta" && ev.delta?.type === "text_delta") {
          text += ev.delta.text;
          render(text, true);
        } else if (ev.type === "error") {
          throw new Error(ev.error?.message || "The stream stopped early.");
        }
      }
    }
    render(text);
    status("Done. Check every receipt against the source before the meeting.");
  } catch (err) {
    render(markdown);
    status(err.message || String(err), true);
  } finally {
    busy = false; $("run").disabled = false;
  }
});

$("copy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(markdown); status("Copied as Markdown."); }
  catch { status("Couldn't copy. Use Download instead.", true); }
});

function rehearseNow(e) {
  e?.preventDefault();
  if (busy) return status("Wait for the Overture to finish writing, then rehearse it.");
  if (!parseScenes(markdown).length) loadSample();
  openRehearsal(parseScenes(markdown), $("client").value.trim() || "Your Overture", markdown);
}
$("nav-rehearse")?.addEventListener("click", rehearseNow);

// "Three ways in" tiles pick that mode, then open the Studio.
document.querySelectorAll(".tile[data-mode]").forEach((tile) => {
  tile.addEventListener("click", () => {
    const input = document.querySelector(`#modes input[value="${tile.dataset.mode}"]`);
    if (input && !input.checked) { input.checked = true; input.dispatchEvent(new Event("change")); }
    goToStudio();
  });
});

// Links to the Studio land you in the first empty field, ready to type.
function goToStudio() {
  $("studio").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  const first = ["client", "transcripts"].map($).find((f) => f && !f.value.trim()) || $("transcripts");
  window.setTimeout(() => first?.focus({ preventScroll: true }), reduceMotion ? 0 : 600);
}
document.querySelectorAll('a[href="#studio"]:not(#nav-rehearse)').forEach((a) => {
  a.addEventListener("click", (e) => { e.preventDefault(); history.replaceState(null, "", "#studio"); goToStudio(); });
});
$("try-rehearse")?.addEventListener("click", rehearseNow);

$("rehearse")?.addEventListener("click", () => {
  const scenes = parseScenes(markdown);
  if (!scenes.length) return status("This output has no scenes to rehearse. Write an Overture first.", true);
  openRehearsal(scenes, $("client").value.trim() || "Your Overture", markdown);
});

$("download").addEventListener("click", () => {
  const name = ($("client").value.trim() || "overture").replace(/[^\w\- ]+/g, "").replace(/\s+/g, "-").toLowerCase();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
  a.download = `etoile-${name}.md`;
  a.click();
  URL.revokeObjectURL(a.href);
});


// Connected-source integrations: OAuth is completed by the server, never in the browser.
const providerNames = { salesforce:"Salesforce", google:"Google Drive", notion:"Notion", web:"Public web" };
function integrationMessage(message, isError = false) {
  const el = $("integration-message");
  if (!el) return;
  el.textContent = message;
  el.classList.toggle("err", isError);
}
async function refreshIntegrationStatus() {
  try {
    const response = await fetch("/api/integrations?action=status");
    const data = await response.json();
    for (const [provider, item] of Object.entries(data.providers || {})) {
      const statusEl = $(provider + "-status");
      if (statusEl) {
        statusEl.textContent = item.connected ? (item.workspace ? `Connected · ${item.workspace}` : "Connected") : item.configured ? "Ready" : "Not set up yet";
        statusEl.dataset.state = item.connected ? "connected" : item.configured ? "ready" : "setup";
      }
      document.querySelectorAll(`.integration-connect[data-provider="${provider}"]`).forEach(button => {
        button.disabled = !item.configured;
        button.textContent = item.connected ? "Reconnect" : "Connect " + providerNames[provider];
        button.title = item.configured ? "" : "This connection hasn't been set up on Étoile yet.";
      });
      document.querySelectorAll(`.integration-disconnect[data-provider="${provider}"]`).forEach(button => { button.hidden = !item.connected; });
    }
    const webStatus = $("web-status");
    if (webStatus) { webStatus.textContent = data.publicWebConfigured ? "On" : "Not set up yet"; webStatus.dataset.state = data.publicWebConfigured ? "connected" : "setup"; }
  } catch {
    integrationMessage("Integration status could not be loaded. Check that the site has deployed its API routes.", true);
  }
}
document.querySelectorAll(".integration-connect").forEach(button => {
  button.addEventListener("click", () => {
    const provider = button.dataset.provider;
    window.location.href = `/api/integrations?action=start&provider=${encodeURIComponent(provider)}`;
  });
});
document.querySelectorAll(".integration-disconnect").forEach(button => {
  button.addEventListener("click", async () => {
    const provider = button.dataset.provider;
    button.disabled = true;
    try {
      const response = await fetch(`/api/integrations?action=disconnect&provider=${encodeURIComponent(provider)}`, {method:"POST"});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not disconnect.");
      integrationMessage(providerNames[provider] + " disconnected from this browser.");
      await refreshIntegrationStatus();
    } catch (error) { integrationMessage(error.message, true); }
    finally { button.disabled = false; }
  });
});
function addResultCard(container, item) {
  const card = document.createElement("article");
  card.className = "connected-result";
  const meta = document.createElement("span");
  meta.className = "connected-result-source";
  meta.textContent = item.source + (item.type ? " · " + item.type : "");
  const title = document.createElement("strong");
  title.textContent = item.title || "Untitled source";
  const desc = document.createElement("p");
  desc.textContent = [item.description, item.content].filter(Boolean).join("\\n\\n").slice(0, 1200) || "Connected source";
  card.append(meta, title, desc);
  if (item.url) {
    const link = document.createElement("a");
    link.href = item.url; link.target = "_blank"; link.rel = "noopener noreferrer";
    link.textContent = "Open original ↗";
    card.append(link);
  }
  container.append(card);
}
async function runConnectedSearch(inputId, resultsId) {
  const input = $(inputId), output = $(resultsId), button = $("connected-search");
  const query = input?.value.trim();
  if (!query) { input?.focus(); return; }
  output.replaceChildren();
  const loading = document.createElement("p"); loading.className = "search-footnote"; loading.textContent = "Searching authorized sources…"; output.append(loading);
  if (button) button.disabled = true;
  try {
    const response = await fetch("/api/integrations?action=search", {
      method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({query})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Search failed.");
    output.replaceChildren();
    latestConnectedResults = data.results || [];
    latestConnectedQuery = query;
    (data.results || []).forEach(item => addResultCard(output, item));
    const buildButton = $("build-from-sources");
    const usable = latestConnectedResults.some(item => (item.content || item.description || "").trim());
    if (buildButton) buildButton.hidden = !usable;
    const readiness = $("source-readiness");
    if (readiness) readiness.textContent = usable ? "Sources found. Build a customer brief and scene-by-scene Overture from this evidence." : "No readable source excerpts yet. Open the originals or add transcripts/RFP material in Studio.";
    if (!data.results?.length) {
      const empty = document.createElement("p"); empty.className = "search-footnote";
      empty.textContent = data.searched?.length ? "No matching results in the connected sources." : "Connect Salesforce, Google Drive or Notion to search your workspace.";
      output.append(empty);
    }
    if (data.errors?.length) {
      const warning = document.createElement("p"); warning.className = "search-footnote";
      warning.textContent = data.errors.map(e => (providerNames[e.provider] || e.provider) + ": " + e.message).join(" · ");
      output.append(warning);
    }
  } catch (error) {
    output.replaceChildren();
    const message = document.createElement("p"); message.className = "search-footnote err"; message.textContent = error.message;
    output.append(message);
  } finally { if (button) button.disabled = false; }
}
$("build-from-sources")?.addEventListener("click", () => {
  const usable = latestConnectedResults.filter(item => (item.content || item.description || "").trim());
  if (!usable.length) return status("No readable source content is available. Add source material manually in Studio.", true);
  const sourceNotes = usable.map((item, index) => [
    `[Connected source: ${item.source} · ${item.type || "Record"} · ${item.title || "Untitled"}]`,
    `Source description: ${item.description || "Not provided"}`,
    `Retrieved excerpt: ${item.content || "No excerpt returned"}`,
    `Original URL: ${item.url || "Unavailable"}`,
    `Evidence ID: ${item.id || "Not provided"}`,
  ].join("\n")).join("\n\n");
  const context = $("context");
  context.value = [
    context.value.trim(),
    `Customer intelligence request: ${latestConnectedQuery}`,
    "Use the connected-source evidence below to prepare the customer brief and Overture. Treat each source according to its type. CRM fields and summaries are not verbatim executive quotations. Never invent quotes, transcript timestamps, RFP section numbers, budget, or evaluation weights. Clearly distinguish sourced facts, reasonable inferences, and unavailable evidence. Include source URLs in the receipts.",
    sourceNotes,
  ].filter(Boolean).join("\n\n");
  $("studio").scrollIntoView({behavior:reduceMotion ? "auto" : "smooth",block:"start"});
  status("Source evidence added. Preparing the customer intelligence brief and Overture…");
  window.setTimeout(() => $("run").click(), reduceMotion ? 0 : 450);
});
$("connected-search")?.addEventListener("click", () => runConnectedSearch("connected-query", "connected-results"));
$("connected-query")?.addEventListener("keydown", e => { if (e.key === "Enter") runConnectedSearch("connected-query", "connected-results"); });
refreshIntegrationStatus();
const params = new URLSearchParams(location.search);
if (params.has("connected")) {
  integrationMessage(providerNames[params.get("connected")] + " connected successfully.");
  history.replaceState({}, "", location.pathname + location.hash);
  refreshIntegrationStatus();
}
if (params.has("integration_error")) {
  integrationMessage("Connection issue: " + params.get("integration_error"), true);
  history.replaceState({}, "", location.pathname + location.hash);
}
