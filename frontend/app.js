const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fmtPct = (v) => (v == null ? "--" : `${Math.round(v)} %`);
const fmtGo = (b) => `${(b / 1024 ** 3).toFixed(0)} Go`;

function level(bar, percent) {
  bar.style.width = `${percent ?? 0}%`;
  bar.className = percent >= 90 ? "danger" : percent >= 75 ? "warn" : "";
}

function tickClock() {
  const now = new Date();
  $("time").textContent = now.toLocaleTimeString("fr-FR");
  $("date").textContent = now.toLocaleDateString("fr-FR", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
}
tickClock();
setInterval(tickClock, 1000);

async function loadWeather() {
  const body = $("weather-body");
  let delay = 10 * 60 * 1000;
  try {
    const w = await (await fetch("/api/weather")).json();
    if (!w.available) throw new Error("indisponible");
    body.innerHTML = `
      <div class="weather-main">${w.icon} ${Math.round(w.temperature)}°C</div>
      <div>${esc(w.label)} — ${esc(w.city)}</div>
      <div class="muted">Ressenti ${Math.round(w.feels_like)}°C · Vent ${Math.round(w.wind)} km/h</div>`;
  } catch {
    body.textContent = "Météo indisponible";
    delay = 60 * 1000; // nouvel essai rapide en cas d'échec
  }
  setTimeout(loadWeather, delay);
}
loadWeather();

const history = [];
function drawCpu() {
  const canvas = $("cpu-chart");
  const ctx = canvas.getContext("2d");
  const { width: w, height: h } = canvas;
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue("--accent");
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
  $("battery-card").hidden = !b;
  if (b) {
    $("battery-val").textContent = fmtPct(b.percent);
    $("battery-state").textContent = b.plugged ? "Sur secteur" : "Sur batterie";
    $("battery-bar").style.width = `${b.percent}%`;
  }
}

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
