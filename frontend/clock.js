// Horloge complète : heure locale, horloges mondiales, alarmes, minuteur, chronomètre.
const clockDefaults = () => ({ h12: false, seconds: true, world: ["America/New_York", "Asia/Tokyo"], alarms: [] });
const DAY_LABELS = ["D", "L", "M", "M", "J", "V", "S"];
const pad = (n) => String(n).padStart(2, "0");

function isoWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const start = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - start) / 864e5 + 1) / 7);
}

let ck = clockDefaults();
let tab = "world";
let lastFace = "";
let ctx = null;

const getPrefs = () => window.getPrefs?.() ?? {};
function persist() {
  getPrefs().clock = ck;
  window.savePrefs?.();
}

// État volatil (perdu à la fermeture de l'application)
const timer = { total: 300, end: 0, left: 300, running: false };
const sw = { start: 0, acc: 0, running: false, laps: [] };
let ringing = null;
let ringTimer = null;
let ringStop = null;

// ---- Fuseaux horaires ----
const validTz = (tz) => {
  try {
    new Intl.DateTimeFormat("fr-FR", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

function tzOffsetMin(tz, d) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(d).map((x) => [x.type, x.value]));
  return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(d / 1000) * 1000) / 60000;
}

const fmtTime = (d, tz, withSeconds = ck.seconds) => new Intl.DateTimeFormat("fr-FR", {
  timeZone: tz, hour: "2-digit", minute: "2-digit", second: withSeconds ? "2-digit" : undefined, hour12: ck.h12,
}).format(d);

const dayKey = (d, tz) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(d);

function worldInfo(tz, d) {
  const diff = (tzOffsetMin(tz, d) + d.getTimezoneOffset()) / 60;
  const a = dayKey(d, tz);
  const b = dayKey(d);
  const rel = a === b ? "Aujourd'hui" : a > b ? "Demain" : "Hier";
  const sign = diff >= 0 ? "+" : "−";
  const abs = Math.abs(diff);
  const h = Number.isInteger(abs) ? abs : abs.toFixed(2).replace(/0$/, "");
  return `${rel} · ${diff === 0 ? "même heure" : `${sign}${h} h`}`;
}

// ---- Face de la carte ----
function tickFace(now) {
  const time = fmtTime(now);
  if (time !== $("time").textContent) $("time").textContent = time;
  const date = now.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  if (date !== lastFace) {
    lastFace = date;
    $("date").textContent = date;
    $("clock-sub").textContent = `Semaine ${isoWeek(now)} · ${Intl.DateTimeFormat().resolvedOptions().timeZone}`;
  }
}

// ---- Son et alarme ----
document.addEventListener("pointerdown", () => {
  try {
    ctx ??= new AudioContext();
    ctx.resume();
  } catch { /* pas d'audio disponible */ }
});

function beep() {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = 880;
  gain.gain.setValueAtTime(0.2, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.4);
}

function ring(title) {
  stopRing();
  const box = document.createElement("div");
  box.id = "ring";
  box.innerHTML = `<div class="ring-icon">⏰</div><b></b><button class="btn" data-act="stop-ring">Arrêter</button>`;
  box.querySelector("b").textContent = title;
  document.body.appendChild(box);
  ringing = box;
  beep();
  ringTimer = setInterval(beep, 1000);
  ringStop = setTimeout(stopRing, 60000);
}

function stopRing() {
  clearInterval(ringTimer);
  clearTimeout(ringStop);
  ringing?.remove();
  ringing = null;
}
document.addEventListener("click", (e) => {
  if (e.target.closest('[data-act="stop-ring"]')) stopRing();
});

const lastFired = new Set();
function checkAlarms(now) {
  const hm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  for (const a of ck.alarms) {
    if (!a.on || a.time !== hm || (a.days.length && !a.days.includes(now.getDay()))) continue;
    const key = `${a.id}|${dayKey(now)}|${hm}`;
    if (lastFired.has(key)) continue;
    lastFired.add(key);
    ring(a.label || `Alarme ${a.time}`);
    if (!a.days.length) {
      a.on = false; // alarme ponctuelle
      persist();
      if (tab === "alarms") renderPanel();
    }
  }
}

// ---- Minuteur et chronomètre ----
const fmtDur = (s) => `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(Math.floor(s) % 60)}`;
const swMs = () => sw.acc + (sw.running ? performance.now() - sw.start : 0);
function fmtSw(ms) {
  const t = Math.floor(ms / 100);
  return `${pad(Math.floor(t / 600))}:${pad(Math.floor(t / 10) % 60)}.${t % 10}`;
}

function tickTimer() {
  if (!timer.running) return;
  timer.left = Math.max(0, (timer.end - performance.now()) / 1000);
  if (timer.left <= 0) {
    timer.running = false;
    timer.left = timer.total;
    ring("Minuteur terminé");
    if (tab === "timer") renderPanel();
  }
}

// ---- Panneau détaillé (carte agrandie) ----
const panel = () => $("clock-detail");

function analogSvg() {
  const ticks = Array.from({ length: 60 }, (_, i) => {
    const a = (i * 6 * Math.PI) / 180;
    const r1 = i % 5 ? 46 : 43;
    return `<line x1="${50 + 48 * Math.sin(a)}" y1="${50 - 48 * Math.cos(a)}" x2="${50 + r1 * Math.sin(a)}" y2="${50 - r1 * Math.cos(a)}" stroke-width="${i % 5 ? 0.4 : 1}"/>`;
  }).join("");
  return `<svg viewBox="0 0 100 100" class="analog"><circle cx="50" cy="50" r="49" class="face"/>
    <g stroke="currentColor">${ticks}</g>
    <line id="h-hand" x1="50" y1="50" x2="50" y2="28" stroke-width="2.4"/>
    <line id="m-hand" x1="50" y1="50" x2="50" y2="17" stroke-width="1.6"/>
    <line id="s-hand" x1="50" y1="56" x2="50" y2="12" stroke-width="0.8" class="sec"/>
    <circle cx="50" cy="50" r="2" class="sec-dot"/></svg>`;
}

const TABS = { world: "Horloges", alarms: "Alarmes", timer: "Minuteur", stopwatch: "Chrono" };

function worldPanel() {
  const rows = ck.world.map((tz, i) => `<div class="ck-row">
      <div><b>${esc(tz.split("/").pop().replace(/_/g, " "))}</b><div class="muted" data-info="${i}"></div></div>
      <span class="ck-time" data-tz="${i}"></span>
      <button class="mini-btn" data-act="del-tz" data-i="${i}" title="Retirer">✕</button></div>`).join("");
  const options = (Intl.supportedValuesOf?.("timeZone") ?? []).map((z) => `<option value="${esc(z)}">`).join("");
  return `<div class="ck-world">${analogSvg()}<div class="ck-list">${rows || '<div class="muted">Aucun fuseau ajouté</div>'}</div></div>
    <div class="ck-form"><input id="tz-input" list="tz-list" placeholder="Ajouter un fuseau (ex. Europe/London)"><datalist id="tz-list">${options}</datalist>
    <button class="btn" data-act="add-tz">Ajouter</button></div>`;
}

function alarmsPanel() {
  const rows = ck.alarms.map((a, i) => `<div class="ck-row">
      <div><b class="ck-time">${esc(a.time)}</b><div class="muted">${esc(a.label || "Alarme")} · ${
        a.days.length ? a.days.map((d) => DAY_LABELS[d]).join(" ") : "une fois"}</div></div>
      <label class="row"><input type="checkbox" data-act="toggle-alarm" data-i="${i}" ${a.on ? "checked" : ""}> Active</label>
      <button class="mini-btn" data-act="del-alarm" data-i="${i}" title="Supprimer">✕</button></div>`).join("");
  const days = [1, 2, 3, 4, 5, 6, 0].map((d) => `<label class="day"><input type="checkbox" value="${d}">${DAY_LABELS[d]}</label>`).join("");
  return `<div class="ck-list">${rows || '<div class="muted">Aucune alarme</div>'}</div>
    <div class="ck-form"><input type="time" id="al-time" value="07:00"><input id="al-label" placeholder="Nom (facultatif)" maxlength="40">
    <div class="days" id="al-days">${days}</div><button class="btn" data-act="add-alarm">Ajouter</button></div>`;
}

function timerPanel() {
  const presets = [1, 5, 10, 15, 30].map((m) => `<button class="btn" data-act="preset" data-s="${m * 60}">${m} min</button>`).join("");
  return `<div class="ck-big" data-live="timer"></div>
    <div class="ck-form"><input type="number" id="tm-m" min="0" max="999" value="${Math.floor(timer.total / 60)}"> min
    <input type="number" id="tm-s" min="0" max="59" value="${timer.total % 60}"> s
    <button class="btn" data-act="set-timer">Définir</button></div><div class="ck-form">${presets}</div>
    <div class="ck-form"><button class="btn" data-act="timer-toggle">${timer.running ? "Pause" : "Démarrer"}</button>
    <button class="btn" data-act="timer-reset">Réinitialiser</button></div>`;
}

function stopwatchPanel() {
  const laps = sw.laps.map((l, i) => `<div class="kv"><span>Tour ${sw.laps.length - i}</span><b>${fmtSw(l)}</b></div>`).join("");
  return `<div class="ck-big" data-live="sw"></div>
    <div class="ck-form"><button class="btn" data-act="sw-toggle">${sw.running ? "Arrêter" : "Démarrer"}</button>
    <button class="btn" data-act="sw-lap" ${sw.running ? "" : "disabled"}>Tour</button>
    <button class="btn" data-act="sw-reset">Réinitialiser</button></div>${laps}`;
}

function renderPanel() {
  if (window.expandedId !== "clock") return;
  const body = { world: worldPanel, alarms: alarmsPanel, timer: timerPanel, stopwatch: stopwatchPanel }[tab]();
  panel().innerHTML = `<div class="tabs">${Object.entries(TABS).map(([k, v]) =>
    `<button data-act="tab" data-tab="${k}" class="${k === tab ? "on" : ""}">${v}</button>`).join("")}</div>${body}`;
  updateLive(new Date());
}

function updateLive(now) {
  if (window.expandedId !== "clock") return;
  const root = panel();
  if (tab === "world") {
    const rot = (id, deg) => root.querySelector(id)?.setAttribute("transform", `rotate(${deg} 50 50)`);
    const s = now.getSeconds() + now.getMilliseconds() / 1000;
    rot("#s-hand", s * 6);
    rot("#m-hand", (now.getMinutes() + s / 60) * 6);
    rot("#h-hand", ((now.getHours() % 12) + now.getMinutes() / 60) * 30);
    ck.world.forEach((tz, i) => {
      const t = root.querySelector(`[data-tz="${i}"]`);
      const info = root.querySelector(`[data-info="${i}"]`);
      if (t) t.textContent = fmtTime(now, tz);
      if (info) info.textContent = worldInfo(tz, now);
    });
  }
  const live = root.querySelector("[data-live]");
  if (live) live.textContent = live.dataset.live === "timer" ? fmtDur(timer.left) : fmtSw(swMs());
}

// ---- Actions du panneau ----
const ACTIONS = {
  tab: (el) => { tab = el.dataset.tab; renderPanel(); },
  "add-tz": () => {
    const v = $("tz-input").value.trim();
    if (!validTz(v) || ck.world.includes(v) || ck.world.length >= 8) return;
    ck.world.push(v);
    persist();
    renderPanel();
  },
  "del-tz": (el) => { ck.world.splice(+el.dataset.i, 1); persist(); renderPanel(); },
  "add-alarm": () => {
    const time = $("al-time").value;
    if (!/^\d{2}:\d{2}$/.test(time) || ck.alarms.length >= 20) return;
    const days = [...$("al-days").querySelectorAll("input:checked")].map((i) => +i.value);
    ck.alarms.push({ id: Date.now(), time, label: $("al-label").value.trim(), days, on: true });
    ck.alarms.sort((a, b) => a.time.localeCompare(b.time));
    persist();
    renderPanel();
  },
  "toggle-alarm": (el) => { ck.alarms[+el.dataset.i].on = el.checked; persist(); },
  "del-alarm": (el) => { ck.alarms.splice(+el.dataset.i, 1); persist(); renderPanel(); },
  "set-timer": () => {
    const s = Math.min(999 * 60, Math.max(1, (+$("tm-m").value || 0) * 60 + (+$("tm-s").value || 0)));
    Object.assign(timer, { total: s, left: s, running: false });
    renderPanel();
  },
  preset: (el) => {
    const s = +el.dataset.s;
    Object.assign(timer, { total: s, left: s, running: false });
    renderPanel();
  },
  "timer-toggle": () => {
    if (timer.running) {
      tickTimer();
      timer.running = false;
    } else if (timer.left > 0) {
      timer.end = performance.now() + timer.left * 1000;
      timer.running = true;
    }
    renderPanel();
  },
  "timer-reset": () => { Object.assign(timer, { running: false, left: timer.total }); renderPanel(); },
  "sw-toggle": () => {
    if (sw.running) sw.acc = swMs();
    else sw.start = performance.now();
    sw.running = !sw.running;
    renderPanel();
  },
  "sw-lap": () => { sw.laps.unshift(swMs()); renderPanel(); },
  "sw-reset": () => { Object.assign(sw, { acc: 0, running: false, laps: [] }); renderPanel(); },
};

function onAction(e) {
  const el = e.target.closest("[data-act]");
  const act = el && ACTIONS[el.dataset.act];
  if (act) act(el);
}
$("clock").addEventListener("click", onAction);

// ---- Boucle principale ----
function tick() {
  const now = new Date();
  tickFace(now);
  tickTimer();
  checkAlarms(now);
  updateLive(now);
}

const baseRefresh = window.refreshDetail;
window.refreshDetail = () => {
  baseRefresh?.();
  renderPanel();
};

window.initClock = () => {
  ck = { ...clockDefaults(), ...(getPrefs().clock ?? {}) };
  $("clock-h12").checked = ck.h12;
  $("clock-seconds").checked = ck.seconds;
  lastFace = "";
  tick();
};

for (const [id, key] of [["clock-h12", "h12"], ["clock-seconds", "seconds"]]) {
  $(id).addEventListener("change", (e) => {
    ck[key] = e.target.checked;
    persist();
    tick();
  });
}

tick();
setInterval(tick, 100);
