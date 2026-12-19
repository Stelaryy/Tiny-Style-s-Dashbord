const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fmtPct = (v) => (v == null ? "--" : `${Math.round(v)} %`);
const fmtGo = (b) => `${(b / 1024 ** 3).toFixed(0)} Go`;
const fmtGoPrecis = (b) => `${(b / 1024 ** 3).toFixed(1)} Go`;
const kv = (k, v) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`;

let lastSnapshot = null;
let lastWeather = null;

function level(bar, percent) {
  bar.style.width = `${percent ?? 0}%`;
  bar.className = percent >= 90 ? "danger" : percent >= 75 ? "warn" : "";
}

// L'horloge est gérée par clock.js.

let weatherTimer = null;
const dayName = (iso, style = "short") => new Date(`${iso}T12:00`).toLocaleDateString("fr-FR", { weekday: style });
const hhmm = (iso) => (iso ? iso.slice(11, 16) : "--");
const COMPASS = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"];
const compass = (deg) => (deg == null ? "" : COMPASS[Math.round(deg / 45) % 8]);

// loc = {name, lat, lon} ou null pour le lieu d'après config.toml.
async function loadWeather(loc) {
  clearTimeout(weatherTimer);
  const body = $("weather-body");
  let delay = 10 * 60 * 1000;
  try {
    const q = loc ? `?lat=${loc.lat}&lon=${loc.lon}&name=${encodeURIComponent(loc.name ?? "")}` : "";
    const w = await (await fetch(`/api/weather${q}`)).json();
    lastWeather = w;
    if (!w.available) throw new Error("indisponible");
    const week = w.daily.map((d, i) => `<div class="wk"><span>${i ? esc(dayName(d.date)) : "Auj."}</span>`
      + `<span>${d.icon}</span><span><b>${Math.round(d.max)}°</b> <small class="muted">${Math.round(d.min)}°</small></span></div>`);
    body.innerHTML = `
      <div class="weather-main">${w.icon} ${Math.round(w.temperature)}°C</div>
      <div>${esc(w.label)} — ${esc(w.city)}</div>
      <div class="muted">Ressenti ${Math.round(w.feels_like)}°C · Vent ${Math.round(w.wind)} km/h</div>
      <div class="week-mini">${week.join("")}</div>`;
    if (window.expandedId === "weather") renderDetail();
  } catch {
    body.textContent = "Météo indisponible";
    delay = 60 * 1000; // nouvel essai rapide en cas d'échec
  }
  weatherTimer = setTimeout(() => loadWeather(loc), delay);
}
window.loadWeather = loadWeather;

const history = [];
function drawCpu() {
  const canvas = $("cpu-chart");
  const ctx = canvas.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
  ctx.lineWidth = 2;
  ctx.beginPath();
  history.forEach((v, i) => {
    const x = (i / 59) * w;
    const y = h - (v / 100) * h;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  });
  ctx.stroke();
}

const fmtTemp = (v) => (v == null ? "--" : `${Math.round(v)} °C`);

function renderSensors(sn) {
  $("cpu-temp").textContent = fmtTemp(sn?.cpu_temp);
  $("gpu-temp").textContent = fmtTemp(sn?.gpu_temp);
  $("fans").innerHTML = (sn?.fans ?? [])
    .map((f) => `<div class="metric"><span>${esc(f.name)}</span><b>${f.rpm} tr/min</b></div>`)
    .join("");
  $("sensors-note").textContent = sn?.cpu_temp != null
    ? ""
    : "Capteurs indisponibles (administrateur + pilote PawnIO requis)";
}

let lastTrack = null;

function renderMedia(m) {
  const cover = $("cover");
  if (!m?.available) {
    $("media-title").textContent = "Aucune lecture";
    $("media-artist").textContent = "";
    $("play-btn").textContent = "▶";
    cover.hidden = true;
    lastTrack = null;
    return;
  }
  $("media-title").textContent = m.title || "Titre inconnu";
  $("media-artist").textContent = m.artist || "";
  $("play-btn").textContent = m.playing ? "⏸" : "▶";
  const track = `${m.title}|${m.artist}`;
  if (track !== lastTrack) {
    lastTrack = track;
    cover.hidden = !m.has_cover;
    if (m.has_cover) cover.src = `/api/media/cover?t=${Date.now()}`;
  }
}

document.querySelectorAll(".controls button").forEach((btn) =>
  btn.addEventListener("click", () => fetch(`/api/media/${btn.dataset.action}`, { method: "POST" }))
);

function render(s) {
  lastSnapshot = s;
  renderMedia(s.media);
  const cpu = s.cpu?.percent;
  $("cpu-val").textContent = fmtPct(cpu);
  if (cpu != null) {
    history.push(cpu);
    if (history.length > 60) history.shift();
    drawCpu();
  }

  const ram = s.ram;
  $("ram-val").textContent = ram ? `${fmtGo(ram.used)} / ${fmtGo(ram.total)}` : "--";
  level($("ram-bar"), ram?.percent);

  $("disks").innerHTML = "";
  for (const d of s.disks ?? []) {
    const row = document.createElement("div");
    row.innerHTML = `<div class="metric"><span>${esc(d.name)}</span><b>${fmtGo(d.used)} / ${fmtGo(d.total)}</b></div>
      <div class="bar"><div></div></div>`;
    level(row.querySelector(".bar > div"), d.percent);
    $("disks").appendChild(row);
  }

  renderSensors(s.sensors);

  const b = s.battery;
  const wasHidden = $("battery-card").hidden;
  $("battery-card").hidden = !b;
  if (wasHidden !== !b) window.relayout?.();
  if (b) {
    $("battery-val").textContent = fmtPct(b.percent);
    $("battery-state").textContent = b.plugged ? "Sur secteur" : "Sur batterie";
    $("battery-bar").style.width = `${b.percent}%`;
  }

  if (window.expandedId) renderDetail();
}

function isoWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const start = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - start) / 864e5 + 1) / 7);
}

const DETAILS = {
  weather: () => {
    const w = lastWeather;
    if (!w?.available) return '<div class="muted">Aucune donnée</div>';
    const today = w.daily[0];
    const hours = (w.hourly ?? []).filter((_, i) => i % 2 === 0).map((h) =>
      `<div><div class="muted">${esc(hhmm(h.time))}</div><div>${h.icon}</div><b>${Math.round(h.temp)}°</b>`
      + `<div class="muted">${h.rain ?? 0} %</div></div>`);
    const days = w.daily.map((d, i) =>
      `<div><div class="muted">${i ? esc(dayName(d.date)) : "Auj."}</div><div>${d.icon}</div>`
      + `<b>${Math.round(d.max)}°</b> <span class="muted">${Math.round(d.min)}°</span>`
      + `<div class="muted">${d.rain ?? 0} % · ${d.rain_sum ?? 0} mm</div></div>`);
    return kv("Lieu", `${w.city}${w.country ? `, ${w.country}` : ""}`)
      + kv("Coordonnées", `${w.latitude.toFixed(2)}, ${w.longitude.toFixed(2)}`)
      + kv("Humidité", `${w.humidity} %`) + kv("Précipitations", `${w.precipitation} mm`)
      + kv("Vent", `${Math.round(w.wind)} km/h ${compass(w.wind_dir)}`)
      + kv("Pression", w.pressure == null ? "--" : `${Math.round(w.pressure)} hPa`)
      + kv("Nuages", w.clouds == null ? "--" : `${w.clouds} %`)
      + kv("Indice UV (max)", today.uv ?? "--")
      + kv("Lever / coucher du soleil", `${hhmm(today.sunrise)} / ${hhmm(today.sunset)}`)
      + `<h2>Prochaines heures</h2><div class="forecast hours">${hours.join("")}</div>`
      + `<h2>7 jours</h2><div class="forecast">${days.join("")}</div>`;
  },
  "cpu-ram": (s) => {
    const c = s?.cpu;
    const r = s?.ram;
    if (!c || !r) return "";
    const cores = (c.cores ?? []).map((p, i) =>
      `<div class="core"><div class="bar"><div style="width:${p}%"></div></div><small>${i} · ${Math.round(p)} %</small></div>`);
    return kv("Cœurs", `${c.physical ?? "--"} physiques / ${c.logical ?? "--"} logiques`)
      + kv("Fréquence", c.freq_mhz ? `${(c.freq_mhz / 1000).toFixed(2)} GHz` : "--")
      + `<div class="cores">${cores.join("")}</div>`
      + kv("RAM", `${fmtGoPrecis(r.used)} / ${fmtGoPrecis(r.total)}`)
      + kv("Swap", `${fmtGoPrecis(r.swap.used)} / ${fmtGoPrecis(r.swap.total)}`);
  },
  "sensors-card": (s) => {
    const sn = s?.sensors;
    const group = (title, list) => (list?.length
      ? `<h2>${title}</h2>${list.map((t) => kv(t.name, fmtTemp(t.value))).join("")}` : "");
    return group("CPU", sn?.cpu_temps) + group("GPU", sn?.gpu_temps)
      || '<div class="muted">Aucun capteur disponible</div>';
  },
  "media-card": (s) => {
    const m = s?.media;
    if (!m?.available) return '<div class="muted">Aucune lecture</div>';
    return kv("Album", m.album || "--") + kv("État", m.playing ? "En lecture" : "En pause");
  },
  storage: (s) => (s?.disks ?? [])
    .map((d) => kv(`${d.name} (${d.fstype})`, `${fmtGoPrecis(d.free)} libres sur ${fmtGoPrecis(d.total)}`))
    .join(""),
  "battery-card": (s) => {
    const b = s?.battery;
    if (!b) return "";
    const secs = b.secsleft;
    return kv("État", b.plugged ? "Sur secteur" : "Sur batterie")
      + kv("Temps restant", secs != null ? `${Math.floor(secs / 3600)} h ${Math.floor((secs % 3600) / 60)} min` : "--");
  },
};

// Contenu détaillé de la carte agrandie (le seul rendu tant qu'aucune carte n'est ouverte).
function renderDetail() {
  const id = window.expandedId;
  const el = id && $(id)?.querySelector(".detail");
  if (el && DETAILS[id]) el.innerHTML = DETAILS[id](lastSnapshot);
}

window.refreshDetail = () => {
  renderDetail();
  drawCpu();
};
window.addEventListener("resize", drawCpu);

// Reconnexion automatique si l'agent redémarre.
function connect() {
  const ws = new WebSocket(`ws://${location.host}/ws`);
  ws.onopen = () => ($("status").hidden = true);
  ws.onmessage = (e) => render(JSON.parse(e.data));
  ws.onclose = () => {
    $("status").hidden = false;
    setTimeout(connect, 2000);
  };
}
connect();
