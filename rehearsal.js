// Rehearsal mode: walk an Overture scene by scene with a timer.
// Runs entirely in the browser. Model text is set as textContent, or rendered
// through md.js, which escapes everything before formatting.
import { renderMarkdown } from "./md.js";

const FIELD_NAMES = {
  "hook": "hook",
  "click": "click",
  "spotlight": "spotlight",
  "land it": "land",
  "expect pushback": "pushback",
  "backstage": "backstage",
};

const clean = (s) => s
  .replace(/\*\*([^*]+)\*\*/g, "$1")
  .replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, "$1$2")
  .replace(/`([^`]+)`/g, "$1")
  .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, "$1")
  .trim();

// Returns [{ num, title, persona, minutes, hook, click, spotlight, land, pushback, notes[] }]
export function parseScenes(md) { return parseOverture(md).scenes; }

// Backstage text like "Off screen. Stop share → ..." → { offscreen, text }
function readBackstage(text) {
  const m = text.match(/^\s*(off[\s-]?screen|on[\s-]?screen)\s*[.:·—-]?\s*/i);
  const offscreen = m ? /^off/i.test(m[1]) : /stop shar/i.test(text);
  return { offscreen, text: m ? text.slice(m[0].length).trim() : text };
}
// "Priya → Jordan · Where: Window 2 · Off screen · "line"" → parts
function readSwitch(text) {
  const parts = text.split(/\s*·\s*/);
  const out = { from: "", to: "", where: "", offscreen: true, line: "" };
  const fromTo = (parts.shift() || "").replace(/\.$/, "");
  const ft = fromTo.split(/\s*(?:→|->)\s*|\s+to\s+/);
  out.from = ft[0] || ""; out.to = ft[1] || "";
  for (const p of parts) {
    if (/^where:/i.test(p)) out.where = p.replace(/^where:\s*/i, "");
    else if (/^on[\s-]?screen$/i.test(p)) out.offscreen = false;
    else if (/^off[\s-]?screen$/i.test(p)) out.offscreen = true;
    else out.line = [out.line, p].filter(Boolean).join(" ");
  }
  const tail = fromTo.match(/^[^.]*\.\s*(.+)$/);
  if (!out.line && tail) { out.line = tail[1]; out.to = out.to.replace(/\..*$/, ""); }
  return out;
}

export function parseOverture(md) {
  const lines = (md || "").replace(/\r/g, "").split("\n");
  const scenes = [];
  const preflight = [];
  let cur = null, inPreflight = false, pendingSwitch = null;
  for (const raw of lines) {
    const line = raw.trim();
    if (/^#{1,4}\s*pre[\s-]?flight\b/i.test(line)) { inPreflight = true; cur = null; continue; }
    if (inPreflight) {
      if (/^#{1,4}\s/.test(line)) inPreflight = false;
      else {
        const item = line.match(/^[-*]\s+(?:\[[ xX]?\]\s*)?(.+)$/);
        if (item) preflight.push(clean(item[1]));
        continue;
      }
    }
    const head = line.match(/^#{2,4}\s*Scene\s+(\d+)\s*[·:\-–—]\s*(.+)$/i);
    if (head) {
      const parts = head[2].split(/\s*·\s*/);
      cur = { num: Number(head[1]), title: clean(parts[0] || `Scene ${head[1]}`), persona: "", minutes: 0, notes: [], switchIn: pendingSwitch };
      pendingSwitch = null;
      for (const p of parts.slice(1)) {
        const persona = p.match(/^Persona:\s*(.+)$/i);
        const mins = p.match(/~?\s*(\d+(?:\.\d+)?)\s*min/i);
        if (persona) cur.persona = clean(persona[1]);
        else if (mins) cur.minutes = Number(mins[1]);
      }
      scenes.push(cur);
      continue;
    }
    if (/^#{1,4}\s/.test(line)) { cur = null; continue; }
    if (!cur || !line) continue;
    const bullet = line.replace(/^[-*]\s+/, "");
    const field = bullet.match(/\*\*([^*:]+):?\*\*:?\s*(.*)$/);
    if (field) {
      const name = field[1].trim().toLowerCase();
      if (name === "persona switch") { pendingSwitch = readSwitch(clean(field[2])); continue; }
      const key = FIELD_NAMES[name];
      if (key === "backstage") { cur.backstage = readBackstage(clean(field[2])); continue; }
      if (key) { cur[key] = clean(field[2]); continue; }
    }
    cur.notes.push(clean(bullet.replace(/^[^\w“"'(]+/u, "")));
  }
  return { preflight, scenes: scenes.filter((s) => s.hook || s.click || s.land) };
}

const fmt = (secs) => {
  const s = Math.max(0, Math.round(secs));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

const NOTES_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>';

let dialog = null;

export function openRehearsal(scenes, title = "Your Overture", markdown = "") {
  if (!scenes.length) return;
  dialog?.remove();
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const total = scenes.reduce((a, s) => a + (s.minutes || 0), 0) * 60;
  const { preflight } = parseOverture(markdown);
  const hasPre = preflight.length > 0;
  const state = { idx: hasPre ? -1 : 0, done: scenes.map(() => false), pre: preflight.map(() => false), running: false, elapsed: 0, sceneElapsed: scenes.map(() => 0), notes: false };
  let timer = null;

  dialog = el("dialog", "rehearsal");
  dialog.setAttribute("aria-label", "Rehearsal mode");

  // Header
  const top = el("header", "rh-top");
  const left = el("div", "rh-top-left");
  const close = el("button", "rh-close", "← Back to the Overture");
  close.type = "button";
  left.append(close, el("span", "rh-crumb", `Rehearsal · ${title}`));
  const right = el("div", "rh-top-right");
  const notesBtn = el("button", "rh-notes-btn");
  notesBtn.type = "button";
  notesBtn.innerHTML = NOTES_ICON;
  notesBtn.append(el("span", null, "Full talk track"));
  notesBtn.setAttribute("aria-expanded", "false");
  notesBtn.setAttribute("aria-controls", "rh-notes");
  const clockWrap = el("span", "rh-clock-wrap");
  const live = el("i", "rh-live");
  live.setAttribute("aria-hidden", "true");
  const clock = el("span", "rh-clock", "00:00");
  const of = el("span", "rh-of", total ? `of ${fmt(total)}` : "");
  clockWrap.append(live, clock, of);
  const toggle = el("button", "rh-toggle", "Start");
  toggle.type = "button";
  right.append(notesBtn, clockWrap, toggle);
  top.append(left, right);
  const bar = el("div", "rh-progress");
  const fill = el("div", "rh-progress-fill");
  bar.append(fill);

  // Body
  const body = el("div", "rh-body");
  const nav = el("nav", "rh-scenes");
  nav.setAttribute("aria-label", "Scenes");

  const purpose = el("div", "rh-purpose");
  purpose.append(
    el("p", "rh-purpose-label", "The dress rehearsal"),
    el("p", "rh-purpose-text", "Say every line out loud before you say it in the room. Keep each scene on time, practice the clicks, and have an answer ready for the pushback."),
  );
  const count = el("p", "rh-count");
  nav.append(purpose, count);
  let preBtn = null, preMark = null;
  if (hasPre) {
    preBtn = el("button", "rh-scene rh-scene-pre");
    preBtn.type = "button";
    preMark = el("span", "rh-mark", "✦");
    const t = el("span", "rh-scene-text");
    t.append(el("span", "rh-scene-title", "Pre-flight"), el("span", "rh-scene-min", ""));
    preBtn.append(preMark, t);
    preBtn.addEventListener("click", () => go(-1));
    nav.append(preBtn);
  }
  const sceneButtons = scenes.map((s, i) => {
    const b = el("button", "rh-scene");
    b.type = "button";
    const mark = el("span", "rh-mark", String(i + 1));
    const txt = el("span", "rh-scene-text");
    txt.append(el("span", "rh-scene-title", s.title), el("span", "rh-scene-min", s.minutes ? `${s.minutes} min` : ""));
    b.append(mark, txt);
    b.addEventListener("click", () => go(i));
    nav.append(b);
    return { b, mark };
  });

  const main = el("section", "rh-main");
  main.setAttribute("aria-live", "polite");
  const stageEl = el("div", "rh-stage");
  const meta = el("p", "rh-meta rh-anim");
  const h = el("h2", "rh-title rh-anim");
  const hook = el("p", "rh-hook rh-anim");
  const grid = el("div", "rh-grid");
  const cards = {};
  [["click", "Click"], ["spotlight", "Spotlight"], ["land", "Land it"], ["pushback", "If they push back"]].forEach(([key, label], i) => {
    const c = el("div", "rh-card rh-anim");
    c.style.setProperty("--i", i + 3);
    const v = el("p", "rh-card-text");
    c.append(el("p", "rh-card-label", label), v);
    grid.append(c);
    cards[key] = { c, v };
  });
  meta.style.setProperty("--i", 0); h.style.setProperty("--i", 1); hook.style.setProperty("--i", 2);

  const switchCard = el("div", "rh-switch rh-anim");
  switchCard.style.setProperty("--i", 1);
  const switchLabel = el("p", "rh-switch-label");
  const switchWho = el("p", "rh-switch-who");
  const switchWhere = el("p", "rh-switch-where");
  const switchLine = el("p", "rh-switch-line");
  switchCard.append(switchLabel, switchWho, switchWhere, switchLine);

  const backstage = el("div", "rh-backstage rh-anim");
  backstage.style.setProperty("--i", 7);
  const backBadge = el("p", "rh-backstage-badge");
  const backText = el("p", "rh-backstage-text");
  backstage.append(backBadge, backText);

  const preList = el("ul", "rh-preflight rh-anim");
  preList.style.setProperty("--i", 3);
  const preItems = preflight.map((text, i) => {
    const li = el("li");
    const id = `rh-pre-${i}`;
    const box = el("input"); box.type = "checkbox"; box.id = id;
    const lab = el("label", null, text); lab.htmlFor = id;
    box.addEventListener("change", () => { state.pre[i] = box.checked; paintPre(); });
    li.append(box, lab);
    preList.append(li);
    return box;
  });

  stageEl.append(meta, h, switchCard, hook, preList, grid, backstage);
  const sceneClock = el("p", "rh-scene-clock");
  const actions = el("div", "rh-actions");
  const prev = el("button", "rh-btn ghost", "Previous");
  const next = el("button", "rh-btn solid", "Mark complete, next scene");
  prev.type = next.type = "button";
  actions.append(prev, next, el("span", "rh-keys", "Space: timer · ← →: scenes · N: notes"));
  main.append(stageEl, sceneClock, actions);
  body.append(nav, main);

  // Notes panel: the full talk track, for reference while rehearsing
  const notes = el("aside", "rh-notes");
  notes.id = "rh-notes";
  notes.setAttribute("aria-label", "Full talk track");
  notes.inert = true;
  const notesHead = el("div", "rh-notes-head");
  const notesClose = el("button", "rh-notes-close", "Close");
  notesClose.type = "button";
  notesHead.append(el("p", "rh-notes-title", "Full talk track"), notesClose);
  const notesBody = el("article", "rh-notes-body md");
  notesBody.innerHTML = markdown ? renderMarkdown(markdown) : "";
  if (!markdown) notesBody.append(el("p", null, "Your talk track will appear here."));
  notes.append(notesHead, notesBody);
  // Tag each scene heading in the notes so the panel can follow along.
  const sceneHeads = [...notesBody.querySelectorAll("h2, h3, h4")].filter((x) => /^\s*Scene\s+\d+/i.test(x.textContent));

  dialog.append(top, bar, body, notes);
  document.body.append(dialog);

  let lastIdx = 0;
  function paintPre() {
    if (!hasPre) return;
    const ready = state.pre.filter(Boolean).length;
    preBtn.querySelector(".rh-scene-min").textContent = `${ready} of ${preflight.length} ready`;
    preBtn.classList.toggle("done", ready === preflight.length);
    preMark.textContent = ready === preflight.length ? "✓" : "✦";
    if (state.idx === -1) next.textContent = ready === preflight.length ? "Start the demo" : "Skip to Scene 1";
  }

  function paint(animate) {
    const onPre = state.idx === -1;
    stageEl.classList.toggle("is-pre", onPre);
    preBtn?.classList.toggle("current", onPre);
    preBtn?.setAttribute("aria-current", onPre ? "step" : "false");
    if (onPre) {
      sceneButtons.forEach(({ b }) => { b.classList.remove("current"); b.setAttribute("aria-current", "false"); });
      count.textContent = `${state.done.filter(Boolean).length} of ${scenes.length} scenes complete`;
      meta.textContent = "Before the curtain";
      h.textContent = "Pre-flight";
      hook.textContent = "Set everything up before the meeting, so nothing changes live. Each persona in its own window, access already assigned, data reset.";
      switchCard.hidden = true; backstage.hidden = true; grid.hidden = true; preList.hidden = false;
      prev.disabled = true;
      sceneClock.textContent = "";
      if (animate && !reduceMotion) { stageEl.classList.remove("rh-in", "from-left", "from-right"); void stageEl.offsetWidth; stageEl.classList.add("rh-in", "from-left"); }
      lastIdx = -1;
      paintPre();
      sceneHeads.forEach((x) => x.classList.remove("rh-here"));
      tick(true);
      return;
    }
    grid.hidden = false; preList.hidden = true;
    const s = scenes[state.idx];
    const sw = s.switchIn;
    switchCard.hidden = !sw;
    if (sw) {
      switchLabel.textContent = sw.offscreen ? "Persona switch · off screen" : "Persona switch · on screen";
      switchWho.textContent = [sw.from, sw.to].filter(Boolean).join("  →  ");
      switchWhere.textContent = sw.where ? `Where: ${sw.where}` : "";
      switchWhere.hidden = !sw.where;
      switchLine.textContent = sw.line ? `Say while switching: ${sw.line}` : "";
      switchLine.hidden = !sw.line;
    }
    const bs = s.backstage;
    backstage.hidden = !bs;
    if (bs) {
      backstage.classList.toggle("off", bs.offscreen);
      backBadge.textContent = bs.offscreen ? "Backstage · off screen · stop sharing first" : "Backstage · on screen · safe to show";
      backText.textContent = bs.text;
    }
    const doneCount = state.done.filter(Boolean).length;
    count.textContent = `${doneCount} of ${scenes.length} scenes complete`;
    sceneButtons.forEach(({ b, mark }, i) => {
      b.classList.toggle("current", i === state.idx);
      const wasDone = b.classList.contains("done");
      b.classList.toggle("done", state.done[i]);
      if (state.done[i] && !wasDone) { mark.classList.remove("pop"); void mark.offsetWidth; mark.classList.add("pop"); }
      b.setAttribute("aria-current", i === state.idx ? "step" : "false");
      mark.textContent = state.done[i] ? "✓" : String(i + 1);
    });
    meta.textContent = [`Scene ${s.num || state.idx + 1} of ${scenes.length}`, s.minutes ? `${s.minutes} min` : "", s.persona].filter(Boolean).join(" · ");
    h.textContent = s.title;
    hook.textContent = s.hook || s.land || "";
    for (const [key, { c, v }] of Object.entries(cards)) {
      const text = key === "land" && !s.hook ? "" : s[key];
      v.textContent = text || "";
      c.hidden = !text;
    }
    next.textContent = state.idx === scenes.length - 1 ? (state.done[state.idx] ? "Finished" : "Mark complete") : (state.done[state.idx] ? "Next scene" : "Mark complete, next scene");
    prev.disabled = state.idx === 0 && !hasPre;
    if (animate && !reduceMotion) {
      stageEl.classList.remove("rh-in", "from-left", "from-right");
      void stageEl.offsetWidth;
      stageEl.classList.add("rh-in", state.idx < lastIdx ? "from-left" : "from-right");
    }
    lastIdx = state.idx;
    sceneHeads.forEach((x, i) => x.classList.toggle("rh-here", i === state.idx));
    if (state.notes) followNotes();
    tick(true);
  }

  function followNotes() {
    const target = sceneHeads[state.idx];
    if (target) notesBody.scrollTo({ top: target.offsetTop - 12, behavior: reduceMotion ? "auto" : "smooth" });
  }

  function setNotes(open) {
    state.notes = open;
    dialog.classList.toggle("notes-open", open);
    notes.inert = !open;
    notesBtn.setAttribute("aria-expanded", String(open));
    notesBtn.classList.toggle("on", open);
    if (open) window.setTimeout(followNotes, reduceMotion ? 0 : 320);
  }

  function tick(onlyPaint) {
    if (!onlyPaint && state.running) { state.elapsed += 1; state.sceneElapsed[state.idx] += 1; }
    clock.textContent = fmt(state.elapsed);
    toggle.textContent = state.running ? "Pause" : (state.elapsed ? "Resume" : "Start");
    clockWrap.classList.toggle("running", state.running);
    fill.style.width = total ? `${Math.min(100, (state.elapsed / total) * 100)}%` : `${(state.done.filter(Boolean).length / scenes.length) * 100}%`;
    if (state.idx === -1) return;
    const s = scenes[state.idx];
    const budget = (s.minutes || 0) * 60;
    const used = state.sceneElapsed[state.idx];
    sceneClock.textContent = budget ? `This scene: ${fmt(used)} of ${fmt(budget)}${used > budget ? " · running long" : ""}` : `This scene: ${fmt(used)}`;
    sceneClock.classList.toggle("over", budget > 0 && used > budget);
  }

  function go(i) {
    const n = Math.max(hasPre ? -1 : 0, Math.min(scenes.length - 1, i));
    if (n === state.idx) return;
    state.idx = n; paint(true); main.focus({ preventScroll: true });
  }
  function toggleTimer() {
    state.running = !state.running;
    clearInterval(timer);
    if (state.running) timer = setInterval(() => tick(false), 1000);
    tick(true);
  }
  function shut() {
    if (reduceMotion) return dialog.close();
    dialog.classList.add("rh-leaving");
    window.setTimeout(() => dialog?.close(), 220);
  }

  toggle.addEventListener("click", toggleTimer);
  prev.addEventListener("click", () => go(state.idx - 1));
  next.addEventListener("click", () => {
    if (state.idx === -1) { go(0); if (!state.running) toggleTimer(); return; }
    state.done[state.idx] = true;
    if (state.idx < scenes.length - 1) go(state.idx + 1);
    else paint(false);
  });
  notesBtn.addEventListener("click", () => setNotes(!state.notes));
  notesClose.addEventListener("click", () => { setNotes(false); notesBtn.focus(); });
  close.addEventListener("click", shut);
  dialog.addEventListener("cancel", (e) => { if (state.notes) { e.preventDefault(); setNotes(false); } });
  dialog.addEventListener("close", () => { clearInterval(timer); dialog.remove(); dialog = null; document.body.classList.remove("rh-open"); });
  dialog.addEventListener("keydown", (e) => {
    if (e.target.closest("input, textarea, select")) return;
    if (e.key === " " && !e.target.closest("button")) { e.preventDefault(); toggleTimer(); }
    else if (e.key === "ArrowRight") { e.preventDefault(); go(state.idx + 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); go(state.idx - 1); }
    else if (e.key.toLowerCase() === "n" && !e.metaKey && !e.ctrlKey) { e.preventDefault(); setNotes(!state.notes); }
  });
  main.tabIndex = -1;

  document.body.classList.add("rh-open");
  dialog.showModal();
  if (!reduceMotion) dialog.classList.add("rh-enter");
  paint(true);
  main.focus({ preventScroll: true });
}
