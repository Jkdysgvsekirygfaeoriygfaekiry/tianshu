// ───────── rendering: sky, rooftops, smoke, plane, guides, ground reveal ─────────
const THEMES = {
  day: { key: 'day', name: '晴天', zen: '#2a77c8', mid: '#5ea9e6', hor: '#c4e5fb', glow: 'rgba(255,248,220,', cloudTop: [255, 255, 255], cloudBot: [196, 214, 234], smoke: [255, 255, 255], shade: [196, 212, 232], bld: '#2a3a55', bld2: '#3b5074', win: [190, 225, 255], lit: 0.08, star: 0, grid: 'rgba(214,52,38,', ground: ['#4a5a66', '#2c3740'] },
  dusk: { key: 'dusk', name: '黃昏', zen: '#2c3877', mid: '#a0608f', hor: '#ffb469', glow: 'rgba(255,214,160,', cloudTop: [255, 206, 176], cloudBot: [160, 98, 132], smoke: [255, 242, 234], shade: [214, 168, 172], bld: '#241b34', bld2: '#3a2849', win: [255, 205, 130], lit: 0.45, star: 0.25, grid: 'rgba(196,40,30,', ground: ['#3b2b3c', '#1d1624'] },
  night: { key: 'night', name: '夜空', zen: '#060a20', mid: '#131c46', hor: '#36457e', glow: 'rgba(170,190,255,', cloudTop: [92, 104, 150], cloudBot: [36, 44, 82], smoke: [228, 238, 255], shade: [150, 170, 222], bld: '#04060d', bld2: '#0c1122', win: [255, 214, 140], lit: 0.55, star: 1, grid: 'rgba(255,110,96,', ground: ['#151a2c', '#07090f'] }
};
const THEME_KEYS = ['day', 'dusk', 'night'];
let TH = THEMES.day;
function autoTheme() { const d = new Date(), h = d.getHours() + d.getMinutes() / 60; return h >= 6 && h < 16.6 ? 'day' : h >= 16.6 && h < 18.9 ? 'dusk' : 'night'; }
const cv = $('#cv');
let ctx = cv.getContext('2d');
let W = 1, H = 1, DPR = 1;
const smokeCv = cvs(2, 2), sctx = smokeCv.getContext('2d');
const SMK = 0.55;
const VIEW = { k: 300, cx: 0.5, cy: 0.5, sx0: 200, sy0: 300, mirror: false, tk: 300, tcx: 0.5, tcy: 0.5, tsx0: 200, tsy0: 300 };
let bgCache = null, frameCache = null, frameRect = null;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1); W = Math.max(1, innerWidth); H = Math.max(1, innerHeight);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  smokeCv.width = Math.max(2, Math.round(W * DPR * SMK)); smokeCv.height = Math.max(2, Math.round(H * DPR * SMK));
  bgCache = null; frameCache = null; skyCache = null; R3.crowd = null;
}
const p2s = (x, y) => [VIEW.sx0 + (VIEW.mirror ? -1 : 1) * (x - VIEW.cx) * VIEW.k, VIEW.sy0 + (y - VIEW.cy) * VIEW.k];
const s2p = (sx, sy) => [VIEW.cx + (VIEW.mirror ? -1 : 1) * (sx - VIEW.sx0) / VIEW.k, VIEW.cy + (sy - VIEW.sy0) / VIEW.k];
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
function setTheme(k) { TH = THEMES[k] || THEMES.day; themeAssets(TH); bgCache = null; frameCache = null; skyCache = null; }
// sprites
function themeAssets(th) {
  if (th.puff) return;
  const p = cvs(64, 64), g = p.getContext('2d');
  const gr = g.createRadialGradient(28, 26, 1, 32, 32, 32);
  gr.addColorStop(0, rgba(th.smoke, 1)); gr.addColorStop(0.42, rgba(th.smoke, 0.88)); gr.addColorStop(0.72, rgba(th.shade, 0.38)); gr.addColorStop(1, rgba(th.shade, 0));
  g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 32, 0, TAU); g.fill(); th.puff = p;
  th.clouds = [];
  for (let i = 0; i < 5; i++) th.clouds.push(makeCloud(th, 101 + i * 37));
}
function makeCloud(th, seed) {
  const r = rng32(seed), w = 300, h = 150, c = cvs(w, h), g = c.getContext('2d');
  const n = 13 + Math.floor(r() * 6);
  const blobs = [];
  for (let i = 0; i < n; i++) { const t = i / (n - 1); const bx = 40 + t * 220 + (r() - 0.5) * 20, rad = 22 + Math.sin(t * Math.PI) * 36 * (0.6 + r() * 0.6); blobs.push([bx, 100 - rad * 0.55 + (r() - 0.5) * 10, rad]); }
  blobs.sort((a, b) => a[1] - b[1]);
  for (const [bx, by, rad] of blobs) {
    const gr = g.createRadialGradient(bx - rad * 0.2, by - rad * 0.35, rad * 0.1, bx, by, rad);
    gr.addColorStop(0, rgba(th.cloudTop, 0.95)); gr.addColorStop(0.65, rgba(th.cloudTop.map((v, j) => Math.round(lerp(v, th.cloudBot[j], 0.45))), 0.85)); gr.addColorStop(1, rgba(th.cloudBot, 0));
    g.fillStyle = gr; g.beginPath(); g.arc(bx, by, rad, 0, TAU); g.fill();
  }
  return c;
}
const PLANE = (() => {
  const S = 160, c = cvs(S, S), g = c.getContext('2d'); g.translate(S / 2, S / 2);
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };
  g.fillStyle = 'rgba(0,0,0,.18)'; rr(-14, -74, 30, 148, 12); g.fill(); // upper wing shadow peeking
  g.fillStyle = '#efe3c6'; rr(-20, -70, 32, 140, 11); g.fill();
  g.fillStyle = '#d83b2d'; rr(-20, -70, 32, 20, 10); g.fill(); rr(-20, 50, 32, 20, 10); g.fill();
  g.strokeStyle = 'rgba(80,50,30,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-4, -46); g.lineTo(-4, 46); g.stroke();
  g.fillStyle = '#efe3c6'; rr(-62, -24, 15, 48, 6); g.fill(); g.fillStyle = '#d83b2d'; rr(-62, -24, 15, 8, 4); g.fill(); rr(-62, 16, 15, 8, 4); g.fill();
  g.beginPath(); g.moveTo(-66, 0); g.quadraticCurveTo(-40, -11, 10, -12); g.quadraticCurveTo(44, -12, 48, 0); g.quadraticCurveTo(44, 12, 10, 12); g.quadraticCurveTo(-40, 11, -66, 0); g.closePath();
  const fg = g.createLinearGradient(0, -12, 0, 12); fg.addColorStop(0, '#f05a47'); fg.addColorStop(.5, '#d83b2d'); fg.addColorStop(1, '#9e2418'); g.fillStyle = fg; g.fill();
  g.fillStyle = '#fff4e0'; g.fillRect(-44, -10, 6, 20); g.fillRect(-30, -11, 4, 22);
  g.fillStyle = '#2b2622'; g.beginPath(); g.arc(46, 0, 7, 0, TAU); g.fill();
  g.fillStyle = '#1b1714'; g.beginPath(); g.ellipse(20, -15, 5, 3.5, 0, 0, TAU); g.ellipse(20, 15, 5, 3.5, 0, 0, TAU); g.fill();
  g.fillStyle = '#888'; g.beginPath(); g.arc(-66, 0, 3, 0, TAU); g.fill();
  return c;
})();
// background (looking straight up)
function buildBg() {
  const c = cvs(cv.width, cv.height), g = c.getContext('2d'); g.scale(DPR, DPR);
  const R = Math.hypot(W, H) * 0.62;
  const gr = g.createRadialGradient(W / 2, H * 0.42, 10, W / 2, H * 0.42, R);
  gr.addColorStop(0, TH.zen); gr.addColorStop(0.75, TH.mid); gr.addColorStop(1, TH.hor);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  if (TH.key !== 'night') {
    const sg = g.createRadialGradient(W * 1.02, -H * 0.04, 4, W * 1.02, -H * 0.04, Math.max(W, H) * 0.7);
    sg.addColorStop(0, TH.glow + '0.95)'); sg.addColorStop(0.18, TH.glow + '0.45)'); sg.addColorStop(1, TH.glow + '0)');
    g.fillStyle = sg; g.fillRect(0, 0, W, H);
  } else {
    const mx = W * 0.14, my = H * 0.1, mg = g.createRadialGradient(mx, my, 2, mx, my, 120);
    mg.addColorStop(0, 'rgba(230,236,255,.5)'); mg.addColorStop(1, 'rgba(230,236,255,0)'); g.fillStyle = mg; g.fillRect(0, 0, W, H);
    g.fillStyle = '#f2f1e6'; g.beginPath(); g.arc(mx, my, 15, 0, TAU); g.fill();
    g.fillStyle = TH.zen; g.beginPath(); g.arc(mx + 6, my - 4, 13, 0, TAU); g.fill();
    const cg = g.createLinearGradient(0, H, 0, H * 0.6); cg.addColorStop(0, 'rgba(255,170,90,.22)'); cg.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = cg; g.fillRect(0, 0, W, H);
  }
  return c;
}
const STARS = (() => { const r = rng32(77); return Array.from({ length: 170 }, () => ({ x: r(), y: r(), s: 0.4 + r() * 1.3, p: r() * TAU, v: 0.6 + r() * 2.2, az: r() * TAU, el: 0.12 + Math.asin(r()) * 0.95 })); })();
function drawStars(t) {
  if (!TH.star) return;
  ctx.fillStyle = '#fff';
  for (const s of STARS) { ctx.globalAlpha = TH.star * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.v + s.p))); ctx.fillRect(s.x * W, s.y * H, s.s, s.s); }
  ctx.globalAlpha = 1;
}
const CLOUDS = (() => { const r = rng32(9); return Array.from({ length: 7 }, (_, i) => ({ x: r(), y: r(), sc: 0.45 + r() * 0.8, i: i % 5, v: 0.004 + r() * 0.006 })); })();
function drawClouds(dt, alpha) {
  const cl = TH.clouds; if (!cl) return;
  for (const c of CLOUDS) {
    c.x += c.v * dt; if (c.x > 1.25) { c.x = -0.25; }
    const sp = cl[c.i], w = 300 * c.sc * Math.max(0.8, W / 500), h = 150 * c.sc * Math.max(0.8, W / 500);
    ctx.globalAlpha = alpha; ctx.drawImage(sp, c.x * (W + w) - w, c.y * H - h / 2, w, h);
  }
  ctx.globalAlpha = 1;
}
// rooftop frame: Taiwanese alley seen from below — water towers, tin add-ons, wires
function buildFrame(rect) {
  const c = cvs(cv.width, cv.height), g = c.getContext('2d'); g.scale(DPR, DPR);
  const r = rng32(2024 + (TH.key === 'night' ? 3 : TH.key === 'dusk' ? 2 : 1));
  const vx = rect.x + rect.w / 2, vy = rect.y + rect.h / 2;
  const portrait = (rect.y + (H - rect.y - rect.h)) > (rect.x + (W - rect.x - rect.w)) * 1.15;
  const edges = portrait ? ['top', 'bottom'] : ['left', 'right'];
  for (const edge of edges) {
    // local coords: u along edge, v from the edge toward the centre
    const len = (edge === 'top' || edge === 'bottom') ? W : H;
    const gapV = edge === 'top' ? rect.y : edge === 'bottom' ? H - rect.y - rect.h : edge === 'left' ? rect.x : W - rect.x - rect.w;
    const vpU = (edge === 'top' || edge === 'bottom') ? vx : vy;
    const vpV = edge === 'top' ? vy : edge === 'bottom' ? H - vy : edge === 'left' ? vx : W - vx;
    const P = (u, v) => edge === 'top' ? [u, v] : edge === 'bottom' ? [u, H - v] : edge === 'left' ? [v, u] : [W - v, u];
    const base = Math.min(gapV - 16, Math.max(gapV * 0.62, 26));
    if (base < 12) continue;
    let u = -30;
    while (u < len + 30) {
      const bw = 70 + r() * 110, roof = clamp(base * (0.78 + r() * 0.34), 10, gapV - 14);
      const outer = (uu) => vpU + (uu - vpU) * vpV / Math.max(1, vpV - roof);
      const u0 = u, u1 = u + bw;
      const poly = [P(u0, roof), P(u1, roof), P(outer(u1), -2), P(outer(u0), -2)];
      const shade = r();
      g.fillStyle = shade < 0.5 ? TH.bld : TH.bld2;
      g.beginPath(); poly.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill();
      // floors & windows (perspective: gaps widen toward the edge)
      let v = roof, gap = 5 + r() * 2, floor = 0;
      while (v > 0 && floor < 14) {
        const v2 = Math.max(0, v - gap), vm = (v + v2) / 2, k = vpV - vm > 1 ? (vpV - roof) / (vpV - vm) : 1;
        const cols = Math.max(2, Math.floor(bw / 22));
        for (let ci = 0; ci < cols; ci++) {
          const lit = r() < TH.lit; const wu0 = vpU + (u0 + (ci + 0.25) / cols * bw - vpU) / k, wu1 = vpU + (u0 + (ci + 0.75) / cols * bw - vpU) / k;
          g.fillStyle = lit ? rgba(TH.win, 0.85) : rgba(TH.win, TH.key === 'day' ? 0.16 : 0.07);
          const a = P(wu0, v - gap * 0.22), b = P(wu1, v - gap * 0.22), cc = P(wu1, v2 + gap * 0.22), d = P(wu0, v2 + gap * 0.22);
          g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(cc[0], cc[1]); g.lineTo(d[0], d[1]); g.closePath(); g.fill();
        }
        v = v2; gap *= 1.28; floor++;
      }
      // rooftop clutter poking above the roofline
      const items = 1 + Math.floor(r() * 3);
      for (let k = 0; k < items; k++) {
        const iu = u0 + 10 + r() * (bw - 30), type = r();
        g.fillStyle = TH.bld;
        if (type < 0.45) { // water tower
          const a = P(iu, roof - 1), b = P(iu + 16, roof + 11);
          g.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]) || 2, Math.abs(b[1] - a[1]) || 2);
          const cc = P(iu + 8, roof + 13); g.beginPath(); g.arc(cc[0], cc[1], 7, 0, TAU); g.fill();
        } else if (type < 0.75) { // tin add-on
          const a = P(iu, roof - 1), b = P(iu + 34, roof - 1), cc = P(iu + 30, roof + 8), d = P(iu + 3, roof + 8);
          g.fillStyle = TH.bld2; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(cc[0], cc[1]); g.lineTo(d[0], d[1]); g.closePath(); g.fill();
        } else { // antenna
          const a = P(iu, roof - 1), b = P(iu, roof + 20), cc = P(iu - 6, roof + 15), d = P(iu + 6, roof + 15);
          g.strokeStyle = TH.bld; g.lineWidth = 1.6; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.moveTo(cc[0], cc[1]); g.lineTo(d[0], d[1]); g.stroke();
        }
      }
      u = u1 - 2;
    }
  }
  // sagging wires across a corner
  g.strokeStyle = TH.key === 'day' ? 'rgba(30,40,60,.55)' : 'rgba(0,0,0,.65)'; g.lineWidth = 1.3;
  const wires = portrait ? [[0, rect.y * 0.5, W * 0.3, -4], [0, rect.y * 0.75, W * 0.22, -4], [W, rect.y + rect.h + 30, W * 0.62, H + 4]] : [[rect.x * 0.6, 0, -4, H * 0.3], [W - rect.x * 0.5, H, W + 4, H * 0.7]];
  for (const [x0, y0, x1, y1] of wires) { g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + 10, (y0 + y1) / 2 + 26, x1, y1); g.stroke(); }
  return c;
}
// smoke for any mapping (flight view or 3D)
function drawSmoke(fl, t, mapFn) {
  sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.clearRect(0, 0, smokeCv.width, smokeCv.height);
  const sc = DPR * SMK; sctx.setTransform(sc, 0, 0, sc, 0, 0);
  const spr = TH.puff;
  for (const p of fl.puffs) {
    const a = fl.puffA(p, t); if (a < 0.01) continue;
    const [x, y] = fl.puffPos(p, t), m = mapFn(x, y, fl.puffR(p, t)); if (!m) continue;
    const R = m[2]; if (m[0] < -R || m[1] < -R || m[0] > W + R || m[1] > H + R) continue;
    sctx.globalAlpha = a; sctx.drawImage(spr, m[0] - R, m[1] - R, R * 2, R * 2);
  }
  sctx.globalAlpha = 1;
  ctx.drawImage(smokeCv, 0, 0, W, H);
}
const flatMap = (x, y, r) => { const s = p2s(x, y); return [s[0], s[1], r * VIEW.k * 1.4]; };
function drawPlane(fl, t, sizePx, mapFn) {
  if (!fl.visible) return;
  const [x, y] = fl.rpos(); const m = mapFn ? mapFn(x, y, 1) : p2s(x, y);
  let h = fl.active ? fl.head() : fl.H * U; if (VIEW.mirror && !mapFn) h = Math.PI - h;
  ctx.save(); ctx.translate(m[0], m[1]); ctx.rotate(h);
  const s = sizePx / 160; ctx.scale(s, s * (1 - 0.32 * Math.min(1, Math.abs(fl.bank))) * (VIEW.mirror && !mapFn ? -1 : 1));
  ctx.drawImage(PLANE, -80, -80);
  ctx.globalAlpha = 0.33; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(54, 0, 5, 30, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = 0.75; ctx.strokeStyle = '#333'; ctx.lineWidth = 3; const pa = t * 61; ctx.beginPath(); ctx.moveTo(54, Math.sin(pa) * 28); ctx.lineTo(54, -Math.sin(pa) * 28); ctx.stroke();
  ctx.globalAlpha = 1;
  if (TH.key !== 'day') {
    const blink = (t * 1.3 % 1) < 0.18;
    ctx.fillStyle = '#ff3b30'; ctx.beginPath(); ctx.arc(-4, -70, 4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#34c759'; ctx.beginPath(); ctx.arc(-4, 70, 4, 0, TAU); ctx.fill();
    if (blink) { ctx.fillStyle = '#fff'; ctx.shadowColor = '#fff'; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(-66, 0, 5, 0, TAU); ctx.fill(); ctx.shadowBlur = 0; }
  }
  ctx.restore();
}
// 米字格 + 描紅 guide in the sky
function drawGuide(i, glyph, alpha, gridAlpha) {
  const [ax, ay] = p2s(i * GAP, 0), [bx, by] = p2s(i * GAP + 1, 1);
  const x0 = Math.min(ax, bx), y0 = Math.min(ay, by), w = Math.abs(bx - ax), h = Math.abs(by - ay);
  if (gridAlpha > 0) {
    ctx.save(); ctx.strokeStyle = TH.grid + (0.55 * gridAlpha) + ')'; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, w, h);
    ctx.setLineDash([7, 7]); ctx.lineWidth = 1.2; ctx.strokeStyle = TH.grid + (0.32 * gridAlpha) + ')';
    ctx.beginPath(); ctx.moveTo(x0 + w / 2, y0); ctx.lineTo(x0 + w / 2, y0 + h); ctx.moveTo(x0, y0 + h / 2); ctx.lineTo(x0 + w, y0 + h / 2);
    ctx.moveTo(x0, y0); ctx.lineTo(x0 + w, y0 + h); ctx.moveTo(x0 + w, y0); ctx.lineTo(x0, y0 + h); ctx.stroke(); ctx.restore();
  }
  if (glyph && alpha > 0.01) {
    ctx.save(); ctx.globalAlpha = alpha * (TH.key === 'night' ? 1 : 0.92);
    if (VIEW.mirror) { ctx.translate(x0 + w, y0); ctx.scale(-1, 1); ctx.drawImage(glyph.guide, 0, 0, w, h); }
    else ctx.drawImage(glyph.guide, x0, y0, w, h);
    ctx.restore();
  }
}
// ── ground reveal: tilt the camera down from the zenith to the street ──
const DEG = Math.PI / 180;
const R3 = { a: 70 * DEG, f: 600, py: 300, S: 60, midX: 0.5, D: 150, Hs: 100, crowd: null, bubbles: [], plane: 0 };
let skyCache = null;
function r3setup(n, box) {
  let widthPage = (n - 1) * GAP + 1; R3.midX = widthPage / 2; R3.midY = 0.5;
  if (box) { R3.midX = (box[0] + box[2]) / 2; R3.midY = (box[1] + box[3]) / 2; widthPage = Math.max(1, box[2] - box[0], (box[3] - box[1]) * 0.9); }
  const portrait = H > W; R3.f = portrait ? H * 0.95 : H * 1.0; R3.py = H * 0.5; R3.Hs = 100;
  R3.a1 = (portrait ? 17 : 15) * DEG; const ec = (portrait ? 29 : 27) * DEG; R3.D = R3.Hs / Math.tan(ec);
  const dist = Math.hypot(R3.Hs, R3.D), half = Math.atan(W / 2 / R3.f);
  R3.S = Math.min(2 * dist * Math.tan(0.72 * half) / widthPage, 2 * dist * Math.tan(12 * DEG));
  R3.beta = 52 * DEG; // tilt the writing toward the crowd so it stays legible
  R3.a0 = 58 * DEG; R3.a = R3.a0; R3.bubbles = []; R3.plane = 0; R3.fx = []; R3.fxClock = 0; R3.stamp = null; R3.stream = null; R3.mood = 'curious'; R3.tier = null;
}
function r3proj(X, Y, Z) {
  const dy = Y - 1.6, sa = Math.sin(R3.a), ca = Math.cos(R3.a), zc = dy * sa + Z * ca; if (zc < 1) return null;
  return [W / 2 + R3.f * X / zc, R3.py - R3.f * (dy * ca - Z * sa) / zc, zc];
}
const r3map = (x, y, r) => { const v = y - R3.midY, p = r3proj((x - R3.midX) * R3.S, R3.Hs - v * R3.S * Math.sin(R3.beta), R3.D + v * R3.S * Math.cos(R3.beta)); return p ? [p[0], p[1], r * R3.S * R3.f / p[2] * 1.12] : null; };
function elevY(e) { const d = e - R3.a; if (d > 88 * DEG) return -1e5; if (d < -88 * DEG) return 1e5; return R3.py - R3.f * Math.tan(d); }
function buildSkyline() {
  const h = Math.round(H * 0.3), c = cvs(Math.round(W * DPR), Math.round(h * DPR)), g = c.getContext('2d'); g.scale(DPR, DPR);
  const r = rng32(55 + THEME_KEYS.indexOf(TH.key));
  // far hills
  g.fillStyle = TH.key === 'day' ? 'rgba(80,110,140,.45)' : TH.key === 'dusk' ? 'rgba(90,60,100,.55)' : 'rgba(30,40,80,.7)';
  g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= W; x += 8) g.lineTo(x, h * (0.48 + 0.12 * Math.sin(x * 0.006 + 1) + 0.05 * Math.sin(x * 0.021))); g.lineTo(W, h); g.fill();
  // city
  let x = -10; const tower = W * (0.6 + r() * 0.15);
  while (x < W + 10) {
    const bw = 18 + r() * 34, mid = 1 - Math.abs(x / W - 0.55) * 1.1, bh = h * (0.16 + r() * 0.3 * mid + 0.08);
    g.fillStyle = r() < 0.5 ? TH.bld : TH.bld2; g.fillRect(x, h - bh, bw, bh);
    for (let wy = h - bh + 5; wy < h - 4; wy += 7) for (let wx = x + 3; wx < x + bw - 4; wx += 6) if (r() < TH.lit * 0.9) { g.fillStyle = rgba(TH.win, 0.8); g.fillRect(wx, wy, 2.4, 3); }
    x += bw + 1;
  }
  // tall stacked tower
  g.fillStyle = TH.bld; let ty = h, tw = 34;
  for (let k = 0; k < 9; k++) { const sh = h * 0.07; g.beginPath(); g.moveTo(tower - tw / 2, ty); g.lineTo(tower - tw / 2 - 4, ty - sh); g.lineTo(tower + tw / 2 + 4, ty - sh); g.lineTo(tower + tw / 2, ty); g.fill(); ty -= sh; tw *= 0.95; }
  g.fillRect(tower - 3, ty - h * 0.12, 6, h * 0.12);
  // temple with a swallowtail ridge (燕尾脊), left foreground
  const sil = TH.key === 'day' ? '#1e2738' : '#06070c', tx = W * 0.2, u = Math.min(230, W * 0.44), rb = h * 0.8;
  const P = (x, y) => [tx + x * u, rb - y * u]; // temple units: x across, y up from the eaves
  const poly = pts => { g.beginPath(); pts.forEach((p, i) => { if (p.length === 2) i ? g.lineTo(...P(...p)) : g.moveTo(...P(...p)); else g.quadraticCurveTo(...P(p[0], p[1]), ...P(p[2], p[3])); }); g.closePath(); g.fill(); };
  g.fillStyle = sil;
  g.fillRect(tx - u * 0.34, rb, u * 0.68, h - rb); // the hall
  // sweeping roof with flicked-up eaves
  poly([[-0.57, 0.03], [-0.4, 0.035, -0.32, 0.125], [0.32, 0.125], [0.4, 0.035, 0.57, 0.03], [0.46, -0.004, 0.34, -0.008], [-0.34, -0.008], [-0.46, -0.004, -0.57, 0.03]]);
  poly([[-0.32, 0.122], [0.32, 0.122], [0.32, 0.158], [-0.32, 0.158]]); // ridge
  for (const sg of [-1, 1]) { // forked swallowtails, tapering to points
    poly([[sg * 0.29, 0.158], [sg * 0.45, 0.166, sg * 0.545, 0.29], [sg * 0.44, 0.13, sg * 0.29, 0.122]]);
    poly([[sg * 0.39, 0.152], [sg * 0.455, 0.165, sg * 0.485, 0.255], [sg * 0.445, 0.175, sg * 0.37, 0.138]]);
  }
  poly([[-0.045, 0.156], [0.045, 0.156], [0.03, 0.172], [-0.03, 0.172]]); // gourd and spire on the ridge
  g.beginPath(); g.arc(...P(0, 0.195), u * 0.021, 0, TAU); g.fill();
  poly([[-0.012, 0.205], [0, 0.262], [0.012, 0.205]]);
  g.fillStyle = TH.key === 'day' ? 'rgba(255,190,120,.0)' : 'rgba(255,150,80,.55)'; g.fillRect(tx - u * 0.08, rb + (h - rb) * 0.3, u * 0.16, (h - rb) * 0.7);
  // trees, right foreground
  g.fillStyle = sil;
  for (let k = 0; k < 4; k++) { const cx = W * (0.78 + k * 0.07), cy = h * (0.78 - (k % 2) * 0.06), rr = 22 + r() * 18; g.beginPath(); g.arc(cx, cy, rr, 0, TAU); g.arc(cx + rr * 0.7, cy + 6, rr * 0.8, 0, TAU); g.fill(); }
  return { c, h };
}
function makeCrowd() {
  const r = rng32(808), wide = W >= 700, S0 = clamp(H / 540, 1.1, 1.9);
  const back = wide ? ['adult', 'phone', 'granny', 'point', 'adult', 'boba', 'phone', 'adult', 'kid'] : ['phone', 'granny', 'adult', 'boba', 'point', 'adult'];
  const front = wide ? ['phone', 'adult', 'point', 'kid', 'boba', 'dog', 'phone', 'granny', 'adult', 'backpack'] : ['adult', 'phone', 'point', 'kid', 'backpack', 'dog', 'phone'];
  const ppl = [];
  const mk = (row, list, sc) => list.forEach((type, i) => { const n = list.length, t = (i + 0.5) / n; ppl.push({ row, type, x: t * W + (r() - 0.5) * (W / n) * 0.55, s: S0 * sc * (0.9 + r() * 0.2), tilt: (r() - 0.5) * 0.3, ph: r() * TAU, sp: 0.8 + r() * 0.45, fl: r() * 5 }); });
  mk(0, back, 0.7); mk(1, front, 1);
  return ppl;
}
// one silhouette, with body language that follows the crowd's mood
function drawPerson(g, p, baseY, t, mood) {
  const s = p.s * 46, back = p.row === 0, k = t * p.sp, ph = p.ph, pick3 = Math.floor(ph * 10) % 3;
  const col = back ? (TH.key === 'day' ? '#35465f' : TH.key === 'dusk' ? '#2d2239' : '#0f1326') : (TH.key === 'day' ? '#1b2333' : '#05060a');
  let jump = 0, bob = 0, head = p.tilt - 0.25, arms = 'none';
  if (mood === 'cheer') { jump = Math.max(0, Math.sin(k * 5.5 + ph)) * s * 0.22; arms = 'up'; }
  else if (mood === 'love') { jump = Math.max(0, Math.sin(k * 3 + ph)) * s * 0.07; arms = pick3 === 0 ? 'heart' : 'up'; }
  else if (mood === 'clap') { bob = Math.abs(Math.sin(k * 7 + ph)) * s * 0.04; arms = 'clap'; }
  else if (mood === 'curious') head += Math.sin(k * 0.9 + ph) * 0.18;
  else if (mood === 'confused') { head += Math.sin(k * 0.7 + ph) * 0.38; arms = pick3 === 1 ? 'shrug' : 'none'; }
  else if (mood === 'laugh') { bob = Math.abs(Math.sin(k * 15 + ph)) * s * 0.035; head += 0.28 + Math.sin(k * 15) * 0.05; arms = pick3 === 0 ? 'belly' : 'none'; }
  const y0 = baseY - jump - bob;
  g.save(); g.translate(p.x, y0); g.fillStyle = col; g.strokeStyle = col; g.lineCap = 'round';
  const line = (x0, y0_, x1, y1) => { g.beginPath(); g.moveTo(x0, y0_); g.lineTo(x1, y1); g.stroke(); };
  if (p.type === 'dog') {
    g.beginPath(); g.ellipse(0, -s * 0.5, s * 0.55, s * 0.28, 0, 0, TAU); g.fill();
    g.beginPath(); g.arc(s * 0.5, -s * 0.85, s * 0.2, 0, TAU); g.fill(); g.fillRect(-s * 0.45, -s * 0.5, s * 0.12, s * 0.5); g.fillRect(s * 0.3, -s * 0.5, s * 0.12, s * 0.5);
    g.lineWidth = s * 0.1; const wag = Math.sin(t * (mood === 'cheer' || mood === 'love' ? 16 : 6)) * 0.5; line(-s * 0.5, -s * 0.58, -s * 0.5 - Math.cos(0.9 + wag) * s * 0.4, -s * 0.58 - Math.sin(0.9 + wag) * s * 0.4);
    p.hx = p.x + s * 0.5; p.hy = y0 - s * 1.05; g.restore(); return;
  }
  const hunch = p.type === 'granny' ? 0.12 : 0;
  if (p.type === 'backpack') { g.beginPath(); g.ellipse(-s * 0.44, -s * 0.74, s * 0.22, s * 0.34, -0.2, 0, TAU); g.fill(); }
  g.beginPath(); g.moveTo(-s * 0.55, 0); g.quadraticCurveTo(-s * 0.6, -s * 1.15, 0, -s * 1.2); g.quadraticCurveTo(s * 0.6, -s * 1.15, s * 0.55, 0); g.fill();
  const hx = s * hunch, hy = -s * (1.42 - hunch * 0.6);
  g.save(); g.translate(hx, hy); g.rotate(head); g.beginPath(); g.ellipse(0, 0, s * 0.28, s * 0.32, 0, 0, TAU); g.fill();
  if (p.type === 'granny') { g.beginPath(); g.arc(-s * 0.13, -s * 0.3, s * 0.14, 0, TAU); g.fill(); }
  g.restore();
  p.hx = p.x + hx; p.hy = y0 - s * 1.8;
  g.lineWidth = s * 0.16;
  const sl = [-s * 0.36, -s * 1.02], sr = [s * 0.36, -s * 1.02]; let busyL = false, busyR = false;
  if (p.type === 'point') { const sw = Math.sin(k * 3 + ph) * 0.12; line(sr[0], sr[1], s * (0.75 + sw), -s * 1.95); busyR = true; }
  if (p.type === 'phone') {
    line(sr[0], sr[1], s * 0.18, -s * 1.85); g.fillRect(s * 0.02, -s * 2.18, s * 0.3, s * 0.42); g.fillStyle = 'rgba(160,210,255,.85)'; g.fillRect(s * 0.06, -s * 2.13, s * 0.22, s * 0.32); g.fillStyle = col;
    p.hy = y0 - s * 2.3; busyR = true;
    if ((t + p.fl) % 3.1 < 0.09 && mood !== 'confused' && mood !== 'laugh') { const fx = s * 0.17, fy = -s * 1.98, fr = s * (TH.key === 'day' ? 0.6 : 1.1), gl = g.createRadialGradient(fx, fy, 0, fx, fy, fr); gl.addColorStop(0, TH.key === 'day' ? 'rgba(255,255,255,.8)' : 'rgba(255,255,255,.95)'); gl.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gl; g.beginPath(); g.arc(fx, fy, fr, 0, TAU); g.fill(); g.fillStyle = col; }
  }
  if (p.type === 'boba') { // bubble tea in hand
    line(sr[0], sr[1], s * 0.26, -s * 0.78); g.beginPath(); g.moveTo(s * 0.12, -s * 1.02); g.lineTo(s * 0.42, -s * 1.02); g.lineTo(s * 0.38, -s * 0.66); g.lineTo(s * 0.16, -s * 0.66); g.closePath(); g.fill();
    g.lineWidth = s * 0.05; line(s * 0.3, -s * 1.02, s * 0.36, -s * 1.28); g.lineWidth = s * 0.16; busyR = true;
  }
  if (p.type === 'granny') { g.lineWidth = s * 0.07; line(s * 0.45, -s * 0.72, s * 0.64, 0); g.lineWidth = s * 0.16; }
  if (p.type === 'kid') {
    g.beginPath(); g.ellipse(0, -s * 1.98, s * 0.32, s * 0.22, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(0, -s * 2.38, s * 0.21, 0, TAU); g.fill();
    const w = mood === 'cheer' || mood === 'love' ? Math.sin(k * 8 + ph) * 0.15 : 0; line(-s * 0.2, -s * 2.1, -s * (0.55 + w), -s * 2.6); line(s * 0.2, -s * 2.1, s * (0.55 - w), -s * 2.6); p.hy = y0 - s * 2.7;
  }
  const w1 = Math.sin(k * 6 + ph) * 0.18, c = Math.abs(Math.sin(k * 7 + ph));
  if (arms === 'up') { if (!busyL) line(sl[0], sl[1], -s * (0.62 + w1 * 0.5), -s * 1.95); if (!busyR) line(sr[0], sr[1], s * (0.62 - w1 * 0.5), -s * 1.95); }
  else if (arms === 'clap') { if (!busyL) line(sl[0], sl[1], -s * (0.06 + 0.18 * c), -s * 1.34); if (!busyR) line(sr[0], sr[1], s * (0.06 + 0.18 * c), -s * 1.34); }
  else if (arms === 'shrug') { if (!busyL) { line(sl[0], sl[1], -s * 0.64, -s * 0.9); line(-s * 0.64, -s * 0.9, -s * 0.8, -s * 1.16); } if (!busyR) { line(sr[0], sr[1], s * 0.64, -s * 0.9); line(s * 0.64, -s * 0.9, s * 0.8, -s * 1.16); } }
  else if (arms === 'belly') { if (!busyL) line(sl[0], sl[1], -s * 0.1, -s * 0.62); if (!busyR) line(sr[0], sr[1], s * 0.1, -s * 0.62); }
  else if (arms === 'heart' && !busyL && !busyR) { line(sl[0], sl[1], -s * 0.06, -s * 2.02); line(sr[0], sr[1], s * 0.06, -s * 2.02); }
  g.restore();
}
// floating marks, confetti, sparkles
const CONF_COLS = { love: ['#ff6b8a', '#ffffff', '#ffb3c6', '#e8473c'], party: ['#e8473c', '#f5c542', '#ffffff', '#5ab0f0', '#f08ac0', '#7bd389'] };
function fxConfetti(n, love) {
  const cols = love ? CONF_COLS.love : CONF_COLS.party;
  for (let i = 0; i < n; i++) R3.fx.push({ k: 'conf', x: Math.random() * W, y: -10 - Math.random() * H * 0.35, vx: (Math.random() - 0.5) * 50, vy: 70 + Math.random() * 90, t: 0, life: 6.5, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 10, c: cols[i % cols.length], s: 5 + Math.random() * 5, ph: Math.random() * TAU });
}
function fxTick(dt) {
  const m = R3.mood, crowd = R3.crowd || [], rate = { cheer: 0.3, love: 0.28, clap: 0.75, curious: 1.3, confused: 0.42, laugh: 0.34 }[m] || 1;
  R3.fxClock = (R3.fxClock || 0) + dt;
  while (R3.fxClock > rate) {
    R3.fxClock -= rate;
    const ppl = crowd.filter(p => p.type !== 'dog' && p.hx != null); if (!ppl.length) break;
    const p = ppl[Math.floor(Math.random() * ppl.length)];
    const kind = m === 'love' ? 'heart' : (m === 'cheer' || m === 'clap') ? 'ex' : m === 'laugh' ? (Math.random() < 0.65 ? 'ha' : 'q') : 'q';
    R3.fx.push({ k: kind, x: p.hx + (Math.random() - 0.5) * 22, y: p.hy - 8, vx: (Math.random() - 0.5) * 14, vy: -(28 + Math.random() * 20), t: 0, life: 1.8, s: (kind === 'heart' ? 13 : 22) * clamp(H / 700, 0.9, 1.4), ph: Math.random() * TAU });
    if (R3.tier != null && R3.tier <= 1 && Math.random() < 0.8) R3.fx.push({ k: 'spark', x: W * (0.15 + Math.random() * 0.7), y: H * (0.06 + Math.random() * 0.42), t: 0, life: 0.9, s: 6 + Math.random() * 9 });
  }
  for (const f of R3.fx) {
    f.t += dt;
    if (f.k === 'conf') { f.vy = Math.min(f.vy + 30 * dt, 160); f.x += (f.vx + Math.sin(f.t * 3 + f.ph) * 30) * dt; f.y += f.vy * dt; f.rot += f.vr * dt; }
    else if (f.k !== 'spark') { f.x += (f.vx + Math.sin(f.t * 4 + f.ph) * 10) * dt; f.y += f.vy * dt; }
  }
  R3.fx = R3.fx.filter(f => f.t < f.life && f.y < H + 20);
}
function drawFx() {
  for (const f of R3.fx) {
    ctx.globalAlpha = f.k === 'conf' ? 1 - smoothstep(f.life - 1, f.life, f.t) : Math.min(1, f.t / 0.15) * (1 - smoothstep(f.life * 0.55, f.life, f.t));
    if (f.k === 'conf') { ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot); ctx.fillStyle = f.c; ctx.fillRect(-f.s / 2, -f.s * 0.3, f.s, f.s * 0.6 * (0.25 + 0.75 * Math.abs(Math.cos(f.t * 5 + f.ph)))); ctx.restore(); }
    else if (f.k === 'spark') {
      const r = f.s * Math.sin(Math.PI * f.t / f.life); ctx.fillStyle = '#fffbe6'; ctx.beginPath();
      ctx.moveTo(f.x, f.y - r); ctx.lineTo(f.x + r * 0.22, f.y - r * 0.22); ctx.lineTo(f.x + r, f.y); ctx.lineTo(f.x + r * 0.22, f.y + r * 0.22); ctx.lineTo(f.x, f.y + r); ctx.lineTo(f.x - r * 0.22, f.y + r * 0.22); ctx.lineTo(f.x - r, f.y); ctx.lineTo(f.x - r * 0.22, f.y - r * 0.22); ctx.closePath(); ctx.fill();
    }
    else if (f.k === 'heart') { const x = f.x, y = f.y, z = f.s; ctx.fillStyle = '#ff5f7e'; ctx.beginPath(); ctx.moveTo(x, y + z * 0.35); ctx.bezierCurveTo(x - z * 0.9, y - z * 0.25, x - z * 0.35, y - z * 0.95, x, y - z * 0.4); ctx.bezierCurveTo(x + z * 0.35, y - z * 0.95, x + z * 0.9, y - z * 0.25, x, y + z * 0.35); ctx.fill(); }
    else { const chr = f.k === 'ex' ? '！' : f.k === 'ha' ? '哈' : '？'; ctx.font = `700 ${f.s}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(10,10,20,.6)'; ctx.strokeText(chr, f.x, f.y); ctx.fillStyle = f.k === 'ex' ? '#ffd166' : f.k === 'ha' ? '#ffe7a8' : '#ffffff'; ctx.fillText(chr, f.x, f.y); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; }
  }
  ctx.globalAlpha = 1;
}
function drawBubble(g, x, y, text, k, pbx, pby) {
  if (k <= 0) return;
  g.save(); const fs = W < 420 ? 14 : 16; g.font = `700 ${fs}px ${FONT}`;
  const tw = g.measureText(text).width, bw = tw + 22, bh = fs + 16;
  let bx = pbx != null ? pbx : clamp(x - bw / 2, 8, W - bw - 8), by = pby != null ? pby : y - bh - 12;
  g.translate(x, y); g.scale(k, k); g.translate(-x, -y);
  g.fillStyle = 'rgba(255,252,242,.96)'; g.strokeStyle = 'rgba(34,29,25,.85)'; g.lineWidth = 1.5;
  g.beginPath(); g.roundRect ? g.roundRect(bx, by, bw, bh, 12) : g.rect(bx, by, bw, bh); g.fill(); g.stroke();
  const tx = clamp(x, bx + 14, bx + bw - 14); g.beginPath(); g.moveTo(tx - 7, by + bh - 1); g.lineTo(clamp(x, tx - 10, tx + 10), by + bh + Math.min(12, Math.max(8, y - 2 - by - bh))); g.lineTo(tx + 7, by + bh - 1); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#221d19'; g.textBaseline = 'middle'; g.fillText(text, bx + 11, by + bh / 2 + 1);
  g.restore();
}
function drawReveal(fl, t, dt) {
  const hy = elevY(0);
  // sky by elevation
  const es = [88, 50, 22, 7, 0].map(e => e * DEG), ys = es.map(elevY), y0 = Math.max(ys[0], -4 * H), y1 = ys[4];
  const gr = ctx.createLinearGradient(0, y0, 0, y1), span = (y1 - y0) || 1, cols = [TH.zen, TH.zen, TH.mid, TH.hor, TH.hor];
  es.forEach((e, i) => gr.addColorStop(clamp((ys[i] - y0) / span, 0, 1), cols[i]));
  ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  if (TH.star) { ctx.fillStyle = '#fff'; for (const s of STARS) { const d = [Math.cos(s.el) * Math.sin(s.az) * 1000, Math.sin(s.el) * 1000 + 1.6, Math.cos(s.el) * Math.cos(s.az) * 1000]; const p = r3proj(d[0], d[1], d[2]); if (!p) continue; ctx.globalAlpha = TH.star * (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * s.v + s.p))); ctx.fillRect(p[0], p[1], s.s, s.s); } ctx.globalAlpha = 1; }
  const sun = r3proj(-Math.sin(38 * DEG) * 1000 * Math.cos(16 * DEG), Math.sin(16 * DEG) * 1000, Math.cos(38 * DEG) * 1000 * Math.cos(16 * DEG));
  if (sun) {
    const sg = ctx.createRadialGradient(sun[0], sun[1], 2, sun[0], sun[1], Math.max(W, H) * 0.55);
    sg.addColorStop(0, TH.glow + (TH.key === 'night' ? '0.35)' : '0.9)')); sg.addColorStop(0.2, TH.glow + '0.3)'); sg.addColorStop(1, TH.glow + '0)');
    ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = TH.key === 'night' ? '#f2f1e6' : TH.key === 'dusk' ? '#ffe2b0' : '#fffbea'; ctx.beginPath(); ctx.arc(sun[0], sun[1], TH.key === 'night' ? 12 : 20, 0, TAU); ctx.fill();
  }
  // clouds as distant billboards
  if (TH.clouds) for (let i = 0; i < 5; i++) {
    const X = (i - 2) * 420 + Math.sin(i * 3.1) * 120 + t * 2, Z = 620 + (i % 3) * 260; const p = r3proj(X, 150 + (i % 2) * 40, Z); if (!p) continue;
    const w = 340 * R3.f / p[2], h = w / 2; ctx.globalAlpha = TH.key === 'night' ? 0.4 : 0.7; ctx.drawImage(TH.clouds[i % 5], p[0] - w / 2, p[1] - h / 2, w, h);
  }
  ctx.globalAlpha = 1;
  drawSmoke(fl, t, r3map);
  // a tiny plane leaving
  R3.plane += dt; const pp = r3proj((0.7 + R3.plane * 0.06) * R3.S * 3, R3.Hs, R3.D + R3.S * 0.9 + R3.plane * 8);
  if (pp && R3.plane < 14) { ctx.save(); ctx.translate(pp[0], pp[1]); ctx.rotate(-0.25); const s = Math.max(6, 900 / pp[2]) / 160; ctx.scale(s, s * 0.6); ctx.drawImage(PLANE, -80, -80); ctx.restore(); }
  // skyline, ground, crowd
  if (!skyCache) skyCache = buildSkyline();
  if (hy < H + 10) {
    ctx.drawImage(skyCache.c, 0, hy - skyCache.h + 2, W, skyCache.h);
    const gg = ctx.createLinearGradient(0, hy, 0, H); gg.addColorStop(0, TH.ground[0]); gg.addColorStop(1, TH.ground[1]); ctx.fillStyle = gg; ctx.fillRect(0, hy, W, H - hy + 2);
  }
  if (!R3.crowd) R3.crowd = makeCrowd();
  const S0 = clamp(H / 540, 1.1, 1.9), uiTop = H - 100 - SAB, stand = Math.min(H + 8, uiTop + S0 * 46 * 0.62); // feet on the plaza, heads clear of the buttons
  const slide = smoothstep(R3.a1 + 22 * DEG, R3.a1, R3.a), baseY = stand + (1 - slide) * H * 0.45, mood = R3.done ? R3.mood : 'curious';
  for (const p of R3.crowd) if (p.row === 0) drawPerson(ctx, p, baseY - S0 * 16, t, mood);
  for (const p of R3.crowd) if (p.row === 1) drawPerson(ctx, p, baseY, t, mood);
  if (R3.done) fxTick(dt);
  drawFx();
  const maxY = H - 128 - SAB;
  for (const b of R3.bubbles) {
    const age = t - b.t0; if (age < 0 || age > b.life) continue; const p = R3.crowd[b.i];
    ctx.globalAlpha = Math.min(1, age / 0.2) * (1 - smoothstep(b.life - 0.45, b.life, age));
    drawBubble(ctx, p ? p.hx : b.ax, p ? Math.min(p.hy, maxY) : b.ay, b.text, Math.min(1, easeOut(Math.min(1, age / 0.25)) * 1.06), b.bx, b.by);
    ctx.globalAlpha = 1;
  }
  if (R3.stamp) { // the teacher's seal lands in the corner
    const age = t - R3.stamp.t0;
    if (age > 0) { const size = clamp(Math.min(W, H) * 0.17, 66, 120), sc = 1 + 0.7 * (1 - easeOut(Math.min(1, age / 0.22))); ctx.save(); ctx.globalAlpha = Math.min(1, age / 0.12); ctx.translate(W - size * 0.72 - 10, size * 0.72 + 16); ctx.scale(sc, sc); sealStamp(ctx, 0, 0, size, R3.stamp.text, 5); ctx.restore(); ctx.globalAlpha = 1; }
  }
}

// draw into an offscreen canvas at a fixed size (share cards, promo art), then put everything back
function withTarget(canvas, w, h, dpr, bottomInset, fn) {
  const keys = ['a', 'f', 'py', 'S', 'D', 'a0', 'a1', 'midX', 'midY', 'beta', 'Hs', 'plane', 'stamp', 'done', 'mood', 'tier', 'stream', 'box', 'start', 'crowd', 'bubbles', 'fx', 'fxClock'];
  const save = { ctx, W, H, DPR, SAB, sw: smokeCv.width, sh: smokeCv.height, sky: skyCache, r3: {} };
  keys.forEach(k => save.r3[k] = R3[k]);
  try {
    ctx = canvas.getContext('2d'); W = w; H = h; DPR = dpr; SAB = bottomInset;
    smokeCv.width = Math.round(w * dpr * SMK); smokeCv.height = Math.round(h * dpr * SMK);
    skyCache = null; R3.crowd = null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return fn();
  } finally {
    ctx = save.ctx; W = save.W; H = save.H; DPR = save.DPR; SAB = save.SAB;
    smokeCv.width = save.sw; smokeCv.height = save.sh; skyCache = save.sky;
    keys.forEach(k => R3[k] = save.r3[k]);
  }
}
