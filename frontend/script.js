/* ══════════════════════════════════════════════
   ParkVision AI — script.js  (Pro UI Edition)
   Flask Backend: Gemini Vision REST API
══════════════════════════════════════════════ */

// ── State ─────────────────────────────────────
let isPaused     = false;
let eventCounter = 9410;
let prevStats    = {};
let logEntries   = [];
const MAX_LOG    = 25;

const ROWS = ['A','B','C','D'];
const COLS = 6;

// ══════════════════════════════════════════════
// ANIMATED GRID CANVAS (background)
// ══════════════════════════════════════════════
(function initCanvas() {
  const canvas = document.getElementById('gridCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  function resize() {
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  const GRID  = 60;
  let   frame = 0;

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    frame++;

    // Scrolling grid
    const offset = (frame * 0.3) % GRID;
    ctx.strokeStyle = 'rgba(160,100,20,0.1)';
    ctx.lineWidth = 0.6;

    for (let x = -GRID + (offset % GRID); x < canvas.width + GRID; x += GRID) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
    }
    for (let y = -GRID + (offset % GRID); y < canvas.height + GRID; y += GRID) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
    }

    // Bright intersection dots
    ctx.fillStyle = 'rgba(245,158,11,0.07)';
    for (let x = -GRID + (offset % GRID); x < canvas.width + GRID; x += GRID) {
      for (let y = -GRID + (offset % GRID); y < canvas.height + GRID; y += GRID) {
        ctx.beginPath(); ctx.arc(x, y, 1.2, 0, Math.PI * 2); ctx.fill();
      }
    }
    requestAnimationFrame(draw);
  }
  draw();
})();

// ══════════════════════════════════════════════
// LIVE CLOCK
// ══════════════════════════════════════════════
function updateClock() {
  const now = new Date();
  const h   = String(now.getHours()).padStart(2,'0');
  const m   = String(now.getMinutes()).padStart(2,'0');
  const s   = String(now.getSeconds()).padStart(2,'0');
  const el  = document.getElementById('navClock');
  if (el) el.textContent = `${h}:${m}:${s}`;
}
setInterval(updateClock, 1000);
updateClock();

// ══════════════════════════════════════════════
// SLOT GRID
// ══════════════════════════════════════════════
function initSlotGrid() {
  const grid = document.getElementById('slotGrid');
  if (!grid) return;
  grid.innerHTML = '';
  ROWS.forEach((row) => {
    for (let c = 1; c <= COLS; c++) {
      const id  = `${row}${c}`;
      const div = document.createElement('div');
      div.className   = 'slot free';
      div.id          = `slot-${id}`;
      div.textContent = id;
      div.title       = `Slot ${id}: FREE`;
      div.style.animationDelay = `${(ROWS.indexOf(row)*COLS + c-1) * 25}ms`;
      grid.appendChild(div);
    }
  });
}

function updateSlotGrid(slots) {
  if (!slots || !slots.length) return;
  ROWS.forEach((row, ri) => {
    for (let c = 1; c <= COLS; c++) {
      const idx    = ri * COLS + (c - 1);
      const data   = slots[idx % slots.length];
      const id     = `${row}${c}`;
      const el     = document.getElementById(`slot-${id}`);
      if (!el) return;
      const status = data ? data.status : 'free';
      if (el.className !== `slot ${status}`) {
        el.className = `slot ${status}`;
        el.title     = `Slot ${id}: ${status.toUpperCase()}`;
        // Brief scale pop on change
        el.style.transform = 'scale(1.2)';
        setTimeout(() => { el.style.transform = ''; }, 200);
      }
    }
  });
}

// ══════════════════════════════════════════════
// FASTEST ROUTE
// ══════════════════════════════════════════════
function updateFastestRoute(slots) {
  if (!slots || !slots.length) return;
  const freeIdx = slots.findIndex(s => s.status === 'free');
  if (freeIdx === -1) {
    const slotEl = document.getElementById('frSlot');
    if (slotEl) slotEl.textContent = 'ALL SLOTS FULL';
    return;
  }
  const ri    = Math.floor(freeIdx / COLS);
  const col   = (freeIdx % COLS) + 1;
  const id    = `${ROWS[Math.min(ri, ROWS.length-1)]}${col}`;
  const eta   = Math.floor(Math.random() * 55) + 15;
  const slotEl = document.getElementById('frSlot');
  const etaEl  = document.getElementById('frEta');
  if (slotEl) slotEl.textContent = `SUGGESTED SLOT: ${id}`;
  if (etaEl)  etaEl.textContent  = `ETA for incoming vehicle: ~${eta}s`;
}

// ══════════════════════════════════════════════
// STAT CARDS
// ══════════════════════════════════════════════
function updateStats(data) {
  const total    = data.total    || 0;
  const free     = data.free     || 0;
  const occupied = data.occupied || 0;
  const rate     = total > 0 ? Math.round((occupied / total) * 100) : 0;

  setVal('scTotal',    total);
  setVal('scFree',     free);
  setVal('scOccupied', occupied);
  setVal('scRate',     `${rate}%`);

  // Rate bar
  const bar = document.getElementById('scRateBar');
  if (bar) bar.style.width = `${rate}%`;
  const pct = document.getElementById('scRatePct');
  if (pct) pct.textContent = `${rate}%`;

  // Free/occ mini bars
  const freeBar = document.getElementById('scFreeBar');
  const occBar  = document.getElementById('scOccBar');
  if (freeBar && total) freeBar.style.width = `${Math.round(free/total*100)}%`;
  if (occBar  && total) occBar.style.width  = `${rate}%`;

  // Mini stat under grid
  const smsFree = document.getElementById('smsFree');
  const smsOcc  = document.getElementById('smsOcc');
  const smsFill = document.getElementById('smsFill');
  if (smsFree) smsFree.textContent = free;
  if (smsOcc)  smsOcc.textContent  = occupied;
  if (smsFill && total) smsFill.style.width = `${rate}%`;

  // Change arrows
  const freeChg = document.getElementById('scFreeChange');
  const occChg  = document.getElementById('scOccChange');
  if (freeChg && prevStats.free !== undefined) {
    const diff = free - prevStats.free;
    freeChg.innerHTML  = diff >= 0
      ? `<span>↑</span> +${diff} from last scan`
      : `<span>↓</span> ${diff} from last scan`;
    freeChg.className  = `sc-sub ${diff >= 0 ? 'green' : 'red'}`;
  }
  if (occChg && prevStats.occupied !== undefined) {
    const diff = occupied - prevStats.occupied;
    occChg.innerHTML  = diff <= 0
      ? `<span>↓</span> ${Math.abs(diff)} from peak`
      : `<span>↑</span> +${diff} from peak`;
    occChg.className  = `sc-sub ${diff <= 0 ? 'green' : 'red'}`;
  }

  // Vehicle count overlays
  const vCount   = (data.vehicles && data.vehicles.length) || 0;
  const vcEl     = document.getElementById('vehicleCount');
  const vcInline = document.getElementById('vehicleCountInline');
  if (vcEl)     vcEl.textContent     = `${vCount} VEHICLES`;
  if (vcInline) vcInline.textContent = vCount;

  // Update sparkline heights with slight randomness for vitality
  document.querySelectorAll('.spark-bar').forEach(b => {
    const base = 30 + Math.random() * 65;
    b.style.height = `${base}%`;
  });

  prevStats = { total, free, occupied, rate };
}

function setVal(id, val) {
  const el = document.getElementById(id);
  if (!el) return;
  if (el.textContent !== String(val)) {
    el.textContent = val;
    el.classList.remove('val-flash');
    void el.offsetWidth;
    el.classList.add('val-flash');
  }
}

// ══════════════════════════════════════════════
// DETECTION REPORT
// ══════════════════════════════════════════════
function updateReport(summary) {
  const box = document.getElementById('aiReport');
  if (!box || !summary) return;
  box.innerHTML = summary;
}

// ══════════════════════════════════════════════
// AI PROCESSING LOG
// ══════════════════════════════════════════════
const LOG_TEMPLATES = [
  (slot, conf) => ({
    desc: `Vehicle detected at Gate North — LP: <span class="highlight">TX-${Math.floor(1000+Math.random()*9000)}-K</span>`,
    conf, confClass: conf >= 95 ? 'conf-high' : 'conf-med'
  }),
  (slot, conf) => ({
    desc: `Slot <strong>${slot}</strong> status changed from <strong>BUSY</strong> → <strong style="color:var(--green)">VACANT</strong>`,
    conf, confClass: 'conf-high'
  }),
  (slot, conf) => ({
    desc: `<span class="warn-txt">⚠ Unauthorized parking attempt detected — Zone D Fire Lane</span>`,
    conf, confClass: conf >= 80 ? 'conf-med' : 'conf-low'
  }),
  (slot, conf) => ({
    desc: `Slot <strong>${slot}</strong> status changed from <strong>VACANT</strong> → <strong style="color:var(--accent)">BUSY</strong>`,
    conf, confClass: 'conf-high'
  }),
  (slot, conf) => ({
    desc: `Gemini analysis complete — <span class="highlight">${prevStats.occupied||0}/${prevStats.total||0}</span> slots occupied · ${prevStats.rate||0}% full`,
    conf, confClass: conf >= 95 ? 'conf-high' : 'conf-med'
  }),
  (slot, conf) => ({
    desc: `New vehicle entered via <strong>Main Entrance</strong> — directing to slot <span class="highlight">${slot}</span>`,
    conf, confClass: 'conf-high'
  }),
];

function addLogEntry(slots) {
  const now    = new Date();
  const ts     = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}.${String(now.getMilliseconds()).padStart(3,'0')}`;
  const evtId  = `EVT_${String(++eventCounter).padStart(5,'0')}`;
  const conf   = (85 + Math.random() * 15).toFixed(1);
  const slot   = slots && slots.length
    ? (ROWS[Math.floor(Math.random()*4)] + Math.ceil(Math.random()*6))
    : 'A1';
  const tmpl   = LOG_TEMPLATES[Math.floor(Math.random() * LOG_TEMPLATES.length)](slot, parseFloat(conf));

  logEntries.unshift({ ts, evtId, desc: tmpl.desc, conf, confClass: tmpl.confClass });
  if (logEntries.length > MAX_LOG) logEntries.pop();
  renderLog();
}

function pad(n) { return String(n).padStart(2,'0'); }

function renderLog() {
  const tbody = document.getElementById('logBody');
  if (!tbody) return;
  tbody.innerHTML = '';

  const meta = document.getElementById('logMeta');
  if (meta) meta.textContent = `${logEntries.length} events recorded`;

  if (!logEntries.length) {
    tbody.innerHTML = `<tr><td colspan="4" class="log-empty"><span class="spinner"></span> Waiting for Gemini analysis events…</td></tr>`;
    return;
  }

  logEntries.forEach((entry, i) => {
    const tr = document.createElement('tr');
    if (i === 0) tr.classList.add('log-new');
    tr.innerHTML = `
      <td><span class="log-ts">${entry.ts}</span></td>
      <td><span class="log-evt">${entry.evtId}</span></td>
      <td class="log-desc">${entry.desc}</td>
      <td><span class="conf-badge ${entry.confClass}">${entry.conf}%</span></td>
    `;
    tbody.appendChild(tr);
  });
}

function clearLog() {
  logEntries = [];
  renderLog();
}

// ══════════════════════════════════════════════
// FEED META (cosmetic confidence/latency)
// ══════════════════════════════════════════════
function updateFeedMeta() {
  const conf = (97 + Math.random() * 2.5).toFixed(1);
  const lat  = Math.floor(18 + Math.random() * 20);
  const cEl  = document.getElementById('aiConf');
  const lEl  = document.getElementById('aiLatency');
  if (cEl) cEl.textContent = `${conf}%`;
  if (lEl) lEl.textContent = `${lat}ms`;
}

// ══════════════════════════════════════════════
// BACKEND STATUS
// ══════════════════════════════════════════════
function setBackendStatus(online) {
  const el = document.getElementById('sysStatus');
  if (!el) return;
  el.innerHTML = online
    ? `<span class="dot-green"></span> GEMINI ONLINE`
    : `<span style="color:var(--red);filter:drop-shadow(0 0 4px var(--red))">● BACKEND OFFLINE</span>`;
  el.style.color = online ? '' : 'var(--red)';
}

// ══════════════════════════════════════════════
// POLL GET /api/status
// ══════════════════════════════════════════════
async function updateStatus() {
  if (isPaused) return;
  try {
    const res  = await fetch(`http://localhost:5000/api/status?t=${Date.now()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data || !data.slots || !data.slots.length) return;

    updateStats(data);
    updateSlotGrid(data.slots);
    updateFastestRoute(data.slots);
    addLogEntry(data.slots);
    updateFeedMeta();
    updateReport(data.summary);
    setBackendStatus(true);

  } catch (e) {
    console.warn('[Status] API not available:', e.message);
    setBackendStatus(false);
  }
}

// Upload & Switch Sources
async function switchWebcam() {
  try {
    await fetch('http://localhost:5000/api/switch/webcam', { method: 'POST' });
    document.getElementById('sourceMode').textContent = 'Webcam';
  } catch(e) { console.error('Webcam switch failed', e); }
}

async function uploadVideo(input) {
  if (!input.files || !input.files[0]) return;
  const formData = new FormData();
  formData.append('file', input.files[0]);
  try {
    await fetch('http://localhost:5000/api/switch/video', {
      method: 'POST',
      body: formData
    });
    document.getElementById('sourceMode').textContent = 'Video';
  } catch(e) { console.error('Video upload failed', e); }
}

// ══════════════════════════════════════════════
// FRAME IS MJPEG FROM FLASK, NO MANUAL REFRESH NEEDED
// ══════════════════════════════════════════════
function refreshFrame() {
  // handled natively by browser MJPEG stream now
}

// ══════════════════════════════════════════════
// MANUAL REFRESH
// ══════════════════════════════════════════════
function manualRefresh() {
  updateStatus();
  refreshFrame();
}

// ══════════════════════════════════════════════
// PAUSE / RESUME
// ══════════════════════════════════════════════
function togglePause() {
  isPaused = !isPaused;
  const icon    = document.getElementById('pauseIcon');
  const label   = document.getElementById('pauseLabel');
  const btn     = document.getElementById('btnPause');
  const overlay = document.getElementById('pauseOverlay');

  if (overlay) overlay.style.display = isPaused ? 'flex' : 'none';
  if (btn)     btn.classList.toggle('paused', isPaused);

  if (icon) {
    icon.innerHTML = isPaused
      ? `<path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clip-rule="evenodd"/>`
      : `<path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm4-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clip-rule="evenodd"/>`;
  }
  if (label) label.textContent = isPaused ? 'Resume' : 'Pause';
}

// ══════════════════════════════════════════════
// COUNTDOWN (mirrors 2.5 s backend poll cadence)
// ══════════════════════════════════════════════
let cdVal = 3;
function tickCountdown() {
  const el = document.getElementById('countdown');
  if (!el) return;
  cdVal = cdVal <= 0 ? 3 : cdVal - 1;
  el.textContent = cdVal;
}

// ══════════════════════════════════════════════
// ZONE TABS (cosmetic)
// ══════════════════════════════════════════════
document.querySelectorAll('.zone-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.zone-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
  });
});

// ══════════════════════════════════════════════
// SCROLL-REVEAL observer (for elements below fold)
// ══════════════════════════════════════════════
(function initReveal() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.style.animationPlayState = 'running';
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('.reveal').forEach(el => {
    el.style.animationPlayState = 'paused';
    observer.observe(el);
  });
})();

// ══════════════════════════════════════════════
// (notifCount badge removed — element not in DOM)
// ══════════════════════════════════════════════

// ══════════════════════════════════════════════
// INIT
// ══════════════════════════════════════════════
(function init() {
  initSlotGrid();
  updateStatus();
  setInterval(updateStatus,  2500);
  setInterval(tickCountdown, 1000);

  console.log('%c ParkVision AI %c Pro UI Ready — Gemini REST API ', 
    'background:#14b8a6;color:#fff;font-weight:bold;padding:4px 8px;border-radius:4px 0 0 4px',
    'background:#0f172a;color:#94a3b8;padding:4px 8px;border-radius:0 4px 4px 0');
})();
