// ====== MUSIC autoplay handling ======
const audio = document.getElementById("bgMusic");
const overlay = document.getElementById("overlay");
const startBtn = document.getElementById("startBtn");

async function tryAutoplay() {
  try {
    audio.volume = 0.9;
    await audio.play();
    overlay.classList.add("hidden");
  } catch {
    overlay.classList.remove("hidden");
  }
}

startBtn.addEventListener("click", async () => {
  try {
    await audio.play();
    overlay.classList.add("hidden");
  } catch {
    alert("Autoplay is blocked. Please tap again or unmute.");
  }
});

window.addEventListener("load", tryAutoplay);

// ====== CANVAS SETUP ======
const canvas = document.getElementById("heartCanvas");
const ctx = canvas.getContext("2d");

let dpr = 1;

function resize() {
  dpr = Math.max(1, Math.floor(window.devicePixelRatio || 1));
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", () => {
  resize();
  rebuildPath(); // re-fit on resize
});
resize();

// ====== SETTINGS (შეგიძლია ეს სამი ცვლადი ითამაშო) ======
const WORD = "lav iu babeeeee";
const WORD_COUNT = 70;        // რამდენი სიტყვა ტრიალებს
const SPEED = 90;             // სიჩქარე (px/sec)
const MARGIN = 0.88;          // რამდენად დიდი იყოს გული ეკრანთან მიმართებაში (0.8-0.92 კარგია)

const PINK = "rgba(255, 79, 163, 0.95)";
const GLOW = "rgba(255, 79, 163, 0.35)";

// Heart parametric curve (classic)
function heartPoint(t) {
  const x = 16 * Math.pow(Math.sin(t), 3);
  const y =
    13 * Math.cos(t) -
    5 * Math.cos(2 * t) -
    2 * Math.cos(3 * t) -
    1 * Math.cos(4 * t);
  return { x, y };
}

// Build a dense outline path + arc-length table
let pathPts = [];
let cumLen = [];
let totalLen = 1;
let transform = { scale: 1, tx: 0, ty: 0 };

function rebuildPath() {
  // 1) sample heart
  const N = 1400; // smoother path
  const pts = [];
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    const p = heartPoint(t);
    // flip Y later in transform; keep raw now
    pts.push(p);
  }

  // 2) compute bbox in raw coords
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  // 3) fit to screen with margin and extra bottom padding
  const w = window.innerWidth;
  const h = window.innerHeight;

  const rawW = maxX - minX;
  const rawH = maxY - minY;

  const s = Math.min((w * MARGIN) / rawW, (h * MARGIN) / rawH);

  // Centering: because we will flip Y, handle carefully.
  // We'll map raw (x,y) -> (cx + (x - midX)*s, cy - (y - midY)*s)
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  // Put heart slightly higher so bottom never cuts
  const cx = w / 2;
  const cy = h / 2 + h * 0.06; // tweak (positive pushes down a bit)

  transform = { scale: s, tx: cx - midX * s, ty: cy + midY * s }; 
  // note: ty works with flipped Y in applyTransform()

  // 4) build arc-length table in screen-space
  pathPts = pts.map(applyTransform);

  cumLen = [0];
  let L = 0;
  for (let i = 1; i < pathPts.length; i++) {
    const a = pathPts[i - 1];
    const b = pathPts[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    L += Math.hypot(dx, dy);
    cumLen.push(L);
  }
  totalLen = L || 1;
}

function applyTransform(p) {
  // flip Y
  return {
    x: transform.tx + p.x * transform.scale,
    y: transform.ty - p.y * transform.scale,
  };
}

// Get point on path by distance s (0..totalLen)
function pointAtDistance(s) {
  s = ((s % totalLen) + totalLen) % totalLen;

  // binary search in cumLen
  let lo = 0, hi = cumLen.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cumLen[mid] < s) lo = mid + 1;
    else hi = mid;
  }

  const i = Math.max(1, lo);
  const s0 = cumLen[i - 1];
  const s1 = cumLen[i];
  const t = s1 === s0 ? 0 : (s - s0) / (s1 - s0);

  const a = pathPts[i - 1];
  const b = pathPts[i];

  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    // tangent for optional rotation
    tx: b.x - a.x,
    ty: b.y - a.y,
  };
}

rebuildPath();

// ====== RENDER ======
function clear() {
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
}

function drawWord(text, x, y) {
  ctx.save();
  ctx.translate(x, y);

  // ტექსტი არასდროს ტრიალებს — ყოველთვის სწორად დგას
  ctx.rotate(0);

  ctx.fillStyle = PINK;
  ctx.shadowColor = GLOW;
  ctx.shadowBlur = 16;
  ctx.fillText(text, 0, 0);

  ctx.restore();
}


let start = performance.now();
function animate(now) {
  const t = (now - start) / 1000;

  clear();

  const w = window.innerWidth;
  const h = window.innerHeight;

  // Font responsive
  const fontSize = Math.max(12, Math.floor(Math.min(w, h) * 0.022));
  ctx.font = `600 ${fontSize}px system-ui, -apple-system, Segoe UI, Roboto, Arial`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // breathing glow (very subtle)
  const pulse = 0.85 + 0.15 * Math.sin(t * 1.2);
  ctx.globalAlpha = pulse;

  // distribute words evenly along the path
  const spacing = totalLen / WORD_COUNT;

  for (let i = 0; i < WORD_COUNT; i++) {
    const dist = i * spacing + t * SPEED;
    const p = pointAtDistance(dist);

    // tangent angle (to follow the curve). If you want horizontal only -> set angle=0
    const angle = Math.atan2(p.ty, p.tx);

    drawWord(WORD, p.x, p.y, angle);
  }

  ctx.globalAlpha = 1;

  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
// ====== PHOTO AFTER 12s ======
const centerPhoto = document.getElementById("centerPhoto");
let photoTimerStarted = false;

startBtn.addEventListener("click", async () => {
  try {
    await audio.play();
    overlay.classList.add("hidden");

    // ⏱️ ტაიმერი იწყება ღილაკზე დაჭერის შემდეგ
    if (!photoTimerStarted) {
      photoTimerStarted = true;

      setTimeout(() => {
        centerPhoto.hidden = false;
        requestAnimationFrame(() => {
          centerPhoto.classList.add("show");
        });
      }, 12000); // ⬅️ აქ შეცვლი დროს (ms)
    }
  } catch {
    alert("Autoplay is blocked. Try again.");
  }
});

