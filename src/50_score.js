// ───────── grading: coverage × precision, teacher's red circles, report card ─────────
// eight grades: a gold 神品 on top, the joke grade 天書 at the bottom
const GRADES = [[97, '神品'], [90, '甲上'], [82, '甲'], [74, '甲下'], [66, '乙上'], [58, '乙'], [46, '丙'], [0, '天書']];
const gradeOf = s => GRADES.find(g => s >= g[0])[1];
const tierOf = s => GRADES.findIndex(g => s >= g[0]);
const tierColor = t => t === 0 ? '#c29313' : t <= 3 ? '#c8281e' : t <= 5 ? '#a4561d' : t === 6 ? '#7a6f66' : '#3a3330';
function nextUp(s) { const t = tierOf(s); if (t <= 0) return null; const [min, g] = GRADES[t - 1]; return { g, need: min - s }; }
const COMMENTS = {
  '神品': ['神乎其技', '此字只應天上有', '老師甘拜下風', '可以直接裱框了', '書聖轉世', '天空都亮了'],
  '甲上': ['筆走龍蛇', '老師想把天空裱起來', '雲都停下來看了', '下筆如有神', '寫得真漂亮'],
  '甲': ['飛得穩寫得好', '結構端正再接再厲', '有書法家的架勢了', '再細一點就甲上'],
  '甲下': ['大致不錯收筆再穩', '有模有樣小處飄了', '架子有了再修細節', '進步空間很大喔'],
  '乙上': ['看得出是字加油', '筆畫散了慢慢來', '轉彎再早一點', '繼續練會更好'],
  '乙': ['今天風有點大嗎', '字形歪了多飛幾次', '方向感再加強', '老師看得好吃力'],
  '丙': ['老師需要眼鏡', '這是草書嗎', '請先練直線', '筆畫在打架'],
  '天書': ['此乃天書', '外星人看得懂嗎', '神明也看不懂', '建議改行畫畫', '老師當場石化']
};
function playerPoints(fl, ci, t) {
  const ox = ci * GAP, pts = [];
  for (const p of fl.puffs) { if (p.c !== ci) continue; const [x, y] = fl.puffPos(p, t); pts.push({ x: (x - ox) * GN, y: y * GN, r: Math.min(fl.puffR(p, t), 0.034) * GN, a: fl.puffA(p, t), t0: p.t0, bx: p.x, by: p.y }); }
  for (let k = 0; k < pts.length; k++) { // writing direction from neighbours in time
    const c = pts[k], a = pts[k - 1], b = pts[k + 1], A = a && c.t0 - a.t0 < 0.12 ? a : c, B = b && b.t0 - c.t0 < 0.12 ? b : c;
    const tx = B.bx - A.bx, ty = B.by - A.by, L = Math.hypot(tx, ty);
    if (L > 1e-6) { c.tx = tx / L; c.ty = ty / L; } else { c.tx = 1; c.ty = 0; c.iso = true; }
  }
  return pts;
}
const SC = { c0: 4.5, c1: 10, p0: 5, p1: 10.5, beta: 1.4 };
function scoreChar(fl, ci, glyph, t, mode) {
  let pts = playerPoints(fl, ci, t).filter(p => p.a > 0.05);
  const res = { score: 0, cov: 0, prec: 0, n: pts.length, good: [], pts, grade: '天書', dx: 0, dy: 0 };
  if (!glyph || pts.length < 10 || !glyph.skel.length) return res;
  if (mode === 'memory') { // forgive size/position when writing from memory
    const xs = pts.map(p => p.x).sort((a, b) => a - b), ys = pts.map(p => p.y).sort((a, b) => a - b), q = a => a[Math.floor(a.length * 0.03)], Q = a => a[Math.floor(a.length * 0.97)];
    let mx0 = GN, my0 = GN, mx1 = 0, my1 = 0; for (let i = 0; i < GN * GN; i++) if (glyph.mask[i]) { const x = i % GN, y = (i / GN) | 0; if (x < mx0) mx0 = x; if (x > mx1) mx1 = x; if (y < my0) my0 = y; if (y > my1) my1 = y; }
    const pw = Math.max(4, Q(xs) - q(xs)), ph = Math.max(4, Q(ys) - q(ys)), s = clamp(Math.sqrt(((mx1 - mx0) * (my1 - my0)) / (pw * ph)), 0.72, 1.4);
    const pcx = (Q(xs) + q(xs)) / 2, pcy = (Q(ys) + q(ys)) / 2, tcx = (mx0 + mx1) / 2, tcy = (my0 + my1) / 2;
    pts = pts.map(p => ({ ...p, x: tcx + (p.x - pcx) * s, y: tcy + (p.y - pcy) * s }));
    res.pts = pts;
  }
  const seeds = new Int32Array(GN * GN).fill(-1);
  pts.forEach((p, i) => { const xi = Math.round(p.x), yi = Math.round(p.y); if (xi >= 0 && yi >= 0 && xi < GN && yi < GN) seeds[yi * GN + xi] = i; });
  const NP = distIdx(seeds, GN), sk = glyph.skel;
  const fc = d => d <= SC.c0 ? 1 : d >= SC.c1 ? 0 : 1 - (d - SC.c0) / (SC.c1 - SC.c0);
  const fp = d => d <= SC.p0 ? 1 : d >= SC.p1 ? 0 : 1 - (d - SC.p0) / (SC.p1 - SC.p0);
  const al = (ax, ay, bx, by) => 0.3 + 0.7 * smoothstep(0.3, 0.8, Math.abs(ax * bx + ay * by));
  const cell = (x, y) => { const xi = Math.round(x), yi = Math.round(y); return xi < 0 || yi < 0 || xi >= GN || yi >= GN ? -1 : yi * GN + xi; };
  const ratio = pts.length * fl.o.spacing / Math.max(0.2, glyph.len), lenPen = ratio > 1.6 ? clamp(1 - (ratio - 1.6) * 0.35, 0.55, 1) : 1;
  let best = null;
  for (let dy = -8; dy <= 8; dy += 2) for (let dx = -8; dx <= 8; dx += 2) {
    let cov = 0;
    for (const s of sk) { const i = cell(s.x - dx, s.y - dy); if (i < 0) continue; const d = NP.d[i]; if (d >= SC.c1) continue; const p = pts[NP.id[i]]; cov += fc(d) * (p.iso ? 0.7 : al(s.tx, s.ty, p.tx, p.ty)); }
    cov /= sk.length;
    let prec = 0;
    for (const p of pts) { const i = cell(p.x + dx, p.y + dy); if (i < 0) continue; const d = glyph.dtSkel[i]; if (d >= SC.p1) continue; const s = sk[glyph.idSkel[i]]; prec += fp(d) * (p.iso ? 0.7 : al(s.tx, s.ty, p.tx, p.ty)); }
    prec /= pts.length;
    const b2 = SC.beta * SC.beta, F = (cov + prec) > 0 ? (1 + b2) * cov * prec / (b2 * prec + cov) : 0;
    const v = F - Math.hypot(dx, dy) * (mode === 'memory' ? 0.0008 : 0.002);
    if (!best || v > best.v) best = { v, F, cov, prec, dx, dy };
  }
  res.cov = best.cov; res.prec = best.prec; res.dx = best.dx; res.dy = best.dy; res.ratio = ratio;
  res.score = Math.round(clamp(100 * Math.pow(best.F, 0.75) * lenPen * 1.04, 0, 100)); res.grade = gradeOf(res.score);
  glyph.strokes.forEach((st, si) => {
    let n = 0, ok = 0;
    for (const q of sk) { if (q.s !== si) continue; n++; const i = cell(q.x - best.dx, q.y - best.dy); if (i >= 0 && NP.d[i] <= 5) ok++; }
    if (n >= 4 && ok / n >= 0.86) res.good.push({ si, len: n });
  });
  res.good.sort((a, b) => b.len - a.len);
  return res;
}
function teacherWords(ch, r, secs) {
  const rnd = rng32(hashStr(ch + r.score)), main = pick(COMMENTS[r.grade], rnd());
  let diag = '';
  if (r.cov < 0.62 && r.prec > 0.72) diag = '筆畫還沒寫完喔';
  else if (r.prec < 0.55 && r.cov > 0.7) diag = '煙噴太多啦';
  else if (secs < 18 && r.score >= 82) diag = '下筆果斷';
  else if (r.score >= 97) diag = '已達神品';
  else if (r.score >= 90) diag = '收筆漂亮';
  return { main, diag };
}
const INK = (() => { const c = cvs(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(30,24,20,.95)'); gr.addColorStop(0.55, 'rgba(30,24,20,.6)'); gr.addColorStop(1, 'rgba(30,24,20,0)'); g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 32, 0, TAU); g.fill(); return c; })();
function brushCircle(g, cx, cy, rx, ry, seed, w = 7) {
  const r = rng32(seed), a0 = r() * TAU, turns = 1.1 + r() * 0.1, n = 72;
  g.strokeStyle = 'rgba(206,44,32,.88)'; g.lineCap = 'round';
  let px = null, py = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = a0 + t * turns * TAU, wob = 1 + 0.05 * Math.sin(t * 7 + seed) + (t - 0.5) * 0.09;
    const x = cx + Math.cos(a) * rx * wob, y = cy + Math.sin(a) * ry * wob;
    if (px !== null) { g.lineWidth = w * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, t * 1.05))); g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke(); }
    px = x; py = y;
  }
}
function sealStamp(g, x, y, size, text, seed) {
  const gold = text === '神品';
  g.save(); g.translate(x, y); g.rotate(-0.07);
  if (gold) { const gg = g.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2); gg.addColorStop(0, '#f6d773'); gg.addColorStop(0.45, '#d4a21c'); gg.addColorStop(1, '#9c6f0a'); g.fillStyle = gg; }
  else g.fillStyle = '#c8281e';
  g.beginPath(); g.roundRect ? g.roundRect(-size / 2, -size / 2, size, size, size * 0.08) : g.rect(-size / 2, -size / 2, size, size); g.fill();
  g.strokeStyle = gold ? '#7a1c10' : '#fbe9dc'; g.lineWidth = size * 0.035; g.strokeRect(-size * 0.4, -size * 0.4, size * 0.8, size * 0.8);
  g.fillStyle = gold ? '#7a1c10' : '#fbefe6'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const chs = [...text];
  if (chs.length === 1) { g.font = `700 ${size * 0.6}px ${FONT}`; g.fillText(chs[0], 0, size * 0.03); }
  else { g.font = `700 ${size * 0.36}px ${FONT}`; g.fillText(chs[0], 0, -size * 0.17); g.fillText(chs[1], 0, size * 0.2); }
  g.globalCompositeOperation = 'destination-out'; const r = rng32(seed);
  for (let i = 0; i < 70; i++) { g.globalAlpha = 0.25 + r() * 0.5; g.beginPath(); g.arc((r() - 0.5) * size, (r() - 0.5) * size, r() * size * 0.025, 0, TAU); g.fill(); }
  g.restore();
}
function paperFill(g, w, h, seed) {
  g.fillStyle = '#f7efdc'; g.fillRect(0, 0, w, h);
  const r = rng32(seed), n = Math.round(w * h / 3470);
  g.strokeStyle = 'rgba(150,120,80,.07)'; g.lineWidth = 1;
  for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, a = r() * TAU, l = 8 + r() * 26; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  const m = Math.max(w, h), vg = g.createRadialGradient(w / 2, h / 2, m * 0.3, w / 2, h / 2, m * 0.75); vg.addColorStop(0, 'rgba(120,80,40,0)'); vg.addColorStop(1, 'rgba(120,80,40,.16)'); g.fillStyle = vg; g.fillRect(0, 0, w, h);
}
function drawSheet(cvEl, info) {
  const g = cvEl.getContext('2d'), Wc = cvEl.width, Hc = cvEl.height; g.setTransform(1, 0, 0, 1, 0, 0);
  paperFill(g, Wc, Hc, hashStr(info.ch + info.date));
  // header
  sealStamp(g, 110, 108, 96, '天書', 7);
  g.fillStyle = '#221d19'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.font = `700 50px ${FONT}`; g.fillText(info.title, 186, 112);
  g.font = `400 30px ${FONT}`; g.fillStyle = '#6b5f53'; g.fillText(info.sub, 188, 154);
  // grid
  const S = 760, gx = 92, gy = 214;
  g.fillStyle = 'rgba(255,250,238,.7)'; g.fillRect(gx, gy, S, S);
  g.strokeStyle = 'rgba(206,44,32,.75)'; g.lineWidth = 4; g.strokeRect(gx, gy, S, S);
  g.setLineDash([16, 14]); g.lineWidth = 2; g.strokeStyle = 'rgba(206,44,32,.38)';
  g.beginPath(); g.moveTo(gx + S / 2, gy); g.lineTo(gx + S / 2, gy + S); g.moveTo(gx, gy + S / 2); g.lineTo(gx + S, gy + S / 2); g.moveTo(gx, gy); g.lineTo(gx + S, gy + S); g.moveTo(gx + S, gy); g.lineTo(gx, gy + S); g.stroke(); g.setLineDash([]);
  if (info.glyph && info.showGuide !== false) { g.globalAlpha = 0.42; g.drawImage(info.glyph.guide, gx, gy, S, S); g.globalAlpha = 1; }
  // the student's smoke, as ink
  g.save(); g.beginPath(); g.rect(gx - 30, gy - 30, S + 60, S + 60); g.clip();
  const k = S / GN;
  for (const p of info.pts) { const R = Math.max(2, p.r * k * 1.5); g.globalAlpha = 0.5 * clamp(p.a == null ? 1 : p.a * 1.1, 0, 1); g.drawImage(INK, gx + (p.x + (info.dx || 0)) * k - R, gy + (p.y + (info.dy || 0)) * k - R, R * 2, R * 2); }
  g.restore(); g.globalAlpha = 1;
  // teacher's circles: the better the grade, the more red ink
  const tier = tierOf(info.score), nCirc = [0, 0, 4, 3, 2, 0, 0, 0][tier];
  if (tier <= 1) brushCircle(g, gx + S / 2, gy + S / 2, S * 0.47, S * 0.45, 3, 10);
  if (tier === 0) brushCircle(g, gx + S / 2, gy + S / 2, S * 0.43, S * 0.41, 29, 8);
  if (info.glyph && nCirc) info.good.slice(0, nCirc).forEach((gd, i) => {
    const st = info.glyph.strokes[gd.si]; let x0 = 1, y0 = 1, x1 = 0, y1 = 0; for (const q of st) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
    const cx = gx + (x0 + x1) / 2 * S, cy = gy + (y0 + y1) / 2 * S, rx = Math.max(40, (x1 - x0) * S / 2 + 34), ry = Math.max(40, (y1 - y0) * S / 2 + 34);
    brushCircle(g, cx, cy, Math.min(rx, S * 0.5), Math.min(ry, S * 0.5), 11 + i * 17, 7);
  });
  // vertical red comment on the right
  g.fillStyle = '#c62c20'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const cm = [...info.comment.main]; const fs = cm.length > 7 ? 48 : 56; g.font = `700 ${fs}px ${FONT}`;
  cm.forEach((c, i) => g.fillText(c, 966, gy + 40 + i * (fs * 1.08)));
  if (info.comment.diag) { g.font = `400 32px ${FONT}`; [...info.comment.diag].forEach((c, i) => g.fillText(c, 1028, gy + 70 + i * 36)); }
  // grade, score, stats
  sealStamp(g, 200, 1096, 190, info.grade, hashStr(info.grade));
  g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = tier === 0 ? '#a87a0c' : '#c62c20';
  g.font = `700 140px ${FONT}`; const sc = String(info.score); g.fillText(sc, 342, 1142); const sw = g.measureText(sc).width;
  g.font = `700 46px ${FONT}`; g.fillText('分', 354 + sw, 1140);
  g.strokeStyle = 'rgba(198,44,32,.85)'; g.lineCap = 'round'; g.lineWidth = 7; g.beginPath(); g.moveTo(342, 1166); g.quadraticCurveTo(342 + sw / 2, 1156, 410 + sw, 1170); g.stroke();
  if (tier <= 1) { g.lineWidth = 5; g.beginPath(); g.moveTo(352, 1183); g.quadraticCurveTo(342 + sw / 2, 1174, 400 + sw, 1187); g.stroke(); }
  g.fillStyle = '#4b4138'; g.font = `400 28px ${FONT}`;
  g.fillText(`完整 ${Math.round(info.cov * 100)}%　精準 ${Math.round(info.prec * 100)}%　${info.time}`, 344, 1226);
  // the eight-grade ladder, this grade lit up
  const lx = 342, lw = 80, gap = 6.3, ly = 1250;
  GRADES.forEach(([, name], i) => {
    const x = lx + i * (lw + gap), on = i === tier;
    g.beginPath(); g.roundRect ? g.roundRect(x, ly, lw, 44, 8) : g.rect(x, ly, lw, 44);
    if (on) { g.fillStyle = tierColor(i); g.fill(); } else { g.strokeStyle = 'rgba(34,29,25,.22)'; g.lineWidth = 2; g.stroke(); }
    g.fillStyle = on ? '#fff8ec' : 'rgba(34,29,25,.42)'; g.font = `700 24px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(name, x + lw / 2, ly + 23);
  });
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#8a7c6d'; g.font = `400 24px ${FONT}`; g.textAlign = 'right'; g.fillText(`天書・${siteHost()}`, Wc - 50, Hc - 26);
  g.textAlign = 'left'; g.fillText(info.footer || '', 56, Hc - 26);
}
