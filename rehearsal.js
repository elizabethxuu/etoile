// Rehearsal mode: walk an Overture scene by scene with a timer.
// Runs entirely in the browser. Model output is only ever set as textContent.

const FIELD_NAMES = {
  "hook": "hook",
  "click": "click",
  "spotlight": "spotlight",
  "land it": "land",
  "expect pushback": "pushback",
};

const clean = (s) => s
  .replace(/\*\*([^*]+)\*\*/g, "$1")
  .replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, "$1$2")
  .replace(/`([^`]+)`/g, "$1")
  .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, "$1")
  .trim();

// Returns [{ num, title, persona, minutes, hook, click, spotlight, land, pushback, notes[] }]
export function parseScenes(md) {
  const lines = (md || "").replace(/\r/g, "").split("\n");
  const scenes = [];
  let cur = null;
  for (const raw of lines) {
    const line = raw.trim();
    const head = line.match(/^#{2,4}\s*Scene\s+(\d+)\s*[·:\-–—]\s*(.+)$/i);
    if (head) {
      const parts = head[2].split(/\s*·\s*/);
      cur = { num: Number(head[1]), title: clean(parts[0] || `Scene ${head[1]}`), persona: "", minutes: 0, notes: [] };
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
      const key = FIELD_NAMES[field[1].trim().toLowerCase()];
      if (key) { cur[key] = clean(field[2]); continue; }
    }
    if (/persona switch/i.test(bullet)) continue;
    cur.notes.push(clean(bullet.replace(/^[^\w“"'(]+/u, "")));
  }
  return scenes.filter((s) => s.hook || s.click || s.land);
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

let dialog = null;

export function openRehearsal(scenes, title = "Your Overture") {
  if (!scenes.length) return;
  dialog?.remove();
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const total = scenes.reduce((a, s) => a + (s.minutes || 0), 0) * 60;
  const state = { idx: 0, done: scenes.map(() => false), running: false, elapsed: 0, sceneElapsed: scenes.map(() => 0) };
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
  const clock = el("span", "rh-clock", "00:00");
  clock.setAttribute("aria-live", "off");
  const of = el("span", "rh-of", total ? `of ${fmt(total)}` : "");
  const toggle = el("button", "rh-toggle", "Start");
  toggle.type = "button";
  right.append(clock, of, toggle);
  top.append(left, right);
  const bar = el("div", "rh-progress");
  const fill = el("div", "rh-progress-fill");
  bar.append(fill);

  // Body
  const body = el("div", "rh-body");
  const nav = el("nav", "rh-scenes");
  nav.setAttribute("aria-label", "Scenes");
  const count = el("p", "rh-count");
  nav.append(count);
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
  const meta = el("p", "rh-meta");
  const h = el("h2", "rh-title");
  const hook = el("p", "rh-hook");
  const grid = el("div", "rh-grid");
  const cards = {};
  for (const [key, label] of [["click", "Click"], ["spotlight", "Spotlight"], ["land", "Land it"], ["pushback", "If they push back"]]) {
    const c = el("div", "rh-card");
    const v = el("p", "rh-card-text");
    c.append(el("p", "rh-card-label", label), v);
    grid.append(c);
    cards[key] = { c, v };
  }
  const sceneClock = el("p", "rh-scene-clock");
  const actions = el("div", "rh-actions");
  const prev = el("button", "rh-btn ghost", "Previous");
  const next = el("button", "rh-btn solid", "Mark complete, next scene");
  prev.type = next.type = "button";
  actions.append(prev, next, el("span", "rh-keys", "Space to start or pause · ← → to move"));
  main.append(meta, h, hook, grid, sceneClock, actions);
  body.append(nav, main);
  dialog.append(top, bar, body);
  document.body.append(dialog);

  function paint() {
    const s = scenes[state.idx];
    const doneCount = state.done.filter(Boolean).length;
    count.textContent = `${doneCount} of ${scenes.length} scenes complete`;
    sceneButtons.forEach(({ b, mark }, i) => {
      b.classList.toggle("current", i === state.idx);
      b.classList.toggle("done", state.done[i]);
      b.setAttribute("aria-current", i === state.idx ? "step" : "false");
      mark.textContent = state.done[i] ? "✓" : String(i + 1);
    });
    meta.textContent = [`Scene ${s.num || state.idx + 1}`, s.minutes ? `${s.minutes} min` : "", s.persona].filter(Boolean).join(" · ");
    h.textContent = s.title;
    hook.textContent = s.hook || s.land || "";
    for (const [key, { c, v }] of Object.entries(cards)) {
      const text = key === "land" && !s.hook ? "" : s[key];
      v.textContent = text || "";
      c.hidden = !text;
    }
    next.textContent = state.idx === scenes.length - 1 ? (state.done[state.idx] ? "Finished" : "Mark complete") : (state.done[state.idx] ? "Next scene" : "Mark complete, next scene");
    prev.disabled = state.idx === 0;
    tick(true);
  }

  function tick(onlyPaint) {
    if (!onlyPaint && state.running) { state.elapsed += 1; state.sceneElapsed[state.idx] += 1; }
    clock.textContent = fmt(state.elapsed);
    toggle.textContent = state.running ? "Pause" : (state.elapsed ? "Resume" : "Start");
    fill.style.width = total ? `${Math.min(100, (state.elapsed / total) * 100)}%` : `${(state.done.filter(Boolean).length / scenes.length) * 100}%`;
    const s = scenes[state.idx];
    const budget = (s.minutes || 0) * 60;
    const used = state.sceneElapsed[state.idx];
    sceneClock.textContent = budget ? `This scene: ${fmt(used)} of ${fmt(budget)}${used > budget ? " · running long" : ""}` : `This scene: ${fmt(used)}`;
    sceneClock.classList.toggle("over", budget > 0 && used > budget);
  }

  function go(i) { state.idx = Math.max(0, Math.min(scenes.length - 1, i)); paint(); main.focus({ preventScroll: true }); }
  function toggleTimer() {
    state.running = !state.running;
    clearInterval(timer);
    if (state.running) timer = setInterval(() => tick(false), 1000);
    tick(true);
  }

  toggle.addEventListener("click", toggleTimer);
  prev.addEventListener("click", () => go(state.idx - 1));
  next.addEventListener("click", () => {
    state.done[state.idx] = true;
    if (state.idx < scenes.length - 1) go(state.idx + 1);
    else paint();
  });
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => { clearInterval(timer); dialog.remove(); dialog = null; document.body.classList.remove("rh-open"); });
  dialog.addEventListener("keydown", (e) => {
    if (e.target.closest("input, textarea, select")) return;
    if (e.key === " " && !e.target.closest("button")) { e.preventDefault(); toggleTimer(); }
    else if (e.key === "ArrowRight") { e.preventDefault(); go(state.idx + 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); go(state.idx - 1); }
  });
  main.tabIndex = -1;

  document.body.classList.add("rh-open");
  dialog.showModal();
  if (!reduceMotion) dialog.classList.add("rh-enter");
  paint();
  main.focus({ preventScroll: true });
}
