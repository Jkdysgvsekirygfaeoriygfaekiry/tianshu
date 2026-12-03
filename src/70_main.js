// ───────── wiring: input, buttons, boot ─────────
let SAB = 0;
function measureSafe() {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;left:0;bottom:0;width:0;height:0;padding-bottom:env(safe-area-inset-bottom);visibility:hidden';
  document.body.appendChild(d); SAB = parseFloat(getComputedStyle(d).paddingBottom) || 0; d.remove();
}
function setKind(k) { if (IN.kind !== k) { IN.kind = k; $('#ctl').classList.toggle('mouse', k === 'mouse'); } document.body.classList.toggle('mouse', k === 'mouse'); }
const canSteer = () => G.state === 'fly' && G.ctx && G.ctx.kind !== 'replay' && G.phase === 'fly';
cv.addEventListener('pointerdown', e => {
  Sound.resume();
  if (!canSteer()) return;
  e.preventDefault(); if (!IN.touched) { IN.touched = true; show('#tip', false); store.set('tip', true); }
  if (e.pointerType === 'mouse') { setKind('mouse'); IN.mx = e.clientX; IN.my = e.clientY; IN.mouseIn = true; if (e.button === 0) IN.mouseDown = true; }
  else {
    setKind('touch');
    if (e.clientX < W * 0.5 && IN.joyId === null) { IN.joyId = e.pointerId; IN.cx = IN.jx = e.clientX; IN.cy = IN.jy = e.clientY; IN.jmag = 0; }
    else IN.smokeIds.add(e.pointerId);
  }
  try { cv.setPointerCapture(e.pointerId); } catch (_) { }
});
cv.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') { IN.mx = e.clientX; IN.my = e.clientY; IN.mouseIn = true; return; }
  if (e.pointerId === IN.joyId) {
    IN.jx = e.clientX; IN.jy = e.clientY; let dx = IN.jx - IN.cx, dy = IN.jy - IN.cy; const d = Math.hypot(dx, dy);
    if (d > 58) { IN.cx = IN.jx - dx / d * 58; IN.cy = IN.jy - dy / d * 58; dx = IN.jx - IN.cx; dy = IN.jy - IN.cy; }
    IN.jmag = Math.min(1, Math.hypot(dx, dy) / 40); IN.jang = Math.atan2(dy, dx);
  }
});
const ptrUp = e => {
  if (e.pointerType === 'mouse') { if (e.button === 0) IN.mouseDown = false; return; }
  if (e.pointerId === IN.joyId) { IN.joyId = null; IN.jmag = 0; }
  IN.smokeIds.delete(e.pointerId);
};
cv.addEventListener('pointerup', ptrUp); cv.addEventListener('pointercancel', ptrUp);
cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { IN.mouseIn = false; IN.mouseDown = false; } });
cv.addEventListener('contextmenu', e => e.preventDefault());
const KEYMAP = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1], A: [-1, 0], D: [1, 0], W: [0, -1], S: [0, 1] };
function updKeyAng() { let x = 0, y = 0; for (const k of IN.keys) { const v = KEYMAP[k]; if (v) { x += v[0]; y += v[1]; } } IN.keyAng = (x || y) ? Math.atan2(y, x) : null; }
addEventListener('keydown', e => {
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') { if (e.key === 'Enter' && e.target.id === 'msg') composeGo(); return; }
  if (canSteer()) {
    if (e.code === 'Space') { IN.keySmoke = true; e.preventDefault(); Sound.resume(); return; }
    if (e.key === 'Enter') { finishPressed(); return; }
    if (KEYMAP[e.key]) { IN.keys.add(e.key); updKeyAng(); e.preventDefault(); show('#tip', false); }
  }
  if (e.key === 'Escape') { ['#help', '#shareBox'].forEach(s => show(s, false)); }
});
addEventListener('keyup', e => { if (e.code === 'Space') IN.keySmoke = false; if (KEYMAP[e.key]) { IN.keys.delete(e.key); updKeyAng(); } });
addEventListener('blur', () => resetInput());
// buttons
const tap = fn => () => { Sound.resume(); Sound.sfx('tap'); fn(); };
const fresh = c => ({ kind: c.kind, chars: c.chars.slice(), ci: c.ci, ii: c.ii, wind: c.wind, title: c.title, desc: c.desc, sub: c.sub, theme: c.theme, chal: c.chal, friend: c.friend });
$('#mLearn').onclick = tap(openLessons);
$('#mDaily').onclick = tap(() => { hideAll(); openBrief(dailyCtx()); });
$('#mLetter').onclick = tap(() => openCompose());
$('#mFree').onclick = tap(() => { startFly({ kind: 'free', chars: [''], title: '自由飛行', sub: '自由飛行', theme: TH.key }, 'guide'); showTip(false); $('#tip').innerHTML += '<br><small>想畫什麼都可以，畫好按「寫好了」</small>'; });
$('#chaps').onclick = e => { const b = e.target.closest('.tile'); if (!b) return; Sound.resume(); Sound.sfx('tap'); hideAll(); openBrief(lessonCtx(+b.dataset.c, +b.dataset.i)); };
$('#lBack').onclick = tap(goTitle);
$('#bSeg').onclick = e => { const b = e.target.closest('button'); if (b) { Sound.resume(); Sound.sfx('tap'); setMode(b.dataset.m); } };
$('#bGo').onclick = () => { Sound.resume(); startFly(fresh(G.pending), G.mode); };
$('#bDemo').onclick = tap(() => startDemo(G.pending));
$('#bCancel').onclick = tap(() => { const c = G.pending; if (c && c.kind === 'lesson') openLessons(); else goTitle(); });
$('#hBack').onclick = tap(() => {
  const c = G.ctx || {}; Sound.engine(false); Sound.smoke(false);
  if (c.kind === 'demo') endDemo(); else if (c.kind === 'lesson') openLessons(); else if (c.kind === 'letter') openCompose(c.chars.join('')); else goTitle();
});
$('#hDone').onclick = () => finishPressed();
$('#speed').onclick = e => { const b = e.target.closest('button'); if (b) setSpeed(+b.dataset.s); };
$('#rReveal').onclick = tap(startReveal);
$('#rShare').onclick = tap(() => openShare('sheet'));
$('#rAgain').onclick = tap(() => startFly(fresh(G.ctx), G.ctx.mode));
$('#rNext').onclick = tap(() => { const c = G.ctx; let ci = c.ci, ii = c.ii + 1; if (ii >= LESSONS[ci].items.length) { ci++; ii = 0; } if (ci >= LESSONS.length) return openLessons(); hideAll(); openBrief(lessonCtx(ci, ii)); });
$('#rMenu').onclick = tap(() => { if (G.ctx.kind === 'lesson') openLessons(); else goTitle(); });
$('#revRow').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; Sound.resume(); Sound.sfx('tap');
  const id = b.id, c = G.ctx;
  if (id === 'vShare') openShare('sky');
  else if (id === 'vAgain') startFly(fresh(c), 'guide');
  else if (id === 'vMenu') goTitle();
  else if (id === 'vSheet') { hideAll(); G.state = 'result'; show('#result'); }
  else if (id === 'vReply') openCompose();
  else if (id === 'vReplay') startReplay(c.msg);
  else if (id === 'vLearn') goTitle();
};
$('#presets').onclick = e => { const b = e.target.closest('button'); if (b) { $('#msg').value = b.dataset.p; $('#cErr').textContent = ''; } };
$('#cSky').onclick = e => { const b = e.target.closest('button'); if (!b) return; G.composeTheme = b.dataset.t; $$('#cSky button').forEach(x => x.classList.toggle('on', x === b)); setTheme(G.composeTheme); };
$('#cGo').onclick = () => { Sound.resume(); composeGo(); };
$('#cCancel').onclick = tap(goTitle);
$('#sCopy').onclick = () => { const m = SH.m; if (m) copyText(m.text + '\n' + m.url, '連結複製好了！'); };
$('#sSave').onclick = () => saveImage();
$('#sShare').onclick = () => shareLink();
$('#sPick').onclick = e => { const b = e.target.closest('button'); if (b) pickShare(b.dataset.k); };
$('#sClose').onclick = tap(() => show('#shareBox', false));
$('#shareBox').onclick = e => { if (e.target === $('#shareBox')) show('#shareBox', false); };
$('#gGo').onclick = () => { Sound.resume(); startReplay(G.giftMsg); };
$('#bHelp').onclick = tap(() => show('#help'));
$('#hpClose').onclick = tap(() => show('#help', false));
function updSoundIcon() { const m = Sound.muted, b = $('#bSound'); b.querySelector('.w1').style.display = m ? 'none' : ''; b.querySelector('.w2').style.display = m ? 'none' : ''; b.querySelector('.x').style.display = m ? '' : 'none'; b.setAttribute('aria-label', m ? '開啟音效' : '關閉音效'); }
$('#bSound').onclick = () => { Sound.resume(); Sound.setMuted(!Sound.muted); updSoundIcon(); };
// loop
let lastT = performance.now(), clock = 0; const PERF = { ms: 0 };
function loop(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000)); lastT = now; clock += dt;
  const t0 = performance.now();
  try { update(dt); render(dt, clock); } catch (e) { console.error(e); }
  PERF.ms = PERF.ms * 0.95 + (performance.now() - t0) * 0.05;
  requestAnimationFrame(loop);
}
addEventListener('resize', () => {
  measureSafe(); resize();
  if (G.state === 'title') setView(layoutFor('title'), true);
  else if (G.fl && G.ctx && G.ctx.kind !== 'title') { setView(layoutFor('fly', G.ci), true); if (G.fl.bounds) G.fl.bounds = boundsFor(G.ci); }
  if (G.state === 'reveal') r3setupKeep();
});
function r3setupKeep() { const a = R3.a, b = R3.bubbles, d = R3.done, s = R3.start; r3setup(G.ctx.chars.length, R3.box); R3.a = a; R3.bubbles = b; R3.done = d; R3.start = s; }
addEventListener('hashchange', () => { const code = (location.hash || '').slice(1); if (code && code !== G.lastHash) { const m = decodeMsg(code); if (m) openGift(m); } });
async function boot() {
  document.body.classList.toggle('mouse', IN.kind === 'mouse');
  measureSafe(); resize(); setTheme(autoTheme()); setView(layoutFor('title'), true);
  requestAnimationFrame(loop);
  await loadFont('天書' + LESSONS.map(l => l.items.join('')).join('') + dailyChar() + '甲上乙丙天書此字只應有');
  const msg = decodeMsg((location.hash || '').slice(1)), qs = new URLSearchParams(location.search), qc = [...(qs.get('c') || '')][0];
  if (msg) openGift(msg);
  else if (qc) {
    await loadFont(qc); goTitle();
    try { history.replaceState(null, '', location.pathname); } catch (e) { }
    if (getGlyph(qc)) { const s = qs.get('s'); hideAll(); openBrief(deepCtx(qc, s != null && /^\d+$/.test(s) ? +s : null, qs.get('d') === '1')); }
  } else goTitle();
  updSoundIcon();
}
window.__TS = {
  G, VIEW, IN, R3, PERF, SH, setTheme, lessonCtx, startFly, getGlyph, scoreChar, encodeMsg, decodeMsg, currentCode, finishPressed, openShare, startReplay, goTitle, openLessons, openCompose, composeGo, deepCtx, openBrief, shareModel, ensureItem, siteUrl, QR,
  async promo(kind, size) { const c = await renderPromo(kind, size); return c.toDataURL('image/png'); },
  simFast(sec) { const fl = G.fl; for (let i = 0; i < sec * 50 && fl && fl.active; i++) fl.advance(0.02); },
  aiPlay(noise = 0, other = null) {
    const fl = G.fl, i = G.ci, g = other ? getGlyph(other) : G.glyphs[i];
    const path = buildAIPath(g ? g.strokes : [[{ x: 0.2, y: 0.5 }, { x: 0.8, y: 0.5 }]], i * GAP, 0, 1, { x: fl.x, y: fl.y }, fl.H * U, { x: i * GAP + 1.45, y: 0.1 });
    const ai = aiCtrl(path, Math.round(fl.o.speed * 0.14 / 0.008)), r = rng32(5 + noise); let fired = false, bias = 0, lastS = false, hold = 0, held = false;
    fl.ctrl = f => {
      const c = ai(f);
      if (noise) { // a sloppy human: drifting aim + late reactions on the smoke button
        bias = bias * 0.96 + (r() - 0.5) * noise * 0.02;
        c.q = clamp(c.q + Math.round((bias + Math.sin(f.t * 2.3) * noise * 0.012) / U), -13, 13);
        if (c.s !== lastS) { hold = Math.round(r() * noise * 0.25); held = lastS; lastS = c.s; }
        if (hold > 0) { c.s = held; hold--; }
      }
      if (ai.done && !fired) { fired = true; setTimeout(() => finishPressed(), 0); }
      return c;
    };
  }
};
boot();
