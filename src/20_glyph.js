// ───────── glyphs: font → mask → skeleton strokes → 描紅 guide ─────────
const FONT = '"LXGW WenKai TC","Kaiti TC","BiauKai","DFKai-SB","STKaiti","KaiTi","Noto Serif TC","Noto Serif CJK TC","Songti TC",serif';
const GN = 128, GR = 512;
const glyphs = new Map();
async function loadFont(text, weights = [400], wait = 3500) {
  if (!document.fonts || !document.fonts.load) return;
  try { await Promise.race([Promise.all(weights.map(w => document.fonts.load(`${w} 64px "LXGW WenKai TC"`, text || '天書'))), new Promise(r => setTimeout(r, wait))]); } catch (e) { }
}
function thin(src, N) {
  const a = src.slice(); const del = [];
  let changed = true;
  while (changed) {
    changed = false;
    for (let pass = 0; pass < 2; pass++) {
      del.length = 0;
      for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
        const i = y * N + x; if (!a[i]) continue;
        const p2 = a[i - N], p3 = a[i - N + 1], p4 = a[i + 1], p5 = a[i + N + 1], p6 = a[i + N], p7 = a[i + N - 1], p8 = a[i - 1], p9 = a[i - N - 1];
        const B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9; if (B < 2 || B > 6) continue;
        const A = (!p2 && p3 ? 1 : 0) + (!p3 && p4 ? 1 : 0) + (!p4 && p5 ? 1 : 0) + (!p5 && p6 ? 1 : 0) + (!p6 && p7 ? 1 : 0) + (!p7 && p8 ? 1 : 0) + (!p8 && p9 ? 1 : 0) + (!p9 && p2 ? 1 : 0);
        if (A !== 1) continue;
        if (pass === 0) { if (p2 * p4 * p6 || p4 * p6 * p8) continue; }
        else { if (p2 * p4 * p8 || p2 * p6 * p8) continue; }
        del.push(i);
      }
      if (del.length) { changed = true; for (const i of del) a[i] = 0; }
    }
  }
  return a;
}
function rdp(pts, eps) {
  if (pts.length < 3) return pts.slice();
  const a = pts[0], b = pts[pts.length - 1]; const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy);
  let dm = -1, idx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i];
    const d = L < 1e-6 ? Math.hypot(p.x - a.x, p.y - a.y) : Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / L;
    if (d > dm) { dm = d; idx = i; }
  }
  if (dm > eps) { const l = rdp(pts.slice(0, idx + 1), eps), r = rdp(pts.slice(idx), eps); return l.slice(0, -1).concat(r); }
  return [a, b];
}
const NB8 = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
function traceStrokes(sk, N) {
  const vis = new Uint8Array(N * N), pix = [], tmp = [];
  for (let i = 0; i < N * N; i++) if (sk[i]) pix.push(i);
  const free = (i) => {
    tmp.length = 0; const x = i % N, y = (i / N) | 0;
    for (let k = 0; k < 8; k++) { const xx = x + NB8[k][0], yy = y + NB8[k][1]; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue; const j = yy * N + xx; if (sk[j] && !vis[j]) tmp.push(j, k); }
    return tmp.length / 2;
  };
  const polys = [];
  for (; ;) {
    let best = -1, bs = 1e9;
    for (const i of pix) { if (vis[i]) continue; const n = free(i); const sc = (n <= 1 ? 0 : 10000) + ((i / N) | 0) + 0.55 * (i % N); if (sc < bs) { bs = sc; best = i; } }
    if (best < 0) break;
    const path = [best]; vis[best] = 1; let cur = best, dx = 0, dy = 0;
    for (; ;) {
      if (!free(cur)) break;
      let pj = -1, ps = -1e9;
      for (let a = 0; a < tmp.length; a += 2) {
        const j = tmp[a], k = tmp[a + 1], sx = NB8[k][0], sy = NB8[k][1];
        let s = (dx || dy) ? (sx * dx + sy * dy) / Math.hypot(sx, sy) : 0; if (k < 4) s += 0.12;
        if (s > ps) { ps = s; pj = j; }
      }
      if ((dx || dy) && ps < -0.25) break;
      vis[pj] = 1; path.push(pj);
      const bk = path[Math.max(0, path.length - 6)], bx = bk % N, by = (bk / N) | 0, px = pj % N, py = (pj / N) | 0;
      const L = Math.hypot(px - bx, py - by) || 1; dx = (px - bx) / L; dy = (py - by) / L; cur = pj;
    }
    polys.push(path);
  }
  // drop short spurs that touch another stroke
  const owner = new Int32Array(N * N).fill(-1); polys.forEach((p, pi) => p.forEach(i => owner[i] = pi));
  const touches = (p, pi) => { for (const i of p) { const x = i % N, y = (i / N) | 0; for (const [ox, oy] of NB8) { const xx = x + ox, yy = y + oy; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue; const o = owner[yy * N + xx]; if (o >= 0 && o !== pi) return true; } } return false; };
  let ps = polys.filter((p, pi) => p.length >= 8 || (p.length >= 3 && !touches(p, pi))).map(p => p.map(i => ({ x: i % N, y: (i / N) | 0 })));
  // merge straight continuations broken at crossings
  const dirAt = (p, end) => { const n = p.length; const a = end ? p[Math.max(0, n - 7)] : p[0], b = end ? p[n - 1] : p[Math.min(n - 1, 6)]; const L = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / L, y: (b.y - a.y) / L }; };
  for (let guard = 0; guard < 60; guard++) {
    let did = false;
    outer: for (let a = 0; a < ps.length; a++) for (let b = 0; b < ps.length; b++) {
      if (a === b) continue; const A = ps[a], B = ps[b], e = A[A.length - 1], s = B[0];
      if (Math.hypot(e.x - s.x, e.y - s.y) > 4.6) continue;
      const da = dirAt(A, true), db = dirAt(B, false); if (da.x * db.x + da.y * db.y < 0.74) continue;
      ps[a] = A.concat(B); ps.splice(b, 1); did = true; break outer;
    }
    if (!did) break;
  }
  // simplify, split at sharp corners, give each piece a natural writing direction
  const out = [];
  for (const p of ps) {
    const s = rdp(p, 0.95);
    let piece = [s[0]];
    for (let i = 1; i < s.length; i++) {
      piece.push(s[i]);
      if (i < s.length - 1) {
        const ax = s[i].x - s[i - 1].x, ay = s[i].y - s[i - 1].y, bx = s[i + 1].x - s[i].x, by = s[i + 1].y - s[i].y;
        const c = (ax * bx + ay * by) / ((Math.hypot(ax, ay) * Math.hypot(bx, by)) || 1);
        if (c < 0.2) { out.push(piece); piece = [s[i]]; }
      }
    }
    out.push(piece);
  }
  const strokes = [];
  for (let st of out) {
    let len = 0; for (let i = 1; i < st.length; i++) len += Math.hypot(st[i].x - st[i - 1].x, st[i].y - st[i - 1].y);
    if (len < 2.5 && out.length > 1) continue;
    const a = st[0], b = st[st.length - 1], dx = b.x - a.x, dy = b.y - a.y;
    if ((Math.abs(dx) > Math.abs(dy) * 1.25 && dx < 0) || (Math.abs(dy) >= Math.abs(dx) * 1.25 && dy < 0)) st = st.slice().reverse();
    strokes.push(st.map(q => ({ x: (q.x + 0.5) / N, y: (q.y + 0.5) / N })));
  }
  strokes.sort((A, B) => (A[0].y + A[0].x * 0.45) - (B[0].y + B[0].x * 0.45));
  // 先橫後豎: a horizontal that crosses an earlier vertical moves in front of it
  const dir = st => { const a = st[0], b = st[st.length - 1]; return Math.abs(b.x - a.x) > Math.abs(b.y - a.y) * 1.2 ? 'h' : Math.abs(b.y - a.y) > Math.abs(b.x - a.x) * 1.2 ? 'v' : 'd'; };
  const cr = (p, q, r, s) => { const o = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); return o(p, q, r) * o(p, q, s) < 0 && o(r, s, p) * o(r, s, q) < 0; };
  const crosses = (A, B) => { for (let i = 1; i < A.length; i++) for (let j = 1; j < B.length; j++) if (cr(A[i - 1], A[i], B[j - 1], B[j])) return true; return false; };
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < strokes.length; i++) for (let j = i + 1; j < strokes.length; j++) {
    if (dir(strokes[i]) !== 'h' && dir(strokes[j]) === 'h' && crosses(strokes[i], strokes[j])) { const h = strokes.splice(j, 1)[0]; strokes.splice(i, 0, h); }
  }
  return strokes;
}
function distT(mask, N) {
  const INF = 1e9, d = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) d[i] = mask[i] ? 0 : INF;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x; let v = d[i]; if (v === 0) continue;
    if (x > 0) v = Math.min(v, d[i - 1] + 3);
    if (y > 0) { v = Math.min(v, d[i - N] + 3); if (x > 0) v = Math.min(v, d[i - N - 1] + 4); if (x < N - 1) v = Math.min(v, d[i - N + 1] + 4); }
    d[i] = v;
  }
  for (let y = N - 1; y >= 0; y--) for (let x = N - 1; x >= 0; x--) {
    const i = y * N + x; let v = d[i]; if (v === 0) continue;
    if (x < N - 1) v = Math.min(v, d[i + 1] + 3);
    if (y < N - 1) { v = Math.min(v, d[i + N] + 3); if (x < N - 1) v = Math.min(v, d[i + N + 1] + 4); if (x > 0) v = Math.min(v, d[i + N - 1] + 4); }
    d[i] = v;
  }
  for (let i = 0; i < N * N; i++) d[i] /= 3;
  return d;
}
// distance transform that also remembers which seed is nearest
function distIdx(seeds, N) {
  const d = new Float32Array(N * N), id = Int32Array.from(seeds);
  for (let i = 0; i < N * N; i++) d[i] = id[i] >= 0 ? 0 : 1e9;
  const relax = (i, j, w) => { if (d[j] + w < d[i]) { d[i] = d[j] + w; id[i] = id[j]; } };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x; if (x > 0) relax(i, i - 1, 3);
    if (y > 0) { relax(i, i - N, 3); if (x > 0) relax(i, i - N - 1, 4); if (x < N - 1) relax(i, i - N + 1, 4); }
  }
  for (let y = N - 1; y >= 0; y--) for (let x = N - 1; x >= 0; x--) {
    const i = y * N + x; if (x < N - 1) relax(i, i + 1, 3);
    if (y < N - 1) { relax(i, i + N, 3); if (x < N - 1) relax(i, i + N + 1, 4); if (x > 0) relax(i, i + N - 1, 4); }
  }
  for (let i = 0; i < N * N; i++) d[i] /= 3;
  return { d, id };
}
function getGlyph(ch) {
  if (glyphs.has(ch)) return glyphs.get(ch);
  const raw = cvs(GR, GR), rc = raw.getContext('2d', { willReadFrequently: true });
  rc.font = `400 ${Math.round(GR * 0.78)}px ${FONT}`; rc.textAlign = 'center'; rc.textBaseline = 'middle'; rc.fillStyle = '#000';
  rc.fillText(ch, GR / 2, GR / 2);
  const d = rc.getImageData(0, 0, GR, GR).data;
  let x0 = GR, y0 = GR, x1 = -1, y1 = -1;
  for (let y = 0; y < GR; y++) { const row = y * GR; for (let x = 0; x < GR; x++) if (d[(row + x) * 4 + 3] > 96) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  if (x1 < 0) { glyphs.set(ch, null); return null; }
  const w = x1 - x0 + 1, h = y1 - y0 + 1, s = Math.min(0.8 * GR / Math.max(w, h), 1.75);
  const norm = cvs(GR, GR), nc = norm.getContext('2d', { willReadFrequently: true });
  nc.setTransform(s, 0, 0, s, GR / 2 - s * (x0 + x1 + 1) / 2, GR / 2 - s * (y0 + y1 + 1) / 2); nc.drawImage(raw, 0, 0); nc.setTransform(1, 0, 0, 1, 0, 0);
  const m = cvs(GN, GN), mc = m.getContext('2d', { willReadFrequently: true }); mc.drawImage(norm, 0, 0, GN, GN);
  const md = mc.getImageData(0, 0, GN, GN).data, mask = new Uint8Array(GN * GN);
  let ink = 0; for (let i = 0; i < GN * GN; i++) if (md[i * 4 + 3] > 100) { mask[i] = 1; ink++; }
  const strokes = traceStrokes(thin(mask, GN), GN);
  const dtInk = distT(mask, GN);
  // 描紅: red outline ring + pale fill
  const red = cvs(GR, GR), rdc = red.getContext('2d'); rdc.drawImage(norm, 0, 0); rdc.globalCompositeOperation = 'source-in'; rdc.fillStyle = '#e0402f'; rdc.fillRect(0, 0, GR, GR);
  const guide = cvs(GR, GR), gc = guide.getContext('2d');
  for (let a = 0; a < 20; a++) { const t = a / 20 * TAU; gc.drawImage(red, Math.cos(t) * 6, Math.sin(t) * 6); }
  gc.globalCompositeOperation = 'destination-out'; gc.drawImage(norm, 0, 0);
  gc.globalCompositeOperation = 'source-over'; gc.globalAlpha = 0.2; gc.drawImage(red, 0, 0); gc.globalAlpha = 1;
  // skeleton sample points (grid units) with stroke direction, for coverage
  const skel = []; let len = 0;
  strokes.forEach((st, si) => {
    for (let i = 1; i < st.length; i++) {
      const a = st[i - 1], b = st[i], L = Math.hypot(b.x - a.x, b.y - a.y); len += L;
      const n = Math.max(1, Math.ceil(L * GN)), tx = (b.x - a.x) / (L || 1), ty = (b.y - a.y) / (L || 1);
      for (let k = 0; k < n; k++) { const t = k / n; skel.push({ x: lerp(a.x, b.x, t) * GN, y: lerp(a.y, b.y, t) * GN, s: si, tx, ty }); }
    }
    const e = st[st.length - 1], p = st[st.length - 2] || e, L = Math.hypot(e.x - p.x, e.y - p.y) || 1;
    skel.push({ x: e.x * GN, y: e.y * GN, s: si, tx: (e.x - p.x) / L, ty: (e.y - p.y) / L });
  });
  const seeds = new Int32Array(GN * GN).fill(-1);
  skel.forEach((q, i) => { const xi = Math.round(q.x), yi = Math.round(q.y); if (xi >= 0 && yi >= 0 && xi < GN && yi < GN) seeds[yi * GN + xi] = i; });
  const near = distIdx(seeds, GN);
  const g = { ch, mask, dtInk, guide, norm, strokes, skel, len, ink, dtSkel: near.d, idSkel: near.id };
  glyphs.set(ch, g); return g;
}
