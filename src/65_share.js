// ───────── sharing: a 9:16 story picture, the report card, the share sheet, links ─────────
const SITE = 'https://tianshu-sky.vercel.app/';
// where friends should land: the official address, unless this page is served from a domain of its own
function siteUrl() {
  try {
    if (topLevel() && /^https?:$/.test(location.protocol) && !/(^|\.)(claude\.ai|claudeusercontent\.com|claude\.site|vercel\.app)$/i.test(location.hostname)) return location.origin + location.pathname;
  } catch (e) { }
  return SITE;
}
const siteHost = () => siteUrl().replace(/^https?:\/\//, '').replace(/\/$/, '');
const IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isFreeCtx = c => c.kind === 'free' || (c.kind === 'replay' && !!c.msg && c.msg.free);
const uniq = s => [...new Set(s)].join('');
function revealBox(fl, t) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of fl.puffs) { if (fl.puffA(p, t) < 0.03) continue; const [x, y] = fl.puffPos(p, t); if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  return x1 > x0 ? [x0 - 0.06, y0 - 0.06, x1 + 0.06, y1 + 0.06] : null;
}
function crowdText() {
  const c = G.ctx || {};
  return uniq([...CROWD.tiers.flat(), ...Object.values(CROWD.chants).flat(), ...Object.values(CROWD.chars).flat(), ...Object.values(CROWD.themes).flat(), ...CROWD.letter, ...CROWD.keys.flatMap(k => [...k[1], ...(k[2] || [])]), ...CROWD.free].join('') + '「」耶！？是好像嗎有人寫給你幸福' + (c.chars || []).join('') + ((c.msg && c.msg.text) || ''));
}
function sheetText(info) { return uniq(info.title + info.sub + info.comment.main + (info.comment.diag || '') + info.time + info.footer + '完整精準分用時%0123456789天書・' + siteHost() + GRADES.map(g => g[1]).join('')); }
function rr(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r);
  else { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
}

// ── the ground scene, redrawn offscreen at a fixed size for a picture ──
function sceneTime() { return G.doneT != null ? G.doneT + 3.6 : G.fl.t; }
function drawCardScene(canvas, w, h, d, opts = {}) {
  const fl = G.fl, c = G.ctx, t = sceneTime(), seed = hashStr((c.chars || []).join('') + (c.seed || 0) + G.run);
  withTarget(canvas, w, h, d, opts.inset != null ? opts.inset : -72, () => {
    const box = isFreeCtx(c) ? revealBox(fl, t) : null;
    r3setup(Math.max(1, c.chars.length), box); R3.box = box; R3.a = R3.a1; R3.done = true; R3.stamp = null; R3.plane = 2.6;
    if (opts.ec) aimAt(opts.ec * DEG);
    if (opts.fit) fitWriting(fl, t, opts.fit);
    const sc = Object.assign(crowdScript(), opts.script || {});
    R3.mood = sc.mood; R3.tier = sc.tier; R3.bubbles = []; R3.fx = []; R3.fxClock = 0; R3.stream = { r: rng32(seed ^ 0x51ed) };
    drawReveal(fl, t, 0); // first pass lays the crowd out (head positions)
    const lines = []; if (sc.chants && sc.chants.length) lines.push(sc.chants[0]);
    for (const l of sc.lines) { if (lines.length >= (opts.bubbles || 3)) break; if (!lines.includes(l)) lines.push(l); }
    lines.forEach(l => spawnBubbles(l, 1, t - 1.2));
    cardFx(sc, seed);
    drawReveal(fl, t, 0);
  });
}
// move the writing to another elevation without changing how big it looks
function aimAt(ec) { const d0 = Math.hypot(R3.Hs, R3.D); R3.D = R3.Hs / Math.tan(ec); R3.S *= Math.hypot(R3.Hs, R3.D) / d0; }
// keep the writing inside a box of the picture (fractions of W/H): shrink it if it is too big, lower it if it is too high
function fitWriting(fl, t, box) {
  const X0 = box[0] * W, Y0 = box[1] * H, X1 = box[2] * W, Y1 = box[3] * H;
  for (let it = 0; it < 4; it++) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of fl.puffs) {
      if (fl.puffA(p, t) < 0.05) continue; const [x, y] = fl.puffPos(p, t), m = r3map(x, y, fl.puffR(p, t)); if (!m) continue;
      const rr_ = m[2] * 0.6; x0 = Math.min(x0, m[0] - rr_); x1 = Math.max(x1, m[0] + rr_); y0 = Math.min(y0, m[1] - rr_); y1 = Math.max(y1, m[1] + rr_);
    }
    if (x1 <= x0) return;
    const k = Math.min((X1 - X0) / (x1 - x0), (Y1 - Y0) / (y1 - y0));
    if (k < 0.99) { R3.S *= Math.max(0.5, k); continue; }
    if (y0 >= Y0 - 1) return;
    const ec = Math.atan2(R3.Hs, R3.D), dy = Y0 - y0, c = Math.cos(ec - R3.a); aimAt(ec - dy * c * c / R3.f);
  }
}
// a frozen moment of the crowd's reaction: confetti, hearts, question marks
function cardFx(sc, seed) {
  const r = rng32(seed ^ 0xc0f), heads = (R3.crowd || []).filter(p => p.type !== 'dog' && p.hx != null);
  const conf = (n, love) => { // scattered over the sky, but not over the title in the top-left corner
    const cols = love ? CONF_COLS.love : CONF_COLS.party;
    for (let i = 0; i < n; i++) { let x, y; do { x = r() * W; y = H * (0.03 + r() * 0.6); } while (x < W * 0.62 && y < H * 0.17); R3.fx.push({ k: 'conf', x, y, vx: 0, vy: 0, t: 1 + r(), life: 6.5, rot: r() * TAU, vr: 0, c: cols[i % cols.length], s: 5 + r() * 5, ph: r() * TAU }); }
  };
  const near = (k, n) => { for (let i = 0; i < n && heads.length; i++) { const p = heads[Math.floor(r() * heads.length)]; R3.fx.push({ k, x: p.hx + (r() - 0.5) * 30, y: p.hy - 18 - r() * 30, vx: 0, vy: 0, t: 0.5, life: 1.8, s: (k === 'heart' ? 13 : 22) * clamp(H / 700, 0.9, 1.4), ph: r() * TAU }); } };
  if (sc.tier === 0) { conf(70); for (let i = 0; i < 7; i++) R3.fx.push({ k: 'spark', x: W * (0.1 + r() * 0.8), y: H * (0.05 + r() * 0.4), t: 0.45, life: 0.9, s: 6 + r() * 9 }); }
  else if (sc.tier === 1) conf(40);
  else if (sc.mood === 'love') { conf(26, true); near('heart', 5); }
  if (sc.mood === 'cheer' || sc.mood === 'clap') near('ex', 2);
  else if (sc.mood === 'curious') near('q', 2);
  else if (sc.mood === 'confused') near('q', 4);
  else if (sc.mood === 'laugh') { near('ha', 4); near('q', 1); }
}

// ── what this flight says when it is shared ──
function shareModel() {
  const c = G.ctx, k = c.kind, r = G.results[0] || {}, ch = c.chars[0] || '', date = todayStr().replace(/-/g, '.');
  const free = isFreeCtx(c), text = k === 'replay' ? (c.msg.text || '') : free ? '' : c.chars.join(''), base = siteUrl();
  const m = { kind: k, ch, text, free, date, graded: k === 'lesson' || k === 'daily', title: '天書：在天空寫字', qr: base };
  if (m.graded) {
    const tier = tierOf(r.score), mode = c.mode === 'mirror' ? '反寫' : c.mode === 'memory' ? '臨帖' : '描紅', daily = k === 'daily' && !c.chal;
    Object.assign(m, { tier, grade: r.grade, score: r.score, seal: r.grade });
    m.kicker = k === 'lesson' ? `書法學堂・${LESSONS[c.ci].t.split('・')[0]}・${mode}` : `${c.chal ? '朋友的挑戰' : '今日一字'}・${date}`;
    m.big = [['我在天空寫了', 0], [`「${ch}」`, 1]];
    m.line2 = [['書法老師給我 ', 0], [r.grade, 2], [`　${r.score} 分`, 0]];
    m.cta = tier === 0 ? '最高等第！誰能跟我一樣？' : tier >= 6 ? '換你寫寫看，應該不會比我慘吧？' : '你寫得比我好嗎？';
    m.qrLabel = '掃描，換你寫';
    m.url = `${base}?c=${encodeURIComponent(ch)}&s=${r.score}${daily ? '&d=1' : ''}`;
    m.text = daily ? `天書・今日一字「${ch}」\n${r.grade}（${r.score} 分）${'🟥'.repeat(8 - tier)}${'⬜'.repeat(tier)}\n開飛機在天空寫字，你寫得出來嗎？`
      : c.chal ? `我接受挑戰，開飛機在天空寫「${ch}」，拿到 ${r.grade}（${r.score} 分）✈️\n換你寫寫看？`
      : tier === 7 ? `我開飛機在天空寫「${ch}」，老師說這是「天書」（${r.score} 分）😂\n換你寫寫看？`
      : tier === 0 ? `我開飛機在天空寫出「${ch}」，拿到最高等第「神品」（${r.score} 分）✨\n你也來挑戰？`
      : `我開飛機在天空寫了「${ch}」，書法老師給我 ${r.grade}（${r.score} 分，8 級裡的第 ${tier + 1} 級）✈️\n你寫得出來嗎？`;
    m.names = { sky: `天書_${ch}_${r.grade}`, sheet: `天書_${ch}_成績單` };
  } else {
    const code = k === 'replay' ? encodeMsg(c.msg) : currentCode();
    m.code = code; m.url = `${base}#${code}`; m.qrLabel = '掃描，你也來寫';
    if (k === 'replay') {
      Object.assign(m, { kicker: `天空來信・${date}`, seal: free ? '塗鴉' : '給我', cta: '掃 QR 碼，也寫一句給朋友' });
      m.big = free ? [['有人在天空畫畫給我', 0]] : [[`「${text}」`, 1]];
      m.line2 = [[free ? '猜猜看是什麼？' : '有人開飛機，在天空寫給我', 0]];
      m.text = free ? '有人開飛機在天空畫了東西給我 ✈️ 你也抬頭看看：' : `有人開飛機在天空寫「${text}」給我 ✈️ 你也抬頭看看：`;
    } else if (free) {
      Object.assign(m, { kicker: `自由飛行・${date}`, seal: '塗鴉', big: [['我在天空畫了一幅畫', 0]], line2: [['猜猜看是什麼？', 0]], cta: '點連結，看我一筆一筆飛出來' });
      m.text = '我開飛機在天空畫了東西給你 ✈️ 打開抬頭看：';
    } else {
      Object.assign(m, { kicker: `寫給你・${date}`, seal: '給你', big: [[`「${text}」`, 1]], line2: [['我開飛機，在天空寫給你', 0]], cta: '每一筆都是我親手飛的' });
      m.text = '我開飛機在天空寫了一句話給你 ✈️ 打開抬頭看：';
    }
    m.names = { sky: `天書_${free ? '塗鴉' : text}` };
  }
  return m;
}
function cardText(m) { return uniq('開飛機，在天空寫字・書法老師幫你打分數' + m.kicker + m.big.map(x => x[0]).join('') + m.line2.map(x => x[0]).join('') + m.cta + m.qrLabel + (m.seal || '') + siteHost() + GRADES.map(g => g[1]).join('') + '0123456789分天書'); }
// a line of text in mixed colours/weights, shrunk until it fits
function drawRuns(g, x, y, runs, size, weight, maxW, cols) {
  let fs = size;
  const font = st => `${st ? 700 : weight} ${fs}px ${FONT}`, width = () => runs.reduce((w, [t, st]) => { g.font = font(st); return w + g.measureText(t).width; }, 0);
  while (width() > maxW && fs > 18) fs -= 2;
  let cx = x; for (const [t, st] of runs) { g.font = font(st); g.fillStyle = cols[st]; g.fillText(t, cx, y); cx += g.measureText(t).width; }
}

// ── the 9:16 story picture: the street scene full-bleed, a torn paper slip with the result and a QR code ──
async function renderSkyCard(m) {
  await loadFont(cardText(m), [400, 700]);
  const Wc = 1080, Hc = 1920, out = cvs(Wc, Hc), g = out.getContext('2d'), d = 2.4, SH_ = 1408;
  const scene = cvs(Wc, SH_); drawCardScene(scene, Wc / d, SH_ / d, d, { ec: 25, fit: [0.05, 0.17, 0.95, 0.6] });
  g.fillStyle = '#0b1230'; g.fillRect(0, 0, Wc, Hc); g.drawImage(scene, 0, 0);
  // the brand over the sky, below where story apps put their own header
  g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 14; g.shadowOffsetY = 2;
  sealStamp(g, 110, 168, 98, '天書', 7);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#ffffff'; g.font = `700 44px ${FONT}`; g.fillText('開飛機，在天空寫字', 182, 160);
  g.fillStyle = 'rgba(255,255,255,.88)'; g.font = `400 27px ${FONT}`; g.fillText(m.kicker, 184, 202); g.restore();
  // torn paper slip
  const paper = cvs(Wc, Hc); paperFill(paper.getContext('2d'), Wc, Hc, hashStr(m.text + m.ch) ^ 0x7a11);
  const r = rng32(hashStr(m.kicker)), edge = 1386, torn = () => { g.beginPath(); g.moveTo(0, Hc); g.lineTo(0, edge); for (let x = 0; x <= Wc + 12; x += 12) g.lineTo(x, edge + (r() - 0.5) * 9 + Math.sin(x * 0.018) * 4); g.lineTo(Wc, Hc); g.closePath(); };
  g.save(); torn(); g.shadowColor = 'rgba(0,0,0,.32)'; g.shadowBlur = 26; g.shadowOffsetY = -6; g.fillStyle = '#f7efdc'; g.fill(); g.restore();
  g.save(); torn(); g.clip(); g.drawImage(paper, 0, 0); g.restore();
  if (m.seal) sealStamp(g, 926, 1392, 176, m.seal, 13);
  // the result, in words
  const INK = '#221d19', cols = { 0: INK, 1: '#c62c20', 2: m.graded ? tierColor(m.tier) : '#c62c20' };
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  if (m.graded) {
    drawRuns(g, 64, 1514, m.big, 60, 700, 700, cols);
    drawRuns(g, 66, 1580, m.line2, 38, 400, 700, { 0: '#4b4138', 2: cols[2] });
    const lw = 70, gap = 6, ly = 1610; // the eight grades, this one lit
    GRADES.forEach(([, name], i) => {
      const x = 64 + i * (lw + gap), on = i === m.tier; rr(g, x, ly, lw, 42, 8);
      if (on) { g.fillStyle = tierColor(i); g.fill(); } else { g.strokeStyle = 'rgba(34,29,25,.22)'; g.lineWidth = 2; g.stroke(); }
      g.fillStyle = on ? '#fff8ec' : 'rgba(34,29,25,.45)'; g.font = `700 22px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, x + lw / 2, ly + 22);
    });
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#5b5148'; g.font = `400 32px ${FONT}`; g.fillText(m.cta, 66, 1718);
  } else {
    drawRuns(g, 60, 1522, m.big, m.big[0][1] ? 70 : 58, 700, 700, cols);
    drawRuns(g, 66, 1592, m.line2, 38, 400, 700, { 0: '#4b4138' });
    g.fillStyle = '#7a6d60'; g.font = `400 30px ${FONT}`; g.fillText(m.cta, 66, 1652);
  }
  // QR code to the game
  const qx = 822, qy = 1500, qs = 196;
  g.save(); g.shadowColor = 'rgba(60,40,20,.18)'; g.shadowBlur = 16; g.shadowOffsetY = 4; rr(g, qx - 6, qy - 6, qs + 12, qs + 12, 18); g.fillStyle = '#fff'; g.fill(); g.restore();
  QR.draw(g, m.qr, qx, qy, qs, '#221d19', '#ffffff');
  g.textAlign = 'center'; g.fillStyle = INK; g.font = `700 26px ${FONT}`; g.fillText(m.qrLabel, qx + qs / 2, qy + qs + 46);
  g.fillStyle = '#8a7c6d'; g.font = `400 22px ${FONT}`; g.fillText(siteHost(), qx + qs / 2, qy + qs + 80);
  g.fillStyle = 'rgba(138,124,109,.85)'; g.font = `400 24px ${FONT}`; g.fillText('天書・開飛機，在天空寫字・書法老師幫你打分數', Wc / 2, 1872);
  g.textAlign = 'left';
  return out;
}

// ── the share sheet ──
const SH = { run: -1, items: {}, pending: {}, keys: ['sky'], k: 'sky', m: null };
function blobToDataURL(blob) { return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(blob); }); }
function canvasBlob(canvas, type, q) { return new Promise(res => { try { canvas.toBlob(b => res(b), type, q); } catch (e) { res(null); } }); }
const safeName = s => (s.replace(/[^\p{L}\p{N}_]+/gu, '').slice(0, 40) || '天書');
function ensureItem(k) {
  if (SH.items[k]) return Promise.resolve(SH.items[k]);
  if (SH.pending[k]) return SH.pending[k];
  const run = SH.run, m = SH.m;
  const job = (async () => {
    await new Promise(r => setTimeout(r, 40)); // let the sheet appear first
    let canvas, type;
    if (k === 'sky') { canvas = await renderSkyCard(m); type = 'image/jpeg'; }
    else { await loadFont(sheetText(G.sheetInfo), [400, 700]); canvas = $('#sheet'); drawSheet(canvas, G.sheetInfo); type = 'image/jpeg'; }
    let blob = await canvasBlob(canvas, type, 0.92), url;
    if (blob) url = await blobToDataURL(blob); else { url = canvas.toDataURL(type, 0.92); blob = await (await fetch(url)).blob(); }
    const item = { blob, url, name: safeName(m.names[k]) + (type === 'image/png' ? '.png' : '.jpg'), w: canvas.width, h: canvas.height };
    if (SH.run === run) SH.items[k] = item;
    return item;
  })();
  SH.pending[k] = job;
  job.catch(e => { console.error(e); if (SH.pending[k] === job) SH.pending[k] = null; });
  return job;
}
function openShare(pref) {
  const c = G.ctx, m = shareModel(), touch = IN.kind === 'touch', top = topLevel();
  if (SH.run !== G.run) { SH.run = G.run; SH.items = {}; SH.pending = {}; }
  SH.m = m; SH.keys = m.graded ? ['sky', 'sheet'] : ['sky'];
  SH.k = SH.keys.includes(pref) ? pref : SH.keys[0];
  $('#sTitle').textContent = c.kind === 'letter' ? '送出這句話' : c.kind === 'free' ? '送出你的天空' : c.kind === 'replay' ? '分享這封天空來信' : '分享成績';
  show('#sPick', SH.keys.length > 1);
  const native = touch && top && !!navigator.share; // otherwise the red button copies the link, so the copy chip would repeat it
  $('#sShare').querySelector('span').textContent = native ? (c.kind === 'letter' ? '傳連結給他' : '傳給朋友') : '複製連結';
  show('#sCopy', native); $('#sQuick').classList.toggle('four', !native);
  const e = encodeURIComponent, both = m.text + '\n' + m.url;
  $('#qLine').href = touch ? `https://line.me/R/share?text=${e(both)}` : `https://social-plugins.line.me/lineit/share?url=${e(m.url)}&text=${e(m.text)}`;
  $('#qTh').href = `https://www.threads.com/intent/post?text=${e(m.text)}&url=${e(m.url)}`;
  $('#qFb').href = `https://www.facebook.com/sharer/sharer.php?u=${e(m.url)}`;
  $('#qX').href = `https://x.com/intent/tweet?text=${e(m.text)}&url=${e(m.url)}`;
  show('#sQuick', top);
  const keep = touch ? '也可以<b>長按圖片</b>儲存。' : '';
  let note = c.kind === 'letter' ? '<b>先傳連結</b>，對方打開會看到你一筆一筆飛出來。圖片會直接看到內容，想給驚喜就晚點再發。'
    : c.kind === 'free' ? '傳連結給朋友，他會看到你整段飛行。圖片可以發限動。'
    : c.kind === 'replay' ? '存圖片發限動，或把這封天空來信轉傳出去。'
    : `限動圖附 QR 碼，連結會讓朋友挑戰同一個字。${keep}`;
  if (!top) note += `<br>這裡是預覽版；到正式網址 <b>${esc(SITE.replace(/^https:\/\//, '').replace(/\/$/, ''))}</b> 可以直接分享到 LINE、Threads。`;
  $('#sNote').innerHTML = note;
  if (c.kind === 'letter' || c.kind === 'free') { G.lastHash = m.code; if (top) try { history.replaceState(null, '', '#' + m.code); } catch (er) { } }
  show('#shareTxt', false);
  show('#shareBox');
  pickShare(SH.k);
  SH.keys.forEach(k => ensureItem(k).then(() => { if (SH.k === k) pickShare(k); }));
}
function pickShare(k) {
  SH.k = k; $$('#sPick button').forEach(b => b.classList.toggle('on', b.dataset.k === k));
  const it = SH.items[k], img = $('#shareImg');
  show('#sSpin', !it); img.classList.toggle('wait', !it);
  if (it) { if (img.dataset.src !== it.url) { img.src = it.url; img.dataset.src = it.url; } img.alt = k === 'sky' ? '限動圖' : '成績單'; img.style.aspectRatio = `${it.w}/${it.h}`; }
  else img.style.aspectRatio = k === 'sky' ? '9/16' : '4/5';
}
// save the picture: the iPhone share sheet has "儲存影像"; elsewhere a normal download
function saveImage() {
  const it = SH.items[SH.k];
  if (!it) { toast('圖片還在畫，等一下下'); return; }
  const file = new File([it.blob], it.name, { type: it.blob.type });
  if (IS_IOS && navigator.canShare && navigator.share && topLevel()) {
    try { if (navigator.canShare({ files: [file] })) { navigator.share({ files: [file] }).catch(e => { if (!e || e.name !== 'AbortError') downloadItem(it); }); return; } } catch (e) { }
  }
  downloadItem(it);
}
// inside the claude.ai viewer a page cannot download by itself; the viewer's downloads capability saves for it
let DL = null;
try { if (!topLevel() && window.claude && window.claude.use) window.claude.use('downloads').then(d => { DL = d; }, () => { }); } catch (e) { }
function downloadItem(it) {
  if (!topLevel()) {
    const hint = () => toast(IN.kind === 'touch' ? '長按圖片就能存到相簿' : '在圖片上按右鍵「另存圖片」');
    if (!DL) { hint(); return; }
    DL.save({ filename: it.name, data: it.blob }).then(() => toast('圖片存好了！'), e => { if (!e || e.code !== 'declined') hint(); });
    return;
  }
  const a = document.createElement('a'), u = URL.createObjectURL(it.blob);
  a.href = u; a.download = it.name; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 8000);
  toast(IN.kind === 'touch' ? '圖片下載好了！沒看到的話，長按圖片儲存' : '圖片下載好了！');
}
function shareLink() {
  const m = SH.m; if (!m) return;
  if (IN.kind === 'touch' && topLevel() && navigator.share) {
    navigator.share({ title: m.title, text: m.text, url: m.url }).catch(e => { if (!e || e.name !== 'AbortError') copyText(m.text + '\n' + m.url, '連結複製好了，貼給朋友吧！'); });
    return;
  }
  copyText(m.text + '\n' + m.url, '連結複製好了，貼給朋友吧！');
}
function copyText(t, ok) {
  const fallback = () => { const ta = $('#shareTxt'); ta.value = t; show('#shareTxt'); ta.focus(); ta.select(); toast('請長按文字框複製'); };
  try { navigator.clipboard.writeText(t).then(() => toast(ok), fallback); } catch (e) { fallback(); }
}

// ── promo art for the public site: link preview and app icons (built once, then saved as files) ──
async function renderPromo(kind, size) {
  if (kind === 'og') { // the link preview: the street cheering at 天書 written across the sky
    await loadFont('天書神蹟是「」！快拍' + siteHost(), [400, 700]);
    const Wc = 1200, Hc = 630, d = 1.5, out = cvs(Wc, Hc), g = out.getContext('2d');
    drawCardScene(out, Wc / d, Hc / d, d, { inset: -78, script: { mood: 'cheer', tier: 0, chants: [], lines: ['神蹟！', '是「天書」！', '快拍快拍！'] } });
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 12; sealStamp(g, 86, 86, 100, '天書', 7);
    g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.fillStyle = 'rgba(255,255,255,.92)'; g.font = `700 26px ${FONT}`; g.fillText(siteHost(), Wc - 28, Hc - 24); g.restore();
    return out;
  }
  // app icon: the character 天 skywritten on a summer sky, the little plane flying off
  const S = size || 512, pad = kind === 'maskable' ? 0.2 : kind === 'small' ? 0.06 : 0.14, c = cvs(S, S), g = c.getContext('2d'), th = THEMES.day;
  themeAssets(th);
  const gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, th.zen); gr.addColorStop(0.62, th.mid); gr.addColorStop(1, th.hor); g.fillStyle = gr; g.fillRect(0, 0, S, S);
  const gl = getGlyph('天'), box = S * (1 - 2 * pad), r = rng32(9), rad = kind === 'small' ? 0.08 : 0.06, layer = cvs(S, S), lg = layer.getContext('2d');
  const X = x => S * pad + x * box, Y = y => S * pad + y * box + S * 0.02;
  let last = null;
  if (gl) for (const st of gl.strokes) {
    for (let i = 0; i < st.length - 1; i++) {
      const a = st[i], b = st[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.006));
      for (let k = 0; k < n; k++) { const u = k / n, R = box * rad * (0.8 + r() * 0.45); lg.globalAlpha = 0.72; lg.drawImage(th.puff, X(a.x + (b.x - a.x) * u) - R + (r() - 0.5) * box * 0.012, Y(a.y + (b.y - a.y) * u) - R + (r() - 0.5) * box * 0.012, R * 2, R * 2); }
    }
    if (st.length > 1) last = [st[st.length - 2], st[st.length - 1]];
  }
  g.filter = `blur(${Math.max(0.6, S * 0.004)}px)`; g.drawImage(layer, 0, 0); g.filter = 'none';
  g.globalAlpha = 0.55; g.drawImage(layer, 0, 0); g.globalAlpha = 1;
  if (last && S >= 150 && kind !== 'small') { // the plane, just past the end of the last stroke
    const [a, b] = last, h = Math.atan2(b.y - a.y, b.x - a.x), ps = S * (kind === 'maskable' ? 0.1 : 0.13);
    g.save(); g.translate(X(b.x) + Math.cos(h) * ps * 0.75, Y(b.y) + Math.sin(h) * ps * 0.75); g.rotate(h); g.scale(ps / 160, ps / 160);
    g.shadowColor = 'rgba(10,30,60,.35)'; g.shadowBlur = 10; g.drawImage(PLANE, -80, -80); g.restore();
  }
  return c;
}
