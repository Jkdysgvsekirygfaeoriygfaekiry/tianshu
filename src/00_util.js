// ───────── utilities ─────────
const TAU = Math.PI * 2, U = TAU / 256;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const wrapA = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
function rng32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0; let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(s) { let h = 2166136261 >>> 0; for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('tianshu.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('tianshu.' + k, JSON.stringify(v)); } catch (e) { } }
};
const pick = (arr, r) => arr[Math.floor(r * arr.length) % arr.length];
function todayStr() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function fmtTime(t) { t = Math.max(0, Math.floor(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); }
function cvs(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// base62 (4 bytes → 6 chars), safe for a plain #hash
const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
function b62enc(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 4) {
    let v = (bytes[i] || 0) * 16777216 + ((bytes[i + 1] || 0) << 16) + ((bytes[i + 2] || 0) << 8) + (bytes[i + 3] || 0);
    let s = '';
    for (let k = 0; k < 6; k++) { s = B62[v % 62] + s; v = Math.floor(v / 62); }
    out += s;
  }
  return out;
}
function b62dec(str) {
  const n = Math.floor(str.length / 6), out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    let v = 0;
    for (let k = 0; k < 6; k++) { const c = B62.indexOf(str[i * 6 + k]); if (c < 0) throw new Error('code'); v = v * 62 + c; }
    if (v > 4294967295) throw new Error('code');
    out[i * 4] = Math.floor(v / 16777216) & 255; out[i * 4 + 1] = (v >>> 16) & 255; out[i * 4 + 2] = (v >>> 8) & 255; out[i * 4 + 3] = v & 255;
  }
  return out;
}
class BitW {
  constructor() { this.b = []; this.c = 0; this.n = 0; }
  bit(x) { this.c = (this.c << 1) | (x & 1); if (++this.n === 8) { this.b.push(this.c); this.c = 0; this.n = 0; } }
  bits(v, k) { for (let i = k - 1; i >= 0; i--) this.bit((v >>> i) & 1); }
  gamma(v) { const k = 32 - Math.clz32(v); for (let i = 1; i < k; i++) this.bit(0); this.bits(v, k); }
  byte(v) { this.bits(v & 255, 8); }
  done() { while (this.n !== 0) this.bit(0); return Uint8Array.from(this.b); }
}
class BitR {
  constructor(b) { this.b = b; this.p = 0; }
  bit() { const i = this.p >> 3; if (i >= this.b.length) throw new Error('eof'); const x = (this.b[i] >> (7 - (this.p & 7))) & 1; this.p++; return x; }
  bits(k) { let v = 0; for (let i = 0; i < k; i++) v = (v << 1) | this.bit(); return v >>> 0; }
  gamma() { let z = 0; while (this.bit() === 0) { if (++z > 24) throw new Error('code'); } let v = 1; for (let i = 0; i < z; i++) v = (v << 1) | this.bit(); return v; }
  byte() { return this.bits(8); }
}
const zz = q => q >= 0 ? 2 * q : -2 * q - 1;
const unzz = z => (z & 1) ? -(z + 1) / 2 : z / 2;
function crc8(bytes) { let c = 0; for (const b of bytes) { c ^= b; for (let k = 0; k < 8; k++) c = (c & 128) ? ((c << 1) ^ 0x07) & 255 : (c << 1) & 255; } return c; }
