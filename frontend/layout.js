// Menu, disposition libre (position et taille en pixels) et cartes agrandies.
const dashboard = document.getElementById("dashboard");
const cards = [...dashboard.querySelectorAll(".card")];
const byId = (id) => document.getElementById(id);

const LABELS = {
  clock: "Horloge",
  weather: "Météo",
  "cpu-ram": "CPU / RAM",
  "sensors-card": "Capteurs",
  "media-card": "Musique",
  storage: "Stockage",
  "battery-card": "Batterie",
};
// Taille initiale [largeur, hauteur] ; ensuite tout est modifiable à la main.
const DEFAULT_SIZE = {
  clock: [300, 190],
  weather: [300, 340],
  "cpu-ram": [616, 270],
  "sensors-card": [300, 240],
  "media-card": [300, 240],
  storage: [300, 200],
  "battery-card": [300, 150],
};
const COL_W = 300;
const GAP = 16;
const MIN_W = 180;
const MIN_H = 110;
const SWATCHES = ["#4ade80", "#a3e635", "#2dd4bf", "#fbbf24", "#fb923c", "#f472b6"];

let prefs = { pos: {}, hidden: [], accent: "#4ade80", shape: "leaf", animations: true, snap: false };
let editing = false;
let saveTimer = null;
let zTop = 1;

window.expandedId = null;
window.getPrefs = () => prefs; // savePrefs est déjà global (déclaration de fonction)

// ---- Préférences (stockées côté serveur dans prefs.json) ----
function savePrefs() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fetch("/api/prefs", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(prefs),
    }).catch(() => {});
  }, 400);
}

function hexToRgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function applyAppearance() {
  const root = document.documentElement;
  root.style.setProperty("--accent", prefs.accent);
  root.style.setProperty("--card-border", hexToRgba(prefs.accent, 0.14));
  document.body.dataset.shape = prefs.shape;
  document.body.classList.toggle("no-anim", !prefs.animations);
  byId("accent-input").value = prefs.accent;
  byId("shape-select").value = prefs.shape;
  byId("anim-toggle").checked = prefs.animations;
  byId("snap-toggle").checked = prefs.snap;
  window.refreshDetail?.();
}

// ---- Disposition libre ----
const isShown = (card) => !prefs.hidden.includes(card.id) && !card.hidden;

// Donne une position initiale aux cartes qui n'en ont pas encore (rangement en colonnes).
function placeMissing() {
  const missing = cards.filter((c) => isShown(c) && !prefs.pos[c.id]);
  if (!missing.length) return false;

  const placed = Object.values(prefs.pos);
  const start = placed.length ? Math.max(...placed.map((p) => p.y + p.h)) + GAP : 0;
  const cols = Math.max(1, Math.floor((dashboard.clientWidth + GAP) / (COL_W + GAP)));
  const heights = Array(cols).fill(start);

  missing.forEach((card) => {
    const [w, h] = DEFAULT_SIZE[card.id] ?? [COL_W, 200];
    const span = w > COL_W && cols >= 2 ? 2 : 1;
    let best = 0;
    let bestY = Infinity;
    for (let i = 0; i + span <= cols; i++) {
      const y = Math.max(...heights.slice(i, i + span));
      if (y < bestY) [best, bestY] = [i, y];
    }
    prefs.pos[card.id] = {
      x: best * (COL_W + GAP),
      y: bestY,
      w: span === 2 ? 2 * COL_W + GAP : Math.min(COL_W, dashboard.clientWidth),
      h,
    };
    for (let i = best; i < best + span; i++) heights[i] = bestY + h + GAP;
  });
  return true;
}

// Garde la carte entièrement dans la zone visible, quelle que soit la disposition.
function clamp(p) {
  const W = dashboard.clientWidth;
  const H = dashboard.clientHeight;
  p.w = Math.min(Math.max(MIN_W, p.w), W);
  p.h = Math.min(Math.max(MIN_H, p.h), H);
  p.x = Math.min(Math.max(0, p.x), W - p.w);
  p.y = Math.min(Math.max(0, p.y), H - p.h);
}

function setGeometry(card) {
  const p = prefs.pos[card.id];
  if (!p) return;
  clamp(p);
  Object.assign(card.style, { left: `${p.x}px`, top: `${p.y}px`, width: `${p.w}px`, height: `${p.h}px` });
}

function applyLayout() {
  if (placeMissing()) savePrefs();
  cards.forEach((card, i) => {
    card.classList.toggle("hidden-pref", prefs.hidden.includes(card.id));
    card.style.setProperty("--i", i);
    setGeometry(card);
  });
  document.querySelectorAll("#card-toggles input").forEach((input) => {
    input.checked = !prefs.hidden.includes(input.dataset.id);
  });
}
window.relayout = applyLayout;

// ---- Menu déroulant ----
const menu = byId("menu");
const menuBtn = byId("menu-btn");
function setMenu(open) {
  menu.classList.toggle("open", open);
  menuBtn.setAttribute("aria-expanded", String(open));
}
menuBtn.addEventListener("click", () => setMenu(!menu.classList.contains("open")));

cards.forEach((card) => {
  const label = document.createElement("label");
  label.className = "row";
  label.innerHTML = `<input type="checkbox" data-id="${card.id}"> ${LABELS[card.id] ?? card.id}`;
  label.querySelector("input").addEventListener("change", (e) => {
    const hidden = new Set(prefs.hidden);
    e.target.checked ? hidden.delete(card.id) : hidden.add(card.id);
    prefs.hidden = [...hidden];
    applyLayout();
    savePrefs();
  });
  byId("card-toggles").appendChild(label);
});

SWATCHES.forEach((color) => {
  const b = document.createElement("button");
  b.className = "swatch";
  b.style.background = color;
  b.title = color;
  b.addEventListener("click", () => {
    prefs.accent = color;
    applyAppearance();
    savePrefs();
  });
  byId("swatches").appendChild(b);
});

byId("accent-input").addEventListener("input", (e) => {
  prefs.accent = e.target.value;
  applyAppearance();
  savePrefs();
});
byId("shape-select").addEventListener("change", (e) => {
  prefs.shape = e.target.value;
  applyAppearance();
  savePrefs();
});
byId("anim-toggle").addEventListener("change", (e) => {
  prefs.animations = e.target.checked;
  applyAppearance();
  savePrefs();
});
byId("snap-toggle").addEventListener("change", (e) => {
  prefs.snap = e.target.checked;
  savePrefs();
});
// ---- Lieu de la météo ----
function setWeatherPlace(place) {
  if (place) prefs.weather = place;
  else delete prefs.weather;
  byId("weather-results").textContent = "";
  window.loadWeather(prefs.weather ?? null);
  savePrefs();
}

async function searchCity() {
  const q = byId("weather-q").value.trim();
  const box = byId("weather-results");
  if (q.length < 2) return;
  box.textContent = "Recherche…";
  try {
    const list = await (await fetch(`/api/geocode?q=${encodeURIComponent(q)}`)).json();
    box.textContent = list.length ? "" : "Aucun résultat";
    list.forEach((p) => {
      const b = document.createElement("button");
      b.className = "btn";
      b.textContent = [p.name, p.region, p.country].filter(Boolean).join(", ");
      b.addEventListener("click", () => setWeatherPlace({ name: p.name, lat: p.latitude, lon: p.longitude }));
      box.appendChild(b);
    });
  } catch {
    box.textContent = "Recherche impossible";
  }
}
byId("weather-search").addEventListener("click", searchCity);
byId("weather-q").addEventListener("keydown", (e) => e.key === "Enter" && searchCity());
byId("weather-coords").addEventListener("click", () => {
  const lat = parseFloat(byId("weather-lat").value);
  const lon = parseFloat(byId("weather-lon").value);
  if (!(lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180)) return;
  setWeatherPlace({ name: byId("weather-q").value.trim() || `${lat.toFixed(2)}, ${lon.toFixed(2)}`, lat, lon });
});
byId("weather-reset").addEventListener("click", () => setWeatherPlace(null));

byId("reset-layout").addEventListener("click", () => {
  prefs.pos = {};
  prefs.hidden = [];
  applyLayout();
  savePrefs();
});

// ---- Mode édition : déplacer et redimensionner librement ----
cards.forEach((card) => {
  const tools = document.createElement("div");
  tools.className = "card-tools";
  tools.innerHTML = '<button data-tool="hide" title="Masquer">✕</button>';
  tools.addEventListener("click", (e) => {
    if (!e.target.closest('[data-tool="hide"]')) return;
    prefs.hidden = [...new Set([...prefs.hidden, card.id])];
    applyLayout();
    savePrefs();
  });
  card.appendChild(tools);

  const handle = document.createElement("div");
  handle.className = "resize-handle";
  handle.title = "Redimensionner";
  card.appendChild(handle);

  const close = document.createElement("button");
  close.className = "card-close";
  close.title = "Fermer";
  close.textContent = "✕";
  close.addEventListener("click", (e) => {
    e.stopPropagation();
    collapse();
  });
  card.appendChild(close);
});

byId("edit-toggle").addEventListener("change", (e) => {
  editing = e.target.checked;
  collapse();
  document.body.classList.toggle("editing", editing);
});

let action = null;
dashboard.addEventListener("pointerdown", (e) => {
  if (!editing || e.button !== 0 || e.target.closest(".card-tools")) return;
  const card = e.target.closest(".card");
  const p = card && prefs.pos[card.id];
  if (!p) return;
  action = {
    card,
    p,
    resize: e.target.classList.contains("resize-handle"),
    sx: e.clientX,
    sy: e.clientY,
    ...p,
  };
  card.setPointerCapture(e.pointerId);
  card.style.zIndex = Math.min(++zTop, 25); // reste sous le fond (30) de la carte agrandie
  card.classList.add("dragging");
  e.preventDefault();
});

dashboard.addEventListener("pointermove", (e) => {
  if (!action) return;
  const { p, card } = action;
  const snap = (v) => (prefs.snap ? Math.round(v / 10) * 10 : Math.round(v));
  const dx = e.clientX - action.sx;
  const dy = e.clientY - action.sy;
  if (action.resize) {
    p.w = snap(action.w + dx);
    p.h = snap(action.h + dy);
    p.w = Math.min(p.w, dashboard.clientWidth - p.x);
    p.h = Math.min(p.h, dashboard.clientHeight - p.y);
  } else {
    p.x = snap(action.x + dx);
    p.y = snap(action.y + dy);
  }
  setGeometry(card);
  if (action.resize) window.drawCpu?.();
});

function endAction() {
  if (!action) return;
  action.card.classList.remove("dragging");
  action = null;
  window.drawCpu?.();
  savePrefs();
}
dashboard.addEventListener("pointerup", endAction);
dashboard.addEventListener("pointercancel", endAction);

// ---- Carte agrandie ----
const backdrop = byId("backdrop");

function expand(card) {
  if (window.expandedId) return;
  card.classList.add("expanded");
  backdrop.classList.add("show");
  document.body.classList.add("expanded-open");
  window.expandedId = card.id;
  window.refreshDetail?.();
}

function collapse() {
  const card = window.expandedId && byId(window.expandedId);
  if (!card) return;
  card.classList.remove("expanded");
  backdrop.classList.remove("show");
  document.body.classList.remove("expanded-open");
  window.expandedId = null;
  window.refreshDetail?.();
}

dashboard.addEventListener("click", (e) => {
  if (editing || e.target.closest("button, input, a, select")) return;
  const card = e.target.closest(".card");
  if (card) expand(card);
});
backdrop.addEventListener("click", collapse);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    collapse();
    setMenu(false);
  }
});

window.addEventListener("resize", () => {
  applyLayout();
  window.drawCpu?.();
  savePrefs();
});

// ---- Démarrage : on attend les préférences pour ne pas écraser prefs.json par les valeurs par défaut ----
dashboard.style.visibility = "hidden";
const ready = () => {
  applyLayout();
  applyAppearance();
  window.initClock();
  window.loadWeather(prefs.weather ?? null);
  dashboard.style.visibility = "";
};
fetch("/api/prefs")
  .then((r) => r.json())
  .then((saved) => {
    // Ignore les valeurs invalides d'un prefs.json modifié à la main.
    if (!Array.isArray(saved.hidden)) delete saved.hidden;
    if (!/^#[0-9a-f]{6}$/i.test(saved.accent)) delete saved.accent;
    if (!["leaf", "round", "square"].includes(saved.shape)) delete saved.shape;
    if (!Number.isFinite(saved.weather?.lat) || !Number.isFinite(saved.weather?.lon)) delete saved.weather;
    const pos = Object.fromEntries(Object.entries(saved.pos ?? {}).filter(([, p]) =>
      [p?.x, p?.y, p?.w, p?.h].every(Number.isFinite)));
    prefs = { ...prefs, ...saved, pos };
  })
  .catch(() => {})
  .finally(ready);
