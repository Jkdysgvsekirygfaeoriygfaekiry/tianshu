// ───────── game flow ─────────
const LESSONS = [
  { t: '第一課・起飛', d: '按住噴煙、放開收煙，先把橫豎飛直。', w: 0, items: ['一', '二', '十', '三'] },
  { t: '第二課・撇捺', d: '斜斜的筆畫，練習邊飛邊轉。', w: 0, items: ['人', '八', '大', '天'] },
  { t: '第三課・轉折', d: '方方的轉角，記得繞個小圈再下筆。', w: 0.0025, items: ['口', '日', '田', '中'] },
  { t: '第四課・山水', d: '天地萬物，風開始有點大了。', w: 0.004, items: ['山', '木', '水', '火'] },
  { t: '第五課・心意', d: '最常拿來送人的字。', w: 0.004, items: ['心', '好', '福', '愛'] },
  { t: '畢業考・永字八法', d: '書法入門必考，八種筆法一次到位。', w: 0.003, items: ['永'] },
  { t: '地獄・天書級', d: '寫得出來的人，請收下老師的膝蓋。', w: 0.005, items: ['飛', '龍', '鬱'] }
];
const DAILY = [...'人大天山水火木日月心口田中王米石雨雲風花草竹鳥魚馬牛羊虎龍光春夏秋冬年星夢愛福喜樂笑好美真家友安平和永生力勇信靜空飛走書字畫茶飯麵糖錢壽晴雪海河林川島門燈車船夜早東西南北上下'];
const MODES = { guide: '照著紅色的描紅字飛，最好上手。', memory: '紅字只出現三秒，之後憑記憶寫。', mirror: '飛行員視角：畫面左右顛倒，寫出來從地面看才是正的。' };
const PAN = 1.2, MSG_WIND = 0.0022;
const G = { fid: 0, state: 'boot', ctx: null, fl: null, glyphs: [], ci: 0, phase: 'idle', panEnd: 0, charT0: 0, mode: store.get('mode', 'guide'), results: [], rec: null, speed: 1, ai: null, sheetInfo: null, lastHash: '', run: 0, doneT: null };
const IN = { kind: (window.matchMedia && matchMedia('(pointer:coarse)').matches) ? 'touch' : 'mouse', joyId: null, jx: 0, jy: 0, cx: 0, cy: 0, jang: 0, jmag: 0, smokeIds: new Set(), mouseDown: false, mx: 0, my: 0, mouseIn: false, keys: new Set(), keySmoke: false, keyAng: null, touched: false };
const smokeOn = () => IN.smokeIds.size > 0 || IN.mouseDown || IN.keySmoke;
function dayIndex() { const d = new Date(); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 0, 1)) / 864e5); }
function dailyChar() { const order = DAILY.slice(), r = rng32(31337); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } return order[((dayIndex() % order.length) + order.length) % order.length]; }
function later(fn, ms) { const id = G.fid; setTimeout(() => { if (G.fid === id) fn(); }, ms); }
function toast(msg, ms = 2200) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), ms); }
const PANELS = ['#menu', '#hud', '#ctl', '#tip', '#lessons', '#brief', '#result', '#revealUi', '#compose', '#shareBox', '#gift', '#help', '#oob'];
function hideAll() { PANELS.forEach(s => $(s).classList.add('hide')); }
const show = (s, on = true) => $(s).classList.toggle('hide', !on);
// ── layout ──
function layoutFor(kind, i) {
  const portrait = H > W * 1.1;
  if (kind === 'title') { const k = portrait ? Math.min(W * 0.86 / 2.14, H * 0.26) : Math.min(W * 0.5 / 2.14, H * 0.34); return { k, cx: (GAP + 1) / 2, cy: 0.5, sx0: W / 2, sy0: portrait ? Math.max(k * 0.62 + 70, H * 0.23) : H * 0.3, wide: 2.14 }; }
  const k = portrait ? Math.min(W * 0.84, H * 0.47) : Math.min(W * 0.46, H * 0.62);
  return { k, cx: i * GAP + 0.5, cy: 0.5, sx0: W / 2, sy0: portrait ? Math.max(k / 2 + 78, H * 0.4) : H * 0.47, wide: 1 };
}
function setView(L, jump) { VIEW.tk = L.k; VIEW.tcx = L.cx; VIEW.tcy = L.cy; VIEW.tsx0 = L.sx0; VIEW.tsy0 = L.sy0; VIEW.wide = L.wide; if (jump) { VIEW.k = L.k; VIEW.cx = L.cx; VIEW.cy = L.cy; VIEW.sx0 = L.sx0; VIEW.sy0 = L.sy0; } frameRect = null; }
function viewRect() { const w = VIEW.tk * (VIEW.wide || 1), h = VIEW.tk; return { x: VIEW.tsx0 - w / 2, y: VIEW.tsy0 - h / 2, w, h }; }
function startPos(i, mirror) { return mirror ? { x: i * GAP + 1.06, y: 0.1, H: 128 } : { x: i * GAP - 0.06, y: 0.1, H: 0 }; }
function boundsFor(i) {
  const L = layoutFor('fly', i), hw = W / 2 / L.k, top = L.sy0 / L.k, bot = (H - L.sy0) / L.k, m = 0.05;
  return [L.cx - hw - m, L.cy - top - m, L.cx + hw + m, L.cy + bot - 0.1, L.cx, L.cy];
}
// ── player control ──
function playerCtrl(f) {
  let desired = null;
  if (IN.kind === 'mouse' && IN.mouseIn) { const [px, py] = s2p(IN.mx, IN.my); if (Math.hypot(px - f.x, py - f.y) > 0.04) desired = Math.atan2(py - f.y, px - f.x); }
  else if (IN.joyId !== null && IN.jmag > 0.22) desired = VIEW.mirror ? Math.PI - IN.jang : IN.jang;
  if (IN.keyAng !== null) desired = VIEW.mirror ? Math.PI - IN.keyAng : IN.keyAng;
  const b = f.bounds; f.oob = false;
  if (b && (f.x < b[0] || f.x > b[2] || f.y < b[1] || f.y > b[3])) { desired = Math.atan2(b[5] - f.y, b[4] - f.x); f.oob = true; }
  let q = 0;
  if (desired !== null) { const maxq = Math.floor(f.o.turn * STEP / U); q = clamp(Math.round(wrapA(desired - f.H * U) / U), -maxq, maxq); }
  return { q, s: smokeOn() };
}
function stopNow(fl) { if (!fl.active) return; if (fl.sub === 0) { fl.active = false; fl.smk = false; if (fl.onStop) fl.onStop(fl); } else fl.maxSteps = fl.steps; }
function resetInput() { IN.joyId = null; IN.jmag = 0; IN.smokeIds.clear(); IN.mouseDown = false; IN.keySmoke = false; IN.keyAng = null; IN.keys.clear(); }
// ── title ──
function goTitle() {
  G.fid++;
  hideAll(); G.state = 'title'; G.ctx = { kind: 'title' }; VIEW.mirror = false; resetInput();
  try { if (location.hash) history.replaceState(null, '', location.pathname + location.search); } catch (e) { }
  setTheme(autoTheme());
  const L = layoutFor('title'); setView(L, true);
  titleFlight();
  $('#dailyLbl').textContent = `今天是「${dailyChar()}」`;
  show('#menu'); show('#topR');
}
function titleFlight() {
  const fl = new Flight(PRESETS.title, makeWind(0.004, 7), 2026);
  const g0 = getGlyph('天'), g1 = getGlyph('書');
  const strokes = [...(g0 ? g0.strokes : []).map(s => s.map(p => ({ x: p.x, y: p.y }))), ...(g1 ? g1.strokes : []).map(s => s.map(p => ({ x: p.x + GAP, y: p.y })))];
  const path = buildAIPath(strokes, 0, 0, 1, { x: -0.6, y: 0.25 }, 0, { x: GAP + 1.9, y: 0.05 });
  const ai = aiCtrl(path, Math.round(PRESETS.title.speed * 0.14 / 0.008));
  fl.start(-0.6, 0.25, 0, 0, f => { const c = ai(f); if (ai.done && f.active) f.maxSteps = f.steps; return c; });
  fl.onStop = () => { fl.visible = false; G.titleEnd = fl.t; };
  G.fl = fl; G.glyphs = []; G.phase = 'fly'; G.titleEnd = Infinity;
}
// ── lessons ──
function bestOf(ch) { return (store.get('best', {}))[ch]; }
function openLessons() {
  G.fid++;
  hideAll(); G.state = 'lessons'; Sound.engine(false);
  const best = store.get('best', {}); let done = 0, total = 0;
  $('#chaps').innerHTML = LESSONS.map((c, ci) => `<div class="chap"><h3>${esc(c.t)}</h3><p>${esc(c.d)}</p><div class="tiles">${c.items.map((ch, ii) => { total++; const b = best[ch]; if (b != null) done++; return `<button class="tile${b != null ? ' done' : ''}" data-c="${ci}" data-i="${ii}" aria-label="${esc(ch)}"><span>${esc(ch)}</span>${b != null ? `<i style="background:${tierColor(tierOf(b))}">${esc(gradeOf(b))}</i>` : ''}</button>`; }).join('')}</div></div>`).join('');
  $('#lProg').textContent = done ? `已完成 ${done} / ${total} 個字` : '一課一課飛，畢業考是「永」';
  show('#lessons');
}
function openBrief(ctx) {
  G.pending = ctx; show('#brief'); G.state = 'brief';
  const ch = ctx.chars[0], tile = $('#bTile');
  tile.classList.toggle('free', !ch); tile.firstElementChild.textContent = ch || '自由';
  $('#bTitle').textContent = ctx.title; $('#bDesc').textContent = ctx.desc;
  const b = ch ? bestOf(ch) : null, mine = b != null ? `最佳成績：<b>${esc(gradeOf(b))}</b>（${b} 分）` : '還沒寫過這個字';
  $('#bBest').innerHTML = ctx.friend != null ? `朋友拿到 <b>${esc(gradeOf(ctx.friend))}</b>（${ctx.friend} 分），你寫得贏嗎？<br><small>${mine}</small>` : mine;
  setMode(G.mode);
}
function setMode(m) { G.mode = m; store.set('mode', m); $$('#bSeg button').forEach(b => b.classList.toggle('on', b.dataset.m === m)); $('#bModeDesc').textContent = MODES[m]; }
function lessonCtx(ci, ii) { const c = LESSONS[ci], ch = c.items[ii]; return { kind: 'lesson', chars: [ch], ci, ii, wind: c.w, title: `「${ch}」`, desc: c.t, sub: c.t.split('・')[0] }; }
function chalCtx(ch) { return { kind: 'daily', chal: true, chars: [ch], wind: 0.003, title: `挑戰「${ch}」`, desc: '朋友傳來的挑戰，寫寫看能拿幾分', sub: '朋友的挑戰' }; }
// a shared link (?c=永&s=92) opens the same character, with the friend's score to beat
function deepCtx(ch, score, daily) {
  let ctx = null;
  if (daily && ch === dailyChar()) ctx = dailyCtx();
  else LESSONS.forEach((c, ci) => { const ii = c.items.indexOf(ch); if (ii >= 0 && !ctx) ctx = lessonCtx(ci, ii); });
  ctx = ctx || chalCtx(ch);
  if (score != null && score >= 0 && score <= 100) ctx.friend = score;
  return ctx;
}
function dailyCtx() { const ch = dailyChar(); return { kind: 'daily', chars: [ch], wind: 0.003, title: `今日一字「${ch}」`, desc: `${todayStr()}，大家都在寫同一個字`, sub: '今日一字' }; }
// ── flying ──
function startFly(ctx, mode) {
  G.fid++;
  hideAll(); resetInput(); G.state = 'fly'; G.ctx = ctx; G.results = []; G.ci = 0; ctx.mode = mode || 'guide'; G.run++; G.doneT = null;
  if (ctx.theme) setTheme(ctx.theme);
  const seed = (ctx.seed != null ? ctx.seed : Math.floor(Math.random() * 4294967296)) >>> 0; ctx.seed = seed;
  const preset = (ctx.kind === 'letter' || ctx.kind === 'free') ? PRESETS.message : PRESETS.lesson;
  G.fl = new Flight(preset, makeWind(ctx.kind === 'letter' || ctx.kind === 'free' ? MSG_WIND : (ctx.wind || 0), seed), seed);
  G.glyphs = ctx.chars.map(c => c ? getGlyph(c) : null);
  G.rec = { chars: [] }; VIEW.mirror = ctx.mode === 'mirror';
  show('#hud'); show('#ctl'); show('#hDone'); show('#speed', false); $('#ctl').classList.toggle('mouse', IN.kind === 'mouse'); show('#topR', false);
  beginChar(0, true);
  if (!store.get('tip', false) || ctx.mode === 'mirror') showTip(ctx.mode === 'mirror');
  Sound.sfx('go');
}
function showTip(mirror) {
  const t = $('#tip');
  t.innerHTML = (IN.kind === 'mouse' ? '<b>滑鼠移動</b>＝轉向<br><b>按住左鍵</b>＝噴煙<br><small>也可以用方向鍵＋空白鍵</small>' : '<b>左半邊拖曳</b>＝轉向<br><b>右半邊按住</b>＝噴煙') + (mirror ? '<br><small>飛行員視角：畫面是反的！</small>' : '');
  show('#tip'); clearTimeout(showTip.h); showTip.h = setTimeout(() => show('#tip', false), 5200);
}
function beginChar(i, jump) {
  const fl = G.fl, ctx = G.ctx; G.ci = i; G.phase = 'fly'; G.charT0 = fl.t;
  G.memHide = ctx.mode === 'memory' ? fl.t + 3 : Infinity;
  const rec = { q: [], s: [] }; G.rec.chars[i] = rec;
  const sp = startPos(i, VIEW.mirror);
  if (ctx.kind === 'replay') { const c = ctx.msg.chars[i]; fl.rec = null; fl.start(sp.x, sp.y, sp.H, i, replayCtrl(c)); fl.maxSteps = c.q.length; if (!c.q.length) { fl.active = false; } }
  else { fl.rec = rec; fl.start(sp.x, sp.y, sp.H, i, playerCtrl); }
  fl.bounds = ctx.kind === 'replay' ? null : boundsFor(i);
  fl.onStop = () => onCharStop(i);
  setView(layoutFor('fly', i), jump);
  const ch = ctx.chars[i] || '';
  const secret = ctx.kind === 'replay';
  $('#hChar').textContent = secret || !ch ? '✈' : ch; $('#hSub').textContent = ctx.chars.length > 1 ? `第 ${i + 1}/${ctx.chars.length} 字` : (secret ? '看天上' : (ctx.sub || ''));
  show('#hInfo', !secret);
  const w = fl.w; $('#hWind').style.display = w.str > 0 ? '' : 'none'; $('#hWind svg').style.transform = `rotate(${Math.atan2(w.wy, w.wx)}rad)`;
  if (ctx.kind === 'replay' && !fl.active) onCharStop(i);
}
function finishPressed() {
  const fl = G.fl; if (G.state !== 'fly' || !fl || G.phase !== 'fly') return;
  const n = fl.puffs.filter(p => p.c === G.ci).length;
  if (n < 12) { toast('還沒噴煙寫字喔！按住右半邊螢幕噴煙'); return; }
  stopNow(fl);
}
function onCharStop(i) {
  const fl = G.fl, ctx = G.ctx; Sound.smoke(false); fl.visible = false;
  if (ctx.kind === 'demo') { later(endDemo, 900); return; }
  const secs = fl.t - G.charT0;
  if (ctx.kind !== 'replay') G.results[i] = ctx.chars[i] ? scoreChar(fl, i, G.glyphs[i], fl.t, ctx.mode) : { score: 0 };
  if (G.results[i]) G.results[i].secs = secs;
  if (G.results[i] && window.__TS && __TS.forceScore != null) { G.results[i].score = __TS.forceScore; G.results[i].grade = gradeOf(__TS.forceScore); }
  if (i < ctx.chars.length - 1) { G.phase = 'pan'; G.panEnd = fl.t + PAN; G.next = () => beginChar(i + 1, false); setView(layoutFor('fly', i + 1), false); return; }
  G.phase = 'done'; G.doneT = fl.t; VIEW.mirror = false; show('#ctl', false); show('#tip', false); show('#oob', false);
  if (ctx.kind === 'lesson' || ctx.kind === 'daily') later(showResult, 500);
  else later(startReveal, 600);
}
// ── report card ──
function showResult() {
  const ctx = G.ctx, ch = ctx.chars[0], r = G.results[0], g = G.glyphs[0];
  show('#hud', false); G.state = 'result'; Sound.engine(false);
  const words = teacherWords(ch, r, r.secs || 0);
  const chapter = ctx.kind === 'lesson' ? LESSONS[ctx.ci].t : ctx.sub;
  G.sheetInfo = { ch, glyph: g, pts: r.pts, dx: r.dx, dy: r.dy, good: r.good, score: r.score, grade: r.grade, cov: r.cov, prec: r.prec, comment: words, title: `${ctx.chal ? '朋友的挑戰' : ctx.kind === 'daily' ? '今日一字' : '書法學堂'}「${ch}」`, sub: `${chapter}・${ctx.mode === 'mirror' ? '反寫' : ctx.mode === 'memory' ? '臨帖' : '描紅'}`, time: `用時 ${fmtTime(r.secs || 0)}`, date: todayStr(), footer: todayStr().replace(/-/g, '.') };
  const info = G.sheetInfo; drawSheet($('#sheet'), info);
  loadFont(sheetText(info), [400, 700]).then(() => { if (G.sheetInfo === info) drawSheet($('#sheet'), info); }); // redraw once the bold face has arrived
  const best = store.get('best', {}); const prev = best[ch];
  if (ctx.kind === 'lesson' && (prev == null || r.score > prev)) { best[ch] = r.score; store.set('best', best); }
  if (ctx.kind === 'daily' && !ctx.chal) { const d = store.get('daily', {}); if (d[todayStr()] == null || r.score > d[todayStr()]) { d[todayStr()] = r.score; store.set('daily', d); } }
  const hasNext = ctx.kind === 'lesson' && !(ctx.ci === LESSONS.length - 1 && ctx.ii === LESSONS[ctx.ci].items.length - 1);
  show('#rNext', hasNext);
  show('#result'); $('#sheet').animate([{ transform: 'scale(.92) rotate(-1.5deg)', opacity: 0 }, { transform: 'scale(1) rotate(0)', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1.2)' });
  const tier = tierOf(r.score), nu = nextUp(r.score), snd = ['fanfare', 'chime', 'chime', 'pop', 'pop', 'pop', 'hmm', 'boo'][tier];
  $('#rHint').textContent = ctx.friend != null ? (r.score > ctx.friend ? `贏過朋友 ${r.score - ctx.friend} 分！🎉` : r.score === ctx.friend ? '跟朋友同分！再來一次分高下？' : `差朋友 ${ctx.friend - r.score} 分，再試一次？`)
    : !nu ? '最高等第「神品」，神乎其技！' : tier === 7 ? `再 ${nu.need} 分就能脫離「天書」` : `再 ${nu.need} 分就升上「${nu.g}」`;
  later(() => { Sound.sfx('stamp'); later(() => Sound.sfx(snd), 260); }, 300);
  if (prev != null && r.score > prev && ctx.kind === 'lesson') setTimeout(() => toast(`新紀錄！比上次多 ${r.score - prev} 分`), 900);
}
// ── ground reveal ──
function startReveal() {
  G.fid++;
  hideAll(); G.state = 'reveal'; Sound.engine(false);
  const ctx = G.ctx, n = ctx.chars.length;
  const box = isFreeCtx(ctx) ? revealBox(G.fl, G.fl.t) : null; // centre the camera on whatever was drawn
  loadFont(crowdText(), [700], 8000);
  r3setup(n, box); R3.box = box; R3.start = G.fl.t; R3.done = false;
  flash(); Sound.sfx('whoosh');
}
function flash() { const f = $('#flash'); f.style.transition = 'none'; f.style.opacity = '0.85'; requestAnimationFrame(() => { f.style.transition = 'opacity .5s'; f.style.opacity = '0'; }); }
// ── the crowd: who shouts what, and how they move ──
const CROWD = {
  tiers: [
    ['神蹟！', '這是書法家吧？', '起雞皮疙瘩了', '快拍快拍！', '太扯了吧！', '我要裱起來', '王羲之復活？', '天空在發光', '我哭了', '收藏！', '跪了', '這是真人寫的？'],
    ['哇！好美', '寫得好漂亮', '拍下來拍下來', '這是專業的吧', '太厲害了', '好想學', '筆畫好穩', '鼓掌！', '根本印刷體', '漂亮！'],
    ['寫得不錯耶', '很好看欸', '好有架勢', '讚喔', '有練過喔', '穩穩的', '好看好看', '看得很清楚'],
    ['還不錯喔', '有模有樣', '小小歪一下', '看得懂！', '再一次會更好', '加油加油', '可以啦'],
    ['有點歪歪的', '應該是字吧', '飛行員加油', '勉強看得懂', '歪歪的好可愛', '再努力一點'],
    ['這是什麼字？', '好像…是吧？', '風太大了嗎？', '歪得好有個性', '我看不太懂', '抽象派？'],
    ['呃…這是字？', '我需要眼鏡', '是草書嗎？', '是麵條嗎？', '歪到外太空了', '抽象到不行'],
    ['那是什麼字？', '是麵條嗎？', '外星人來了？', '阿嬤寫得比較好', '天書……', '我看到一隻蟲', '這是密碼嗎？', '煙在打結', '飛行員睡著了？', '是在畫雲嗎？', '誰來翻譯一下']
  ],
  chants: { 0: ['神品！神品！', '再來一個！'], 1: ['安可！'], 7: ['天書！天書！'] },
  chars: { '錢': ['我也想要錢！', '發財啦！'], '愛': ['是誰在告白？', '好甜～'], '福': ['福到了！', '要倒過來貼嗎？'], '永': ['永字八法！', '書法課的回憶'], '龍': ['龍飛鳳舞！', '好霸氣'], '鬱': ['這字我也不會寫', '鬱耶！太猛'], '飛': ['飛起來了！'], '火': ['失火了嗎？', '好燙'], '水': ['等等會下雨嗎', '水水的'], '山': ['是一座山！'], '口': ['方方正正', '一個口？'], '田': ['田字格耶'], '一': ['就一條線？', '最簡單也最難'], '二': ['二！'], '三': ['三條線'], '十': ['十字路口？'], '人': ['一撇一捺！'], '八': ['八字眉？'], '大': ['大！好大！'], '天': ['在天上寫天'], '心': ['好暖心'], '好': ['好！很好！'], '中': ['正中間！'], '日': ['太陽出來了'], '木': ['一棵樹'], '月': ['月亮在旁邊耶'], '星': ['星星！'], '花': ['花開了'], '雨': ['真的要下雨？'], '雲': ['用雲寫雲'], '風': ['風好大'], '夢': ['是在做夢嗎'], '笑': ['哈哈哈'], '喜': ['雙喜臨門？'], '書': ['天書！'], '春': ['春天來了'], '光': ['好亮！'], '家': ['想回家了'], '茶': ['來杯茶'], '麵': ['肚子餓了'], '糖': ['好甜'] },
  themes: { day: ['今天天氣真好', '好藍的天'], dusk: ['夕陽配這個好美', '晚霞好漂亮'], night: ['半夜在寫字？', '月光下好美'] },
  letter: ['好浪漫！', '是誰寫給誰的？', '快拍下來！', '我也想要一個', '有人要告白了嗎？', '好羨慕', '太會了吧', '我也想收到'],
  keys: [[/生日/, ['誰生日？', '生日快樂～', '要吃蛋糕！'], ['生日快樂！']], [/愛|喜歡/, ['是告白！', '好甜喔'], ['在一起！']], [/嫁/, ['嫁給他！', '答應他！'], ['答應他！']], [/加油/, ['加油！', '一起加油！'], ['加油！加油！']], [/謝/, ['不客氣～', '好有禮貌']], [/新年|過年|恭喜/, ['新年快樂！', '恭喜發財！'], ['新年快樂！']], [/早安/, ['早安～']], [/晚安/, ['晚安～', '好夢～']], [/想你|想妳/, ['好甜', '被想念真好']], [/對不起|抱歉/, ['原諒他吧！', '好有誠意']], [/畢業/, ['恭喜畢業！']], [/聖誕|耶誕|merry|xmas/i, ['聖誕快樂！', '是聖誕老公公？'], ['Merry Christmas！']]],
  free: ['那是什麼？', '好有藝術感', '是在畫畫嗎？', '飛行員好閒', '拍起來拍起來', '抽象派！', '看起來像一隻貓', '我覺得是愛心', '是地圖嗎？', '好想知道是什麼']
};
function crowdScript() {
  const c = G.ctx, kind = c.kind, ch = c.chars[0] || '', text = kind === 'replay' ? c.msg.text : c.chars.join('');
  const isLetter = kind === 'letter' || (kind === 'replay' && !!text), isFree = kind === 'free' || (kind === 'replay' && !text);
  let core = [], extra = [], chants = [], mood = 'curious', tier = null;
  if (isLetter) {
    mood = 'love'; core.push(`「${text}」耶！`);
    for (const [re, l, ch2] of CROWD.keys) if (re.test(text)) { core.push(...l); if (ch2) chants.push(...ch2); }
    extra = CROWD.letter.slice(); if (kind === 'replay') core.push('有人寫給你耶！', '你好幸福');
  } else if (isFree) core = CROWD.free.slice();
  else {
    tier = tierOf(G.results[0] ? G.results[0].score : 0);
    mood = ['cheer', 'cheer', 'clap', 'clap', 'curious', 'curious', 'confused', 'laugh'][tier];
    core = CROWD.tiers[tier].slice();
    extra.push(tier <= 3 ? `是「${ch}」！` : tier <= 5 ? `好像是「${ch}」？` : `是「${ch}」嗎？？`);
    if (tier <= 3) extra.push(`「${ch}」耶！`);
    if (tier <= 5 && CROWD.chars[ch]) extra.push(...CROWD.chars[ch]);
    if (tier <= 3 && c.mode === 'mirror') extra.push('反著寫還這麼正？', '飛行員好強！');
    if (tier <= 3 && c.mode === 'memory') extra.push('沒看字帖耶！', '背起來了？');
    if (kind === 'daily') extra.push(`今天的字是「${ch}」！`, '我等等也要寫');
    chants = (CROWD.chants[tier] || []).slice();
  }
  const r = rng32(hashStr(text + ch + (c.seed || 0)) ^ (Date.now() & 0xffff));
  const shuf = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  shuf(core); shuf(extra); const th = shuf(CROWD.themes[TH.key].slice()), lines = [];
  if (isLetter) { while (core.length || extra.length) { if (core.length) lines.push(core.shift()); if (extra.length) lines.push(extra.shift()); } }
  else while (core.length || extra.length) { if (core.length) lines.push(core.shift()); if (core.length) lines.push(core.shift()); if (extra.length) lines.push(extra.shift()); }
  lines.splice(Math.min(5, lines.length), 0, th[0]); lines.splice(Math.min(11, lines.length), 0, th[1]);
  return { lines, chants, mood, tier, r };
}
function startCrowd() {
  const sc = crowdScript(), t = G.fl.t;
  R3.mood = sc.mood; R3.tier = sc.tier; R3.fx = []; R3.fxClock = 0;
  R3.stream = { lines: sc.lines, chants: sc.chants, i: 0, n: 0, next: t + 0.35, chanted: false, r: sc.r };
  if (sc.tier === 0) { fxConfetti(130); later(() => fxConfetti(70), 2300); }
  else if (sc.tier === 1) fxConfetti(55);
  else if (sc.mood === 'love') fxConfetti(45, true);
  if (sc.tier != null) { R3.stamp = { t0: t + 0.15, text: gradeOf(G.results[0].score) }; later(() => Sound.sfx('stamp'), 160); }
  ({ cheer: ['applause', 'cheer'], clap: ['applause'], curious: ['ooh'], confused: ['hmm'], laugh: ['laugh'], love: ['applause', 'ooh'] }[sc.mood] || ['ooh']).forEach((x, i) => later(() => Sound.sfx(x), 260 + i * 300));
}
function spawnBubbles(text, speakers, now) {
  const crowd = R3.crowd || [], fs = W < 420 ? 14 : 16, maxY = H - 128 - SAB, minY = 150;
  ctx.font = `700 ${fs}px ${FONT}`;
  const bw = ctx.measureText(text).width + 22, bh = fs + 16, talking = new Set(R3.bubbles.map(b => b.i)), r = R3.stream.r;
  const cand = crowd.map((p, i) => ({ p, i, w: p.row + r() * 1.4 })).filter(o => o.p.type !== 'dog' && o.p.hx != null && !talking.has(o.i)).sort((a, b) => b.w - a.w);
  let count = 0;
  for (const o of cand) {
    const ax = o.p.hx, ay = Math.min(o.p.hy, maxY), bx = clamp(ax - bw / 2, 8, W - bw - 8);
    let by = ay - bh - 12, ok = false;
    for (let k = 0; k < 3; k++) { if (by >= minY && !R3.bubbles.some(q => bx < q.bx + q.bw + 6 && q.bx < bx + bw + 6 && by < q.by + q.bh + 6 && q.by < by + bh + 6)) { ok = true; break; } by -= bh + 8; }
    if (!ok) continue;
    R3.bubbles.push({ i: o.i, text, t0: now, life: 3.6 + Math.min(1.4, [...text].length * 0.12), bx, by, bw, bh, ax, ay });
    if (++count >= speakers) break;
  }
  return count;
}
function crowdTick() {
  const st = R3.stream; if (!st) return; const now = G.fl.t;
  R3.bubbles = R3.bubbles.filter(b => now - b.t0 < b.life);
  if (now < st.next) return;
  if (R3.bubbles.length >= (W < 520 ? 4 : 6)) { st.next = now + 0.3; return; }
  let text, speakers = 1;
  if (!st.chanted && st.chants.length && st.n >= 4) { text = st.chants[Math.floor(st.r() * st.chants.length)]; speakers = W < 520 ? 2 : 3; st.chanted = true; }
  else { text = st.lines[st.i % st.lines.length]; st.i++; }
  if (spawnBubbles(text, speakers, now)) { Sound.sfx('pop'); st.n++; }
  st.next = now + (st.n < 3 ? 0.55 : st.n < 12 ? 0.9 + st.r() * 0.6 : 2.2 + st.r() * 1.2);
}
function revealTick() {
  const T = G.fl.t - R3.start, dur = 2.8;
  const k = (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) ? 1 : clamp(T / dur, 0, 1);
  R3.a = lerp(R3.a0, R3.a1, easeInOut(k));
  if (k >= 1 && !R3.done) { R3.done = true; startCrowd(); later(showRevealUi, 1100); }
  if (R3.done) crowdTick();
}
function showRevealUi() {
  if (G.state !== 'reveal') return;
  const k = G.ctx.kind, row = $('#revRow');
  const B = (id, label, cls = '') => `<button class="btn ${cls}" id="${id}">${label}</button>`;
  if (k === 'letter' || k === 'free') row.innerHTML = B('vShare', k === 'letter' ? '送出' : '分享', 'red') + B('vAgain', '重寫', 'ghost') + B('vMenu', '選單', 'ghost');
  else if (k === 'replay') row.innerHTML = B('vReply', '回信', 'red') + B('vShare', '分享', '') + B('vReplay', '重播', 'ghost') + B('vLearn', '我也玩', 'ghost');
  else row.innerHTML = B('vShare', '分享', 'red') + B('vSheet', '看批改', 'ghost') + B('vMenu', '選單', 'ghost');
  show('#revealUi');
}
// ── letters ──
function openCompose(prefill) {
  G.fid++;
  hideAll(); G.state = 'compose'; show('#compose');
  const presets = ['生日快樂', '我愛你', '加油', '謝謝你', '新年快樂', '早安'];
  $('#presets').innerHTML = presets.map(p => `<button data-p="${esc(p)}">${esc(p)}</button>`).join('');
  $('#msg').value = prefill || ''; $('#cErr').textContent = '';
  G.composeTheme = G.composeTheme || autoTheme(); $$('#cSky button').forEach(b => b.classList.toggle('on', b.dataset.t === G.composeTheme));
}
async function composeGo() {
  const raw = $('#msg').value.replace(/\s+/g, ''), chs = [...raw];
  if (!chs.length) { $('#cErr').textContent = '先寫點什麼吧！'; return; }
  if (chs.length > 6) { $('#cErr').textContent = '最多 6 個字喔'; return; }
  $('#cGo').disabled = true; $('#cErr').textContent = '準備字帖中…';
  await loadFont(raw);
  const bad = chs.filter(c => !getGlyph(c));
  $('#cGo').disabled = false;
  if (bad.length) { $('#cErr').textContent = `這些字寫不出來：${bad.join(' ')}`; return; }
  setTheme(G.composeTheme);
  startFly({ kind: 'letter', chars: chs, title: raw, sub: '寫給你', theme: G.composeTheme }, 'guide');
}
function encodeMsg(m) {
  const w = new BitW(); w.byte(2);
  w.bits(Math.max(0, THEME_KEYS.indexOf(m.theme)), 2); w.bits(m.free ? 1 : 0, 1); w.bits(0, 5);
  w.bits(m.seed >>> 16, 16); w.bits(m.seed & 0xffff, 16);
  const tb = new TextEncoder().encode(m.text); w.byte(tb.length); for (const b of tb) w.byte(b);
  w.bits(m.chars.length, 4);
  for (const c of m.chars) {
    w.byte(c.score | 0); const n = Math.min(16383, c.q.length); w.bits(n, 14); let ps = 0, pq = 0;
    for (let i = 0; i < n; i++) { const q = c.q[i], s = c.s[i], tog = s !== ps, d = q - pq; if (d === 0 && !tog) w.bit(0); else { w.bit(1); w.bit(tog ? 1 : 0); w.gamma(zz(d) + 1); } ps = s; pq = q; }
  }
  const body = w.done(), all = new Uint8Array(body.length + 3);
  all[0] = body.length >> 8; all[1] = body.length & 255; all.set(body, 2); all[body.length + 2] = crc8(body);
  return 'ts' + b62enc(all);
}
function decodeMsg(code) {
  if (!code || !code.startsWith('ts')) return null;
  try {
    const raw = b62dec(code.slice(2)), len = (raw[0] << 8) | raw[1]; if (len + 3 > raw.length) return null;
    const body = raw.slice(2, 2 + len); if (crc8(body) !== raw[2 + len]) return null;
    const r = new BitR(body); if (r.byte() !== 2) return null;
    const theme = THEME_KEYS[r.bits(2)] || 'day', free = r.bits(1) === 1; r.bits(5);
    const seed = ((r.bits(16) << 16) | r.bits(16)) >>> 0, tl = r.byte(), tb = new Uint8Array(tl);
    for (let i = 0; i < tl; i++) tb[i] = r.byte();
    const text = new TextDecoder().decode(tb), nc = r.bits(4), chars = [];
    for (let k = 0; k < nc; k++) {
      const score = r.byte(), n = r.bits(14), q = new Array(n), s = new Array(n); let ps = 0, pq = 0;
      for (let i = 0; i < n; i++) { if (r.bit() === 0) { q[i] = pq; s[i] = ps; } else { const tog = r.bit(); q[i] = pq + unzz(r.gamma() - 1); s[i] = tog ? 1 - ps : ps; } ps = s[i]; pq = q[i]; if (q[i] < -26 || q[i] > 26) return null; }
      chars.push({ score, q, s });
    }
    if (!nc) return null;
    return { theme, free, seed, text, chars };
  } catch (e) { return null; }
}
function currentCode() {
  const ctx = G.ctx;
  return encodeMsg({ theme: TH.key, free: ctx.kind === 'free', seed: ctx.seed, text: ctx.kind === 'free' ? '' : ctx.chars.join(''), chars: ctx.chars.map((c, i) => ({ score: (G.results[i] && G.results[i].score) || 0, q: G.rec.chars[i].q, s: G.rec.chars[i].s })) });
}
function topLevel() { try { return window.top === window.self; } catch (e) { return false; } }
// ── replay (receiving a letter) ──
function openGift(msg) {
  G.fid++;
  hideAll(); G.state = 'gift'; G.giftMsg = msg; setTheme(msg.theme);
  setView(layoutFor('fly', 0), true); G.fl = new Flight(PRESETS.message, makeWind(MSG_WIND, msg.seed), msg.seed); G.fl.visible = false; G.glyphs = [];
  const n = msg.chars.length;
  $('#gFrom').textContent = msg.free ? '有人在天空畫了東西給你' : `有人在天空寫了 ${n} 個字給你`;
  $('#gHint').textContent = '一架小飛機正在你頭頂上，準備噴煙。';
  show('#gift');
}
function startReplay(msg) {
  G.fid++;
  hideAll(); resetInput(); Sound.resume(); setTheme(msg.theme); G.run++; G.doneT = null;
  const chars = msg.free ? [''] : [...msg.text];
  if (chars.length !== msg.chars.length) chars.length = msg.chars.length;
  G.ctx = { kind: 'replay', chars, msg, seed: msg.seed, mode: 'guide', sub: '' };
  G.state = 'fly'; G.results = msg.chars.map(c => ({ score: c.score }));
  G.fl = new Flight(PRESETS.message, makeWind(MSG_WIND, msg.seed), msg.seed); G.glyphs = chars.map(() => null); G.rec = { chars: [] }; VIEW.mirror = false;
  show('#hud'); show('#hDone', false); show('#speed'); setSpeed(1); show('#topR', false);
  beginChar(0, true); Sound.sfx('go');
}
function setSpeed(s) { G.speed = s; $$('#speed button').forEach(b => b.classList.toggle('on', +b.dataset.s === s)); }
// ── demo ──
function startDemo(ctx) {
  G.fid++;
  hideAll(); resetInput(); G.state = 'demo'; G.ctx = { ...ctx, kind: 'demo', mode: 'guide', back: ctx };
  const g = getGlyph(ctx.chars[0]); G.glyphs = [g]; VIEW.mirror = false;
  const fl = new Flight(PRESETS.demo, makeWind(0, 1), 99); G.fl = fl;
  const sp = startPos(0, false), path = buildAIPath(g ? g.strokes : [], 0, 0, 1, sp, 0, { x: 1.5, y: 0.1 });
  const ai = aiCtrl(path, Math.round(PRESETS.demo.speed * 0.14 / 0.008));
  fl.start(sp.x, sp.y, sp.H, 0, f => { const c = ai(f); if (ai.done) f.maxSteps = f.steps; return c; });
  fl.onStop = () => onCharStop(0); G.phase = 'fly'; G.ci = 0; G.charT0 = 0; G.memHide = Infinity;
  setView(layoutFor('fly', 0), true);
  show('#hud'); show('#hDone', false); show('#speed', false); $('#hChar').textContent = ctx.chars[0]; $('#hSub').textContent = '老師示範中'; $('#hWind').style.display = 'none';
  show('#topR', false);
}
function endDemo() { const c = G.ctx; hideAll(); G.state = 'brief'; openBrief(c.back); }
// ── per-frame logic ──
function update(dt) {
  const e = Math.min(1, dt * 3.2);
  VIEW.k += (VIEW.tk - VIEW.k) * e; VIEW.cx += (VIEW.tcx - VIEW.cx) * e; VIEW.cy += (VIEW.tcy - VIEW.cy) * e; VIEW.sx0 += (VIEW.tsx0 - VIEW.sx0) * e; VIEW.sy0 += (VIEW.tsy0 - VIEW.sy0) * e;
  const fl = G.fl; if (!fl) return;
  const flying = G.state === 'fly' || G.state === 'title' || G.state === 'demo';
  if (flying && G.phase === 'fly') fl.advance(dt * (G.ctx && G.ctx.kind === 'replay' ? G.speed : 1));
  else if (flying && G.phase === 'pan') { fl.t = Math.min(G.panEnd, fl.t + dt * (G.ctx.kind === 'replay' ? G.speed : 1)); if (fl.t >= G.panEnd) { fl.t = G.panEnd; G.next(); } }
  else fl.t += dt;
  if (G.state === 'reveal') revealTick();
  if (G.state === 'title' && fl.t - G.titleEnd > 70) titleFlight();
  const audible = (G.state === 'fly' || G.state === 'demo') && fl.active;
  Sound.engine(audible, fl.q / 13); Sound.smoke(audible && fl.smk);
  if (G.state === 'fly' && G.phase === 'fly') $('#hTime').textContent = fmtTime(fl.t - G.charT0);
  if (G.phase !== 'done') fl.prune(fl.t); // keep every puff once the writing is finished: share cards redraw it
}
function render(dt, clock) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (G.state === 'reveal') { drawReveal(G.fl, G.fl.t, dt); return; }
  if (!bgCache) bgCache = buildBg();
  ctx.drawImage(bgCache, 0, 0, W, H);
  drawStars(clock); drawClouds(dt, TH.key === 'night' ? 0.5 : 0.82);
  const fl = G.fl, cx = G.ctx || {};
  if (fl && (cx.kind === 'lesson' || cx.kind === 'daily' || cx.kind === 'letter' || cx.kind === 'demo')) {
    for (let i = 0; i < G.glyphs.length; i++) {
      const cur = i === G.ci && G.phase === 'fly';
      let a = cx.kind === 'letter' ? (cur ? 0.9 : i < G.ci ? 0.0 : 0.35) : 0.9;
      if (cx.mode === 'memory' && G.state === 'fly') a *= 1 - smoothstep(G.memHide, G.memHide + 0.6, fl.t);
      if (G.state === 'result') a = 0.5;
      const ga = cx.kind === 'letter' ? (cur ? 1 : i < G.ci ? 0 : 0.35) : 1;
      drawGuide(i, G.glyphs[i], a, ga);
    }
  } else if (fl && cx.kind === 'free' && G.state === 'fly') drawGuide(0, null, 0, 0.5);
  if (fl) { drawSmoke(fl, fl.t, flatMap); drawPlane(fl, clock, Math.max(24, VIEW.k * 0.1), null); }
  const rect = viewRect(), key = [Math.round(rect.x), Math.round(rect.y), Math.round(rect.w), TH.key, W, H].join();
  if (!frameCache || frameRect !== key) { frameCache = buildFrame(rect); frameRect = key; }
  ctx.drawImage(frameCache, 0, 0, W, H);
  // off-screen marker & joystick visuals
  if (G.state === 'fly' && fl && fl.active && fl.visible) {
    const [x, y] = fl.rpos(), [sx, sy] = p2s(x, y), off = sx < 0 || sx > W || sy < 0 || sy > H, o = $('#oob');
    if (off) { o.classList.remove('hide'); const ox = clamp(sx, 26, W - 26), oy = clamp(sy, 76, H - 26); o.style.left = ox + 'px'; o.style.top = oy + 'px'; o.style.transform = `rotate(${Math.atan2(sy - oy, sx - ox)}rad)`; } else o.classList.add('hide');
  }
  if (G.state === 'fly' && IN.kind === 'touch') {
    const j = $('#joy'), kn = $('#knob'), sm = $('#smk');
    const dx0 = Math.max(84, W * 0.2), dy0 = H - Math.max(96, 84 + SAB);
    if (IN.joyId !== null) { j.style.left = IN.cx + 'px'; j.style.top = IN.cy + 'px'; j.classList.remove('idle'); const ox = clamp(IN.jx - IN.cx, -40, 40), oy = clamp(IN.jy - IN.cy, -40, 40); kn.style.transform = `translate(${ox}px,${oy}px)`; }
    else { j.style.left = dx0 + 'px'; j.style.top = dy0 + 'px'; j.classList.add('idle'); kn.style.transform = ''; }
    sm.classList.toggle('on', smokeOn());
  }
}
