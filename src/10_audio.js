// ───────── audio (Web Audio, starts on first tap) ─────────
const Sound = (() => {
  let ctx = null, master, engGain, engOsc1, engOsc2, hissGain, windGain, noiseBuf;
  let muted = store.get('mute', false), engOn = false;
  function init() {
    if (ctx) return;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; return; }
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.85;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // engine: sawtooth + sub, lowpassed, propeller flutter
    engOsc1 = ctx.createOscillator(); engOsc1.type = 'sawtooth'; engOsc1.frequency.value = 76;
    engOsc2 = ctx.createOscillator(); engOsc2.type = 'square'; engOsc2.frequency.value = 38;
    const sub = ctx.createGain(); sub.gain.value = 0.35;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 460; lp.Q.value = 0.8;
    const flutter = ctx.createGain(); flutter.gain.value = 0.7;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 21; const lfoG = ctx.createGain(); lfoG.gain.value = 0.28;
    lfo.connect(lfoG); lfoG.connect(flutter.gain);
    engGain = ctx.createGain(); engGain.gain.value = 0;
    engOsc1.connect(lp); engOsc2.connect(sub); sub.connect(lp); lp.connect(flutter); flutter.connect(engGain); engGain.connect(master);
    engOsc1.start(); engOsc2.start(); lfo.start();
    // smoke hiss
    const hs = ctx.createBufferSource(); hs.buffer = noiseBuf; hs.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 0.55;
    hissGain = ctx.createGain(); hissGain.gain.value = 0;
    hs.connect(bp); bp.connect(hissGain); hissGain.connect(master); hs.start();
    // ambient wind
    const ws = ctx.createBufferSource(); ws.buffer = noiseBuf; ws.loop = true; ws.playbackRate.value = 0.7;
    const wl = ctx.createBiquadFilter(); wl.type = 'lowpass'; wl.frequency.value = 340;
    windGain = ctx.createGain(); windGain.gain.value = 0.022;
    const wlfo = ctx.createOscillator(); wlfo.frequency.value = 0.09; const wlg = ctx.createGain(); wlg.gain.value = 0.012;
    wlfo.connect(wlg); wlg.connect(windGain.gain); wlfo.start();
    ws.connect(wl); wl.connect(windGain); windGain.connect(master); ws.start();
  }
  function resume() { init(); if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => { }); }
  const now = () => ctx.currentTime;
  function engine(on, turn = 0) {
    if (!ctx) return;
    if (on !== engOn) { engGain.gain.setTargetAtTime(on ? 0.075 : 0, now(), on ? 0.25 : 0.4); engOn = on; }
    if (on) { const f = 76 + Math.abs(turn) * 9; engOsc1.frequency.setTargetAtTime(f, now(), 0.15); engOsc2.frequency.setTargetAtTime(f / 2, now(), 0.15); }
  }
  function smoke(on) { if (!ctx) return; hissGain.gain.setTargetAtTime(on ? 0.05 : 0, now(), on ? 0.03 : 0.08); }
  function tone(freq, t0, dur, type = 'sine', vol = 0.18, f1 = null) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function noise(t0, dur, f0, f1, vol = 0.2, q = 1) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q;
    bp.frequency.setValueAtTime(f0, t0); bp.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(bp); bp.connect(g); g.connect(master); s.start(t0); s.stop(t0 + dur + 0.05);
  }
  function voice(f0, t0, dur, formant, vol) { // a short vowel-ish "ha"
    const o = ctx.createOscillator(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f0 * 0.82, t0 + dur);
    bp.type = 'bandpass'; bp.frequency.value = formant; bp.Q.value = 2.5;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(bp); bp.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function sfx(name) {
    if (!ctx || muted) return; const t = now();
    if (name === 'tap') tone(700, t, 0.07, 'sine', 0.12, 980);
    else if (name === 'stamp') { tone(140, t, 0.32, 'sine', 0.55, 48); noise(t, 0.09, 900, 300, 0.25, 0.7); }
    else if (name === 'chime') [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => { tone(f, t + i * 0.085, 0.9, 'sine', 0.13); tone(f * 2, t + i * 0.085, 0.4, 'triangle', 0.03); });
    else if (name === 'boo') { tone(330, t, 0.42, 'sawtooth', 0.07, 290); tone(262, t + 0.45, 0.8, 'sawtooth', 0.07, 200); }
    else if (name === 'pop') tone(420 + Math.random() * 200, t, 0.09, 'sine', 0.12, 1000);
    else if (name === 'whoosh') noise(t, 0.7, 300, 2600, 0.22, 0.8);
    else if (name === 'go') [392, 523.25, 659.25].forEach((f, i) => tone(f, t + i * 0.07, 0.35, 'triangle', 0.1));
    else if (name === 'applause') { const n = 46 + Math.floor(Math.random() * 30); for (let i = 0; i < n; i++) { const tt = t + Math.pow(Math.random(), 0.7) * 2.2; noise(tt, 0.045 + Math.random() * 0.04, 1500 + Math.random() * 1800, 800, 0.04 + Math.random() * 0.05, 1.1); } }
    else if (name === 'cheer') { noise(t, 1.5, 450, 1300, 0.11, 0.7); [440, 554, 659].forEach((f, i) => voice(f, t + i * 0.04, 0.9, 1100, 0.025)); }
    else if (name === 'fanfare') { [523.25, 659.25, 783.99].forEach((f, i) => tone(f, t + i * 0.11, 0.45, 'triangle', 0.13)); [1046.5, 1318.5, 1568].forEach(f => tone(f, t + 0.36, 1.5, 'sine', 0.09)); for (let i = 0; i < 12; i++) tone(2200 + Math.random() * 2400, t + 0.45 + i * 0.07, 0.25, 'sine', 0.025); }
    else if (name === 'laugh') { for (let v = 0; v < 3; v++) for (let i = 0; i < 5; i++) voice((v === 0 ? 210 : v === 1 ? 290 : 250) * (1 - i * 0.03), t + v * 0.11 + i * 0.16 + Math.random() * 0.02, 0.1, v === 1 ? 1200 : 850, 0.05); }
    else if (name === 'hmm') { tone(196, t, 0.5, 'sine', 0.08, 186); tone(175, t + 0.42, 0.6, 'sine', 0.08, 164); }
    else if (name === 'ooh') { [330, 392, 494].forEach((f, i) => tone(f, t + i * 0.02, 1.1, 'sine', 0.05)); noise(t, 1.2, 500, 900, 0.05, 2); }
  }
  function setMuted(m) { muted = m; store.set('mute', m); if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.85, now(), 0.05); }
  return { resume, engine, smoke, sfx, setMuted, get muted() { return muted; } };
})();
