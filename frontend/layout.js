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
const SWATCHES = ["#0a84ff", "#5e5ce6", "#bf5af2", "#ff375f", "#ff9f0a", "#30d158"];

let prefs = { pos: {}, hidden: [], accent: "#0a84ff", shape: "round", blur: 24, tint: 35, auto: true, animations: true, snap: false };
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

function applyAppearance() {
  const root = document.documentElement;
  root.style.setProperty("--accent", prefs.accent);
  root.style.setProperty("--blur", `${prefs.blur}px`);
  root.style.setProperty("--tint", prefs.tint / 100);
  // Voile teinté par la couleur moyenne du fond ; fond clair : verre clair et écriture foncée.
  const tone = prefs.auto && prefs.wallpaper ? prefs.tone : null;
  const [r, g, b] = tone?.rgb ?? [0, 0, 0];
  const k = tone?.light ? (c) => c + (255 - c) * 0.75 : (c) => c * 0.35;
  root.style.setProperty("--tint-rgb", [r, g, b].map((c) => Math.round(tone ? k(c) : 0)).join(", "));
  document.body.classList.toggle("light-ui", Boolean(tone?.light));
  byId("auto-toggle").checked = prefs.auto;
  byId("wallpaper").style.backgroundImage = prefs.wallpaper ? `url(/api/wallpaper?v=${prefs.wallpaper})` : "";
  document.body.dataset.shape = prefs.shape;
  document.body.classList.toggle("no-anim", !prefs.animations);
  byId("accent-input").value = prefs.accent;
  byId("blur-range").value = prefs.blur;
  byId("tint-range").value = prefs.tint;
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
byId("blur-range").addEventListener("input", (e) => {
  prefs.blur = Number(e.target.value);
  applyAppearance();
  savePrefs();
});
byId("tint-range").addEventListener("input", (e) => {
  prefs.tint = Number(e.target.value);
  applyAppearance();
  savePrefs();
});
// Couleur moyenne et luminosité de l'image (0 à 1).
async function analyze(blob) {
  const bmp = await createImageBitmap(blob, { resizeWidth: 32, resizeHeight: 32 });
  const ctx = new OffscreenCanvas(32, 32).getContext("2d");
  ctx.drawImage(bmp, 0, 0);
  const px = ctx.getImageData(0, 0, 32, 32).data;
  const sum = [0, 0, 0];
  for (let i = 0; i < px.length; i += 4) for (let c = 0; c < 3; c++) sum[c] += px[i + c];
  const rgb = sum.map((s) => Math.round(s / (px.length / 4)));
  const lum = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
  return { rgb, light: lum > 0.55, lum };
}
byId("auto-toggle").addEventListener("change", (e) => {
  prefs.auto = e.target.checked;
  applyAppearance();
  savePrefs();
});
byId("wallpaper-pick").addEventListener("click", () => byId("wallpaper-file").click());
byId("wallpaper-file").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  const msg = byId("wallpaper-msg");
  const res = await fetch("/api/wallpaper", { method: "PUT", body: file }).catch(() => null);
  if (res?.ok) {
    prefs.wallpaper = Date.now();
    const tone = await analyze(file).catch(() => null);
    if (tone) {
      prefs.tone = { rgb: tone.rgb, light: tone.light };
      prefs.tint = tone.light ? 40 : Math.round(20 + 50 * tone.lum);
    }
    msg.textContent = "";
    applyAppearance();
    savePrefs();
  } else {
    msg.textContent = res ? (await res.json().catch(() => ({}))).detail ?? "Envoi impossible" : "Serveur injoignable";
  }
});
byId("wallpaper-reset").addEventListener("click", async () => {
  await fetch("/api/wallpaper", { method: "DELETE" }).catch(() => {});
  delete prefs.wallpaper;
  delete prefs.tone;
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
const ready = async () => {
  // Fond d'écran déjà en place mais jamais analysé (ancienne version).
  if (prefs.wallpaper && !prefs.tone) {
    const blob = await fetch("/api/wallpaper").then((r) => r.blob()).catch(() => null);
    const tone = blob && await analyze(blob).catch(() => null);
    if (tone) {
      prefs.tone = { rgb: tone.rgb, light: tone.light };
      savePrefs();
    }
  }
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
    if (!(saved.blur >= 0 && saved.blur <= 50)) delete saved.blur;
    if (!(saved.tint >= 0 && saved.tint <= 80)) delete saved.tint;
    if (!Number.isFinite(saved.wallpaper)) delete saved.wallpaper;
    const rgb = saved.tone?.rgb;
    if (!(Array.isArray(rgb) && rgb.length === 3 && rgb.every((c) => c >= 0 && c <= 255))) delete saved.tone;
    if (typeof saved.auto !== "boolean") delete saved.auto;
    if (!Number.isFinite(saved.weather?.lat) || !Number.isFinite(saved.weather?.lon)) delete saved.weather;
    const pos = Object.fromEntries(Object.entries(saved.pos ?? {}).filter(([, p]) =>
      [p?.x, p?.y, p?.w, p?.h].every(Number.isFinite)));
    prefs = { ...prefs, ...saved, pos };
  })
  .catch(() => {})
  .finally(ready);
