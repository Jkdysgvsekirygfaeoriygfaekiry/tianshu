// ───────── flight simulation (deterministic, replayable) ─────────
const STEP = 0.05, SUBS = 5, SUBDT = STEP / SUBS, GAP = 1.14;
const PRESETS = {
  lesson: { speed: 0.40, turn: 6.6, spacing: 0.0085, r0: 0.024, grow: 0.12, fade0: 80, fade1: 150 },
  message: { speed: 0.40, turn: 6.6, spacing: 0.0085, r0: 0.023, grow: 0.05, fade0: 900, fade1: 1500 },
  title: { speed: 0.80, turn: 12, spacing: 0.0095, r0: 0.028, grow: 0.15, fade0: 40, fade1: 85 },
  demo: { speed: 0.48, turn: 8, spacing: 0.0085, r0: 0.024, grow: 0.1, fade0: 60, fade1: 120 }
};
function makeWind(str, seed) {
  const r = rng32((seed ^ 0x9e3779b9) >>> 0), ang = r() * TAU;
  return { wx: Math.cos(ang) * str, wy: Math.sin(ang) * str * 0.6, ax: str * 0.5, ay: str * 0.35, p1: r() * TAU, p2: r() * TAU, str };
}
class Flight {
  constructor(o, wind, seed) {
    this.o = o; this.w = wind; this.seed = seed >>> 0; this.puffs = []; this.t = 0; this.acc = 0; this.sub = 0; this.q = 0; this.smk = false;
    this.H = 0; this.x = 0; this.y = 0; this.px = 0; this.py = 0; this.dist = 0; this.steps = 0; this.ctrl = null; this.rec = null; this.ci = 0;
    this.bank = 0; this.active = false; this.maxSteps = Infinity; this.onStop = null; this.rng = rng32(1); this.oob = false; this.visible = true;
  }
  start(x, y, H, ci, ctrl) {
    this.x = this.px = x; this.y = this.py = y; this.H = ((H % 256) + 256) % 256; this.sub = 0; this.acc = 0; this.q = 0; this.smk = false;
    this.ci = ci; this.steps = 0; this.maxSteps = Infinity; this.dist = this.o.spacing * 0.6; this.ctrl = ctrl; this.active = true; this.visible = true;
    this.rng = rng32((this.seed + ci * 7919) >>> 0);
  }
  windVel(t) { const w = this.w; return [w.wx + w.ax * Math.sin(0.13 * t + w.p1), w.wy + w.ay * Math.sin(0.09 * t + w.p2)]; }
  windInt(t) { const w = this.w; return [w.wx * t - w.ax / 0.13 * Math.cos(0.13 * t + w.p1), w.wy * t - w.ay / 0.09 * Math.cos(0.09 * t + w.p2)]; }
  advance(dt) {
    if (!this.active) return;
    this.acc += dt; let guard = 0;
    while (this.acc >= SUBDT && this.active && guard++ < 600) { this.acc -= SUBDT; this.substep(); }
  }
  substep() {
    if (this.sub === 0) {
      const c = this.ctrl(this); this.q = c.q | 0; this.smk = !!c.s; this.steps++;
      if (this.rec) { this.rec.q.push(this.q); this.rec.s.push(this.smk ? 1 : 0); }
    }
    const h = (this.H + this.q * (this.sub + 0.5) / SUBS) * U;
    this.px = this.x; this.py = this.y;
    const d = this.o.speed * SUBDT; this.x += Math.cos(h) * d; this.y += Math.sin(h) * d; this.t += SUBDT;
    if (this.smk) { this.dist += d; while (this.dist >= this.o.spacing) { this.dist -= this.o.spacing; this.emit(h); } }
    else this.dist = this.o.spacing * 0.6;
    this.bank += (this.q / 14 - this.bank) * 0.18;
    if (++this.sub === SUBS) {
      this.sub = 0; this.H = (this.H + this.q + 256) % 256;
      if (this.steps >= this.maxSteps) { this.active = false; this.smk = false; if (this.onStop) this.onStop(this); }
    }
  }
  emit(h) {
    const r = this.rng, tail = 0.032;
    this.puffs.push({ x: this.x - Math.cos(h) * tail + (r() - 0.5) * 0.008, y: this.y - Math.sin(h) * tail + (r() - 0.5) * 0.008, t0: this.t, r0: this.o.r0 * (0.85 + r() * 0.3), s: r(), c: this.ci });
  }
  head() { return (this.H + this.q * this.sub / SUBS) * U; }
  rpos() { const a = this.active ? clamp(this.acc / SUBDT, 0, 1) : 1; return [lerp(this.px, this.x, a), lerp(this.py, this.y, a)]; }
  puffPos(p, t) {
    const w0 = this.windInt(p.t0), w1 = this.windInt(t), age = t - p.t0, tb = 0.0035 * Math.sqrt(age), a = p.s * TAU;
    return [p.x + w1[0] - w0[0] + Math.cos(a) * tb + 0.0015 * Math.sin(age * 0.7 + p.s * 40), p.y + w1[1] - w0[1] + Math.sin(a) * tb + 0.0015 * Math.cos(age * 0.6 + p.s * 31)];
  }
  puffR(p, t) { return p.r0 * (1 + this.o.grow * Math.sqrt(Math.max(0, t - p.t0))); }
  puffA(p, t) { const age = t - p.t0; return 0.94 * (1 - smoothstep(this.o.fade0, this.o.fade1, age)) * smoothstep(-0.05, 0.3, age); }
  prune(t) { if (this.puffs.length > 200 && this.puffs[0] && t - this.puffs[0].t0 > this.o.fade1) this.puffs = this.puffs.filter(p => t - p.t0 < this.o.fade1); }
}
// replay: feed recorded steps back in
function replayCtrl(rec) { let i = 0; return () => { const q = rec.q[i] | 0, s = rec.s[i] | 0; i++; return { q, s }; }; }
// autopilot: follows a path with the same turning limits a player has
function buildAIPath(strokes, ox, oy, sc, start, startH, exit) {
  const P = [];
  const push = (x, y, s) => P.push({ x, y, s });
  const cubic = (x0, y0, x1, y1, x2, y2, x3, y3) => {
    const n = Math.max(8, Math.ceil((Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2)) / 0.006));
    for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; push(u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3, false); }
  };
  let cx = start.x, cy = start.y, dx = Math.cos(startH), dy = Math.sin(startH);
  push(cx, cy, false);
  for (const st of strokes) {
    const pts = st.map(p => ({ x: ox + p.x * sc, y: oy + p.y * sc }));
    if (pts.length < 2) continue;
    let k = 1; while (k < pts.length - 1 && Math.hypot(pts[k].x - pts[0].x, pts[k].y - pts[0].y) < 0.03) k++;
    let ex = pts[k].x - pts[0].x, ey = pts[k].y - pts[0].y; const el = Math.hypot(ex, ey) || 1; ex /= el; ey /= el;
    const lx = pts[0].x - ex * 0.07, ly = pts[0].y - ey * 0.07;
    const L = clamp(Math.hypot(lx - cx, ly - cy) * 0.5, 0.1, 0.42);
    cubic(cx, cy, cx + dx * L, cy + dy * L, lx - ex * L, ly - ey * L, lx, ly);
    push(pts[0].x, pts[0].y, false);
    for (let i = 0; i < pts.length; i++) push(pts[i].x, pts[i].y, true);
    const n = pts.length; let j = n - 2; while (j > 0 && Math.hypot(pts[n - 1].x - pts[j].x, pts[n - 1].y - pts[j].y) < 0.03) j--;
    dx = pts[n - 1].x - pts[j].x; dy = pts[n - 1].y - pts[j].y; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
    cx = pts[n - 1].x + dx * 0.05; cy = pts[n - 1].y + dy * 0.05; push(cx, cy, false);
  }
  const L = clamp(Math.hypot(exit.x - cx, exit.y - cy) * 0.5, 0.1, 0.5);
  cubic(cx, cy, cx + dx * L, cy + dy * L, exit.x - L, exit.y, exit.x, exit.y);
  // resample evenly; a segment smokes only if both ends do
  const out = [{ x: P[0].x, y: P[0].y, s: false }]; const sp = 0.008; let carry = 0;
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], seg = Math.hypot(b.x - a.x, b.y - a.y); if (seg < 1e-9) continue;
    let d = sp - carry;
    while (d <= seg) { const t = d / seg; out.push({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), s: a.s && b.s }); d += sp; }
    carry = seg - (d - sp);
  }
  return out;
}
function aiCtrl(path, look = 7, lag = 4) {
  let idx = 0;
  const c = (f) => {
    let best = idx, bd = 1e9; const end = Math.min(path.length, idx + 34);
    for (let i = idx; i < end; i++) { const p = path[i], d = (p.x - f.x) ** 2 + (p.y - f.y) ** 2; if (d < bd) { bd = d; best = i; } }
    idx = best;
    const T = path[Math.min(path.length - 1, idx + look)];
    const maxq = Math.floor(f.o.turn * STEP / U);
    const q = clamp(Math.round(wrapA(Math.atan2(T.y - f.y, T.x - f.x) - f.H * U) / U), -maxq, maxq);
    c.idx = idx; c.done = idx >= path.length - look - 2;
    return { q, s: !!path[Math.max(0, idx - lag)].s };
  };
  c.idx = 0; c.done = false; return c;
}
