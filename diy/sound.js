/* ChaChan DIY lab: every sound in the game, synthesised here. No files, no dependencies.
 *
 *   import { sound } from "./sound.js";
 *   sound.start()                      call from a tap; safe to call on every tap
 *   sound.mute(true) / sound.muted     remembered on the device
 *   sound.play("plop", {gain, pan, pitch})
 *   const p = sound.loop("pour", true, {level: .6, fill: 0}); p.set({fill: .4}); p.stop()
 *   sound.mood("mix")                  "mix" | "tension" | reaction name | "off"
 *
 * How it works: foley and instruments are first "recorded" into short buffers by small physical
 * models (struck modes, Minnaert bubbles, plucked strings, vocal tracts). After start() a worker (this same
 * file) makes them in the background; playing one is then a single buffer source, which keeps phones cool.
 * Nothing runs at import time. createEngine() accepts any BaseAudioContext, so sounds can be rendered offline.
 * Levels are set by measurement: first number of each entry in SHOT, LOOP and BED, in dB.
 */

const TAU = Math.PI * 2;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const mf = m => 440 * 2 ** ((m - 69) / 12);
const dB = x => 10 ** (x / 20);
const val = (v, x) => (typeof v === "function" ? v(x) : v);
const seeded = s => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h; };

/* envelope shapes over x = 0..1 */
const dec = k => x => Math.exp(-k * x);
const ad = (a, k) => x => (x < a ? x / a : Math.exp((-k * (x - a)) / (1 - a)));
const bell = (p = 1) => x => Math.sin(Math.PI * clamp(x, 0, 1)) ** p;
const seg = (...pts) => x => { // seg([0,1],[.5,3],[1,0])
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
    const [a, b] = [pts[i - 1], pts[i]];
    return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0] || 1);
  }
  return pts[pts.length - 1][1];
};

/* ------------------------------------------------------------------ the "recording desk" */

let SC = new Float32Array(1 << 16);
const scratch = n => { if (SC.length < n) SC = new Float32Array((n * 1.4) | 0); return SC; };

class Mix {
  constructor(sr, dur, rand, { mono = false, wrap = false } = {}) {
    this.sr = sr; this.n = Math.ceil(dur * sr); this.rand = rand; this.wrap = wrap; this.dur = dur;
    this.L = new Float32Array(this.n);
    this.R = mono ? null : new Float32Array(this.n);
  }
  r(a, b) { return a + (b - a) * this.rand(); }
  /* lay the first n scratch samples down at time t */
  put(n, t, g, pan = 0) {
    const { sr, L, R, n: N, wrap } = this, s = SC;
    let i0 = Math.round(t * sr);
    const moving = typeof pan === "function";
    const lay = (d, i, gain) => {
      if (wrap) { i = ((i % N) + N) % N; for (let k = 0; k < n; k++) { d[i] += s[k] * gain; if (++i === N) i = 0; } }
      else for (let k = i < 0 ? -i : 0, e = Math.min(n, N - i); k < e; k++) d[i + k] += s[k] * gain;
    };
    if (!R) return lay(L, i0, g);
    if (moving) {
      for (let k = 0; k < n && i0 + k < N; k++) {
        const a = ((clamp(pan(k / n), -1, 1) + 1) * Math.PI) / 4;
        L[i0 + k] += s[k] * g * 1.414 * Math.cos(a); R[i0 + k] += s[k] * g * 1.414 * Math.sin(a);
      }
      return;
    }
    const p = clamp(pan, -1, 1), a = ((p + 1) * Math.PI) / 4, far = Math.round(Math.abs(p) * 0.00035 * sr);
    lay(L, i0 + (p > 0 ? far : 0), g * 1.414 * Math.cos(a));
    lay(R, i0 + (p < 0 ? far : 0), g * 1.414 * Math.sin(a));
  }
  /* struck object: list of [hz, gain, t60] */
  modes(t, list, amp = 1, pan = 0, onset = 0.0005) {
    const { sr } = this;
    let len = 0;
    for (const m of list) len = Math.max(len, m[2]);
    const n = Math.min(Math.ceil(len * 1.15 * sr), this.wrap ? this.n : Math.max(1, this.n - Math.round(t * sr)));
    const s = scratch(n);
    s.fill(0, 0, n);
    for (const [f, g, t60] of list) {
      if (f > sr * 0.45) continue;
      const w = (TAU * f) / sr, r = Math.exp(-6.91 / (t60 * sr)), c = 2 * r * Math.cos(w), r2 = r * r;
      let y1 = -Math.sin(w) / r, y2 = -Math.sin(2 * w) / r2;
      for (let i = 0, e = Math.min(n, (t60 * 1.15 * sr) | 0); i < e; i++) { const y = c * y1 - r2 * y2; y2 = y1; y1 = y; s[i] += y * g; }
    }
    const k = Math.max(2, (onset * sr) | 0);
    for (let i = 0; i < k && i < n; i++) s[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / k);
    this.put(n, t, amp, pan);
  }
  /* air bubble in liquid (van den Doel): damping follows size, pitch rises as it nears the surface */
  bub(t, f, amp, { pan = 0, rise = 0.12, tau, drive = 0 } = {}) {
    const { sr } = this, d = tau ? 1 / tau : 0.043 * f + 0.0014 * f ** 1.5;
    const n = Math.min(((6.5 / d) * sr) | 0, this.wrap ? this.n : Math.max(1, this.n - Math.round(t * sr))), s = scratch(n), k = Math.exp(-d / sr), z = drive ? Math.tanh(drive) : 1;
    let x = 1, y = 0, cw = 1, sw = 0, a = 1, up = 0;
    const atk = 1 - Math.exp((-f * 1.6) / sr);
    for (let i = 0; i < n; i++) {
      if ((i & 15) === 0) { const w = (TAU * f * Math.min(2.4, 1 + (rise * d * i) / sr)) / sr; cw = Math.cos(w); sw = Math.sin(w); }
      const nx = x * cw - y * sw; y = x * sw + y * cw; x = nx;
      up += (1 - up) * atk; a *= k;
      s[i] = drive ? Math.tanh(y * a * up * drive) / z : y * a * up;
    }
    for (let i = 0, e = Math.min(n, 48); i < e; i++) s[n - 1 - i] *= i / e;
    this.put(n, t, amp, pan);
  }
  /* filtered noise; f, a, q, pan may be functions of 0..1; grit = [hz, depth] adds irregular flutter */
  hiss(t, dur, { type = "bp", f = 1000, q = 0.8, a = 1, pan = 0, grit, poles = 1, fin = 0.0008, out = 0.005 } = {}, amp = 1) {
    const { sr, rand } = this, n = Math.min(Math.ceil(dur * sr), this.wrap ? this.n : Math.max(1, this.n - Math.round(t * sr))), s = scratch(n), B = 32;
    let a1 = 0, a2 = 0, a3 = 0, k = 1, A = val(a, 0), dA = 0, i1 = 0, i2 = 0, j1 = 0, j2 = 0, gv = 1, gt = 1, gc = 0;
    for (let i = 0; i < n; i++) {
      if (i % B === 0) {
        const x = i / n, fc = clamp(val(f, x), 20, sr * 0.45), g = Math.tan((Math.PI * fc) / sr);
        k = 1 / val(q, x); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
        dA = (val(a, Math.min(1, (i + B) / n)) - A) / B;
      }
      A += dA;
      let v0 = rand() * 2 - 1, v3 = v0 - i2, v1 = a1 * i1 + a2 * v3, v2 = i2 + a2 * i1 + a3 * v3;
      i1 = 2 * v1 - i1; i2 = 2 * v2 - i2;
      let y = type === "bp" ? v1 * k : type === "lp" ? v2 : v0 - k * v1 - v2;
      if (poles > 1) {
        v3 = y - j2; v1 = a1 * j1 + a2 * v3; v2 = j2 + a2 * j1 + a3 * v3;
        j1 = 2 * v1 - j1; j2 = 2 * v2 - j2;
        y = type === "bp" ? v1 * k : type === "lp" ? v2 : y - k * v1 - v2;
      }
      if (grit) {
        if (--gc <= 0) { gc = (sr / grit[0]) * (0.5 + rand()); gt = 1 - grit[1] * rand() ** 0.6; }
        gv += (gt - gv) * Math.min(1, (grit[0] * 6) / sr); y *= gv;
      }
      s[i] = y * A;
    }
    const e1 = Math.min(n >> 1, (fin * sr) | 0), e2 = Math.min(n >> 1, (out * sr) | 0);
    for (let i = 0; i < e1; i++) s[i] *= i / e1;
    for (let i = 0; i < e2; i++) s[n - 1 - i] *= i / e2;
    this.put(n, t, amp, pan);
  }
  /* additive tone with gliding pitch: h = harmonic gains */
  tone(t, dur, { f, a = 1, h = [1], pan = 0, vib, drive = 0, fin = 0.003, out = 0.01 }, amp = 1) {
    const { sr } = this, n = Math.min(Math.ceil(dur * sr), Math.max(1, this.n - Math.round(t * sr))), s = scratch(n), B = 16;
    let ph = this.rand() * 0.01, F = val(f, 0), dF = 0, A = val(a, 0), dA = 0;
    for (let i = 0; i < n; i++) {
      if (i % B === 0) { const x = Math.min(1, (i + B) / n); dF = (val(f, x) - F) / B; dA = (val(a, x) - A) / B; }
      F += dF; A += dA;
      let w = F;
      if (vib) w *= 1 + vib[1] * Math.min(1, i / sr / (vib[2] || 0.01)) * Math.sin((TAU * vib[0] * i) / sr);
      ph += (TAU * w) / sr;
      let y = 0;
      for (let j = 0; j < h.length; j++) if (h[j] && w * (j + 1) < sr * 0.45) y += h[j] * Math.sin(ph * (j + 1));
      if (drive) y = Math.tanh(y * drive);
      s[i] = y * A;
    }
    const e1 = Math.min(n >> 1, (fin * sr) | 0), e2 = Math.min(n >> 1, (out * sr) | 0);
    for (let i = 0; i < e1; i++) s[i] *= i / e1;
    for (let i = 0; i < e2; i++) s[n - 1 - i] *= i / e2;
    this.put(n, t, amp, pan);
  }
  /* reed or voice: band-limited buzz + breath through formants [[hz, q, gain], ...] */
  vox(t, dur, { f, a = 1, form, breath = 0.05, tilt = 0.35, sub = 0, jit = 0.01, pan = 0 }, amp = 1) {
    const { sr, rand } = this, n = Math.min(Math.ceil(dur * sr), Math.max(1, this.n - Math.round(t * sr))), s = scratch(n), B = 32, K = form.length;
    const c = form.map(([hz, q]) => { const g = Math.tan((Math.PI * clamp(hz, 40, sr * 0.44)) / sr), k = 1 / q, a1 = 1 / (1 + g * (g + k)); return [a1, g * a1, g * g * a1, k]; });
    const z1 = new Float64Array(K), z2 = new Float64Array(K);
    let ph = 0, lp = 0, alt = 1, J = 0, F = val(f, 0), A = val(a, 0), dA = 0, br = val(breath, 0);
    for (let i = 0; i < n; i++) {
      if (i % B === 0) { const x = Math.min(1, (i + B) / n); J += (rand() * 2 - 1 - J) * 0.2; F = val(f, x) * (1 + jit * J); dA = (val(a, x) - A) / B; br = val(breath, x); }
      A += dA;
      const dt = F / sr;
      ph += dt;
      if (ph >= 1) { ph -= 1; alt = -alt; }
      let y = 2 * ph - 1;
      if (ph < dt) { const x = ph / dt; y -= x + x - x * x - 1; } else if (ph > 1 - dt) { const x = (ph - 1) / dt; y -= x * x + x + x + 1; }
      if (sub) y *= 1 + sub * alt;
      lp += (y - lp) * tilt;
      const v0 = lp + br * (rand() * 2 - 1);
      let o = 0;
      for (let j = 0; j < K; j++) {
        const [a1, a2, a3, k] = c[j], v3 = v0 - z2[j], v1 = a1 * z1[j] + a2 * v3, v2 = z2[j] + a2 * z1[j] + a3 * v3;
        z1[j] = 2 * v1 - z1[j]; z2[j] = 2 * v2 - z2[j]; o += v1 * k * form[j][2];
      }
      s[i] = o * A;
    }
    const e = Math.min(n >> 1, (0.004 * sr) | 0);
    for (let i = 0; i < e; i++) { s[i] *= i / e; s[n - 1 - i] *= i / e; }
    this.put(n, t, amp, pan);
  }
  /* plucked or hammered string (Karplus-Strong, tuned) */
  pluck(t, f, { t60 = 2, bright = 0.5, pos = 0.17, damp = 0.35, pan = 0 } = {}, amp = 1) {
    const { sr, rand } = this, N = sr / f - damp, D = Math.floor(N - 0.3), fr = N - D, C = (1 - fr) / (1 + fr);
    const n = Math.max(1, this.n - Math.round(t * sr)), s = scratch(n), line = new Float32Array(D), ex = new Float32Array(D);
    let l = 0, mean = 0;
    for (let i = 0; i < D; i++) { l += (rand() * 2 - 1 - l) * bright; ex[i] = l; }
    const p = Math.max(1, Math.round(D * pos));
    for (let i = 0; i < D; i++) { line[i] = ex[i] - ex[(i + D - p) % D]; mean += line[i] / D; }
    for (let i = 0; i < D; i++) line[i] -= mean;
    const g = 10 ** (-3 / (f * t60));
    let i = 0, prev = 0, ax = 0, ay = 0;
    for (let k = 0; k < n; k++) {
      const y = line[i], q = g * ((1 - damp) * y + damp * prev);
      prev = y; s[k] = y;
      const o = C * q + ax - C * ay; ax = q; ay = o;
      line[i] = o; if (++i === D) i = 0;
    }
    const e = Math.min(n, (0.0012 * sr) | 0);
    for (let k = 0; k < e; k++) s[k] *= k / e;
    this.put(n, t, amp, pan);
  }
  /* a finished grain laid in again at another speed */
  add(d, t, g = 1, pan = 0, rate = 1, rev = false) {
    const n = Math.floor((d.length - 2) / rate), s = scratch(n);
    for (let i = 0; i < n; i++) { const p = (rev ? n - 1 - i : i) * rate, j = p | 0; s[i] = d[j] + (d[j + 1] - d[j]) * (p - j); }
    this.put(n, t, g, pan);
  }
  each(fn) { fn(this.L, 0); if (this.R) fn(this.R, 1); }
  /* whole-buffer filter; circular for loops, so the seam is silent */
  filt(type, f, q = 0.7, mix = 1) {
    const { sr, n, wrap } = this, g = Math.tan((Math.PI * Math.min(f, sr * 0.45)) / sr), k = 1 / q, a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
    this.each(d => {
      let i1 = 0, i2 = 0;
      for (let pass = wrap ? 0 : 1; pass < 2; pass++) for (let i = 0; i < n; i++) {
        const v0 = d[i], v3 = v0 - i2, v1 = a1 * i1 + a2 * v3, v2 = i2 + a2 * i1 + a3 * v3;
        i1 = 2 * v1 - i1; i2 = 2 * v2 - i2;
        if (pass) { const y = type === "bp" ? v1 * k : type === "lp" ? v2 : v0 - k * v1 - v2; d[i] = v0 + (y - v0) * mix; }
      }
    });
    return this;
  }
  /* parallel formants over a circular buffer */
  formants(list, dry = 0) {
    const src = [this.L.slice(), this.R && this.R.slice()], acc = [new Float32Array(this.n), new Float32Array(this.n)];
    for (const [f, q, g] of list) {
      this.L.set(src[0]); if (this.R) this.R.set(src[1]);
      this.filt("bp", f, q);
      this.each((d, c) => { const o = acc[c]; for (let i = 0; i < d.length; i++) o[i] += d[i] * g; });
    }
    this.each((d, c) => { const o = acc[c], s = src[c]; for (let i = 0; i < d.length; i++) d[i] = o[i] + s[i] * dry; });
  }
  drive(k) { const z = Math.tanh(k); this.each(d => { for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * k) / z; }); return this; }
  amp(fn) { this.each(d => { const n = d.length; let a = fn(0), da = 0; for (let i = 0; i < n; i++) { if (i % 32 === 0) da = (fn(Math.min(1, (i + 32) / n)) - a) / 32; a += da; d[i] *= a; } }); return this; }
  finish(peak = 0.9) {
    const { sr, n, wrap } = this, k = Math.exp((-TAU * 16) / sr);
    let top = 1e-9;
    this.each(d => {
      if (wrap) { let m = 0; for (let i = 0; i < n; i++) m += d[i]; m /= n; for (let i = 0; i < n; i++) d[i] -= m; }
      else {
        let x1 = 0, y = 0;
        for (let i = 0; i < n; i++) { const x = d[i]; y = x - x1 + k * y; x1 = x; d[i] = y; }
        const e = Math.min(n >> 2, (0.018 * sr) | 0);
        for (let i = 0; i < e; i++) d[n - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / e);
        d[0] = 0;
      }
      for (let i = 0; i < n; i++) { const a = Math.abs(d[i]); if (a > top) top = a; }
    });
    const g = peak / top;
    this.each(d => { for (let i = 0; i < n; i++) d[i] *= g; });
    return this.R ? [this.L, this.R] : [this.L];
  }
}

/* ------------------------------------------------------------------ materials */

const iceModes = (m, wet = 0) => {
  const f = m.r(1650, 3300) * (wet ? 0.8 : 1), z = wet ? 0.55 : 1;
  return [[f, 1, m.r(0.07, 0.13) * z], [f * 1.47, 0.7, m.r(0.05, 0.1) * z], [f * 2.09, 0.6 * z, 0.07 * z], [f * 2.61, 0.42 * z, 0.05 * z], [f * 3.42, 0.25 * z, 0.035 * z],
    [m.r(330, 430), 0.42, 0.06], [m.r(690, 880), 0.45, 0.05], [m.r(1180, 1400), 0.3, 0.035]];
};
const coinModes = m => { const f = m.r(2500, 4600), l = m.r(0.18, 0.5); return [[f, 1, l], [f * 1.006, 0.6, l * 0.9], [f * 1.58, 0.7, l * 0.8], [f * 2.24, 0.6, l * 0.6], [f * 2.92, 0.4, l * 0.45], [f * 0.61, 0.25, l * 0.4]]; };
const chimeModes = (f, l = 1) => [[f, 1, 2.1 * l], [f * 1.0021, 0.55, 1.9 * l], [f * 2.756, 0.32, 1 * l], [f * 2.763, 0.2, 0.9 * l], [f * 5.404, 0.12, 0.42 * l], [f * 8.93, 0.04, 0.2 * l]];

const ensemble = (m, voices, vibHz, cents) => { // perfectly looping detuned saws; all rates fit the buffer length
  const { sr, n, dur: T } = m;
  for (const [f0, ch] of voices) {
    const cyc = Math.round(f0 * T), vc = Math.max(1, Math.round(m.r(vibHz[0], vibHz[1]) * T)), p0 = m.rand(), v0 = m.rand() * TAU, dev = (f0 * (2 ** (cents / 1200) - 1)) / (vc / T) / TAU;
    const ac = Math.round(m.r(1, 4)), d = ch && m.R ? m.R : m.L;
    let last = p0;
    for (let i = 0; i < n; i++) {
      const x = i / n;
      let ph = p0 + cyc * x + dev * Math.sin(TAU * vc * x + v0);
      const dt = Math.max(1e-6, ph - last); last = ph;
      ph -= Math.floor(ph);
      let y = 2 * ph - 1;
      if (ph < dt) { const z = ph / dt; y -= z + z - z * z - 1; } else if (ph > 1 - dt) { const z = (ph - 1) / dt; y -= z * z + z + z + 1; }
      d[i] += y * (0.85 + 0.15 * Math.sin(TAU * ac * x + v0));
    }
  }
};

const birdCall = (m, t, pan, amp) => {
  const k = 2 + ((m.rand() * 4) | 0), f = m.r(2700, 4100), kind = m.rand();
  for (let i = 0; i < k; i++) {
    const d = m.r(0.05, 0.12), a = f * m.r(0.94, 1.08);
    m.tone(t, d, { f: kind < 0.5 ? seg([0, a], [0.35, a * 1.32], [1, a * 0.86]) : x => a * (1 + 0.1 * Math.sin(x * 19) + 0.18 * x), a: bell(0.8), h: [1, 0.06], pan }, amp * m.r(0.6, 1));
    t += d + m.r(0.03, 0.09);
  }
};

const creak = (m, t, dur, rate, amp, pan = 0) => { // stick-slip: wood knocks fast enough to become a groan
  const w = [m.r(380, 460), m.r(880, 1040), m.r(1500, 1800), m.r(2500, 2900)];
  for (let x = 0; x < 1;) {
    const hz = rate(x) * m.r(0.93, 1.07), g = amp * bell(0.7)(x) * m.r(0.6, 1);
    m.modes(t + x * dur, [[w[0], 0.7, 0.045], [w[1], 1, 0.03], [w[2], 0.8, 0.02], [w[3], 0.35, 0.012]], g, pan, 0.0006);
    x += 1 / hz / dur;
  }
};

/* name: [seconds, options {mono, wrap}, recipe(m, variant, lib)] */
const MAKE = {
  /* raw beds of noise */
  pink: [4, { wrap: 1 }, m => m.each(d => {
    const w = new Float32Array(d.length); for (let i = 0; i < w.length; i++) w[i] = m.rand() * 2 - 1;
    let a = 0, b = 0, c = 0;
    for (let p = 0; p < 2; p++) for (let i = 0; i < w.length; i++) { const x = w[i]; a = 0.99765 * a + x * 0.099; b = 0.963 * b + x * 0.2965; c = 0.57 * c + x * 1.0527; d[i] = a + b + c + x * 0.1848; }
  })],
  brown: [4, { wrap: 1, mono: 1 }, m => m.each(d => {
    const w = new Float32Array(d.length); for (let i = 0; i < w.length; i++) w[i] = m.rand() * 2 - 1;
    let a = 0; for (let p = 0; p < 2; p++) for (let i = 0; i < w.length; i++) { a = 0.9955 * a + w[i] * 0.07; d[i] = a; }
  })],

  /* foley */
  tap: [0.3, { mono: 1 }, m => {
    const f = m.r(2150, 2550);
    m.modes(0.001, [[f, 0.8, 0.15], [f * 1.005, 0.4, 0.12], [f * 2.31, 0.34, 0.08], [f * 4.19, 0.15, 0.045], [540, 0.6, 0.04], [1130, 0.4, 0.035], [230, 0.4, 0.03]], 1, 0, 0.0011);
    m.hiss(0, 0.007, { f: 2600, q: 0.7, a: dec(4) }, 0.35);
  }],
  pick: [0.34, { mono: 1 }, m => {
    m.hiss(0, 0.17, { f: seg([0, 900], [1, 3400]), q: 1.1, a: ad(0.45, 5) }, 0.22);
    m.bub(0.035, m.r(330, 390), 0.8, { rise: 0.3, tau: 0.022 });
    const f = m.r(1750, 2050);
    m.modes(0.052, [[f, 0.5, 0.13], [f * 2.4, 0.2, 0.07], [f * 4.3, 0.08, 0.04], [620, 0.45, 0.04]], 0.75, 0, 0.001);
  }],
  clink: [0.17, { mono: 1 }, m => { m.modes(0, iceModes(m), 1, 0, 0.0004); m.hiss(0, 0.005, { type: "hp", f: 2800, a: dec(4) }, 0.4); }],
  wet: [0.12, { mono: 1 }, m => { m.modes(0, iceModes(m, 1), 1, 0, 0.0009); m.hiss(0, 0.006, { f: 1800, a: dec(4) }, 0.25); m.filt("lp", 5200, 0.6); }],
  ice: [1.6, {}, (m, v, lib) => { // 6 to 8 cubes, each lands then rattles down to rest
    const cubes = 6 + ((m.rand() * 3) | 0);
    let t0 = 0.004;
    for (let c = 0; c < cubes; c++) {
      let t = t0, g = m.r(0.65, 1) * (c ? 1 : 1.15), gap = m.r(0.07, 0.13);
      const pan = m.r(-0.45, 0.45), hits = 2 + ((m.rand() * 4) | 0);
      if (c < 3) m.modes(t, [[148, 0.8, 0.1], [262, 0.7, 0.08], [415, 0.5, 0.06], [770, 0.3, 0.04]], g * (c ? 0.24 : 0.42), pan * 0.4, 0.0015);
      for (let h = 0; h < hits; h++) {
        m.add(lib("clink", (m.rand() * 6) | 0), t, g, pan + m.r(-0.15, 0.15), m.r(0.82, 1.18));
        t += gap; gap *= m.r(0.45, 0.8); g *= m.r(0.4, 0.68);
      }
      t0 += m.r(0.045, 0.2);
    }
  }],
  plop: [0.55, { mono: 1 }, m => {
    const f = m.r(270, 500), at = m.r(0.012, 0.028), up = m.r(0.7, 1.4), tau = m.r(0.036, 0.055);
    m.hiss(0, 0.02, { f: m.r(1300, 2600), q: 0.9, a: dec(5) }, 0.32);
    m.modes(0, [[m.r(170, 230), 0.5, 0.05], [m.r(560, 760), 0.25, 0.03]], 0.8, 0, 0.0012);
    m.tone(at, tau * 7, { f: x => f * (1 + up * (1 - Math.exp(-x * 5))), a: x => Math.exp(-7 * x) * Math.min(1, x * 28), h: [1, 0.12] }, 1);
    let t = at + m.r(0.06, 0.1);
    for (let i = 0, k = 2 + m.rand() * 4; i < k; i++) { m.bub(t, f * m.r(1.7, 5), m.r(0.08, 0.3), { rise: 0.2 }); t += m.r(0.018, 0.09); }
  }],
  squeeze: [0.95, {}, m => { // syrup bottle: plastic flexes, wet squish, spit at the end
    m.hiss(0, 0.78, { f: seg([0, 420], [0.3, 1050], [0.65, 620], [1, 1500]), q: 2.2, a: seg([0, 0], [0.12, 0.8], [0.45, 1], [0.8, 0.55], [1, 0]), grit: [46, 0.85], pan: -0.1 }, 1.3);
    m.hiss(0.03, 0.7, { f: seg([0, 1900], [0.5, 2900], [1, 1700]), q: 1.6, a: bell(0.8), grit: [90, 0.95], pan: 0.15 }, 0.5);
    for (let i = 0; i < 95; i++) { const x = m.rand(); m.bub(0.06 + x * 0.7, m.r(330, 1600), bell(0.6)(x) * m.r(0.05, 0.27), { pan: m.r(-0.4, 0.4), rise: 0.2 }); }
    for (let i = 0; i < 6; i++) m.modes(m.r(0.0, 0.2), [[m.r(700, 1500), 1, 0.02], [m.r(2000, 3300), 0.6, 0.012]], m.r(0.08, 0.25), m.r(-0.5, 0.5));
    m.hiss(0.74, 0.13, { f: seg([0, 2500], [1, 900]), q: 1.3, a: ad(0.1, 4), grit: [70, 0.9] }, 1.1);
    m.filt("hp", 170, 0.7);
  }],
  whip: [1.35, {}, m => { // whipped-cream nozzle
    const body = seg([0, 0], [0.02, 1], [0.12, 0.75], [0.78, 0.85], [0.86, 0.3], [1, 0]);
    m.hiss(0, 1.12, { type: "hp", f: 3400, q: 0.8, a: body, grit: [34, 0.55], pan: 0.08 }, 0.42);
    m.hiss(0, 1.12, { f: seg([0, 5200], [0.2, 4100], [0.8, 4700], [1, 2600]), q: 1.7, a: body, grit: [120, 0.7], pan: -0.12 }, 0.9);
    m.hiss(0.02, 1.08, { f: seg([0, 700], [0.5, 460], [1, 800]), q: 1.4, a: body, grit: [27, 0.9] }, 0.8);
    for (let i = 0; i < 46; i++) m.bub(0.05 + m.rand() * 1, m.r(300, 1100), m.r(0.02, 0.1), { pan: m.r(-0.3, 0.3) });
    for (const t of [1.09, 1.15, 1.23]) m.hiss(t, 0.05, { f: 3300, q: 0.9, a: ad(0.1, 5), grit: [90, 0.8] }, t > 1.2 ? 0.35 : 0.6);
    m.filt("hp", 200, 0.7);
  }],
  foam: [1.15, {}, m => { // soft milk foam settling: a hush with thousands of tiny bubbles
    m.hiss(0, 0.95, { type: "lp", f: seg([0, 900], [0.35, 2600], [1, 700]), q: 0.6, a: bell(0.9), grit: [18, 0.4], pan: x => -0.3 + x * 0.6 }, 0.5);
    m.hiss(0.03, 0.8, { f: 520, q: 1, a: bell(1.2), grit: [22, 0.7] }, 0.9);
    for (let i = 0; i < 420; i++) { const x = m.rand() ** 0.8; m.bub(0.04 + x * 1.02, m.r(1500, 6500), (1 - x * 0.75) * m.r(0.03, 0.26), { pan: m.r(-0.7, 0.7) }); }
    for (let i = 0; i < 9; i++) m.bub(0.05 + m.rand() * 0.6, m.r(300, 620), m.r(0.04, 0.11), { pan: m.r(-0.3, 0.3), rise: 0.2 });
    m.filt("hp", 150, 0.7);
  }],
  spoonTap: [0.85, { mono: 1 }, m => {
    const f = m.r(1420, 1540);
    [[0.002, 1], [0.185, 0.62]].forEach(([t, g]) => {
      m.modes(t, [[f, 0.8, 0.42], [f * 1.003, 0.4, 0.36], [f * 2.71, 0.55, 0.34], [f * 4.26, 0.3, 0.2], [f * 6.1, 0.14, 0.1], [610, 0.7, 0.09], [1010, 0.4, 0.07], [290, 0.45, 0.06]], g, 0, 0.0005);
      m.hiss(t, 0.006, { type: "hp", f: 2400, a: dec(4) }, 0.4 * g);
    });
  }],
  ding: [2.9, {}, m => { // counter bell: plunger, then a bright hemisphere with slow beating
    const f = 2093;
    m.modes(0, [[640, 0.7, 0.03], [1500, 0.5, 0.02], [260, 0.6, 0.05]], 0.35, 0, 0.0008);
    const t = 0.016;
    m.modes(t, [[f, 1, 2.6], [f * 2.42, 0.4, 1.5], [f * 4.05, 0.16, 0.7], [f * 0.503, 0.13, 0.8]], 0.7, -0.22, 0.0007);
    m.modes(t, [[f * 1.0019, 0.85, 2.4], [f * 2.427, 0.36, 1.3], [f * 4.1, 0.13, 0.6], [f * 1.51, 0.07, 0.9]], 0.7, 0.22, 0.0007);
    m.hiss(t, 0.004, { type: "hp", f: 4000, a: dec(4) }, 0.25);
  }],
  stamp: [1.55, {}, m => {
    let t = 0.01; // thermal printer: seven quick feeds
    for (let i = 0; i < 7; i++) {
      const d = i % 3 === 2 ? 0.085 : 0.058, f = i % 2 ? 392 : 415;
      m.vox(t, d, { f, a: ad(0.12, 1.2), form: [[900, 2, 0.6], [2300, 3, 0.8], [4100, 3, 0.5]], breath: 0.3, tilt: 0.6, pan: -0.15 }, 0.85);
      m.hiss(t, d, { f: 3300, q: 1.4, a: ad(0.1, 1), grit: [210, 0.8], pan: -0.1 }, 0.55);
      t += d + 0.016;
    }
    m.hiss(t + 0.03, 0.11, { f: seg([0, 2400], [1, 6500]), q: 0.8, a: ad(0.6, 3), grit: [160, 0.9], pan: x => -0.4 + x * 0.8 }, 1.2); // tear
    const s = t + 0.3; // stamp: rubber, wood, table
    m.modes(s, [[92, 1, 0.2], [171, 0.85, 0.13], [318, 0.6, 0.08], [540, 0.42, 0.05], [1240, 0.3, 0.025]], 1.35, 0.05, 0.0016);
    m.hiss(s, 0.05, { type: "lp", f: seg([0, 2600], [1, 500]), a: dec(5) }, 0.9);
    m.modes(s + 0.17, [[720, 0.7, 0.03], [1650, 0.5, 0.02], [310, 0.4, 0.04]], 0.32, 0.12);
    m.hiss(s + 0.16, 0.03, { f: 1700, a: dec(4) }, 0.16);
  }],
  lid: [0.62, {}, m => {
    m.hiss(0, 0.09, { f: seg([0, 1400], [1, 2300]), q: 2.4, a: ad(0.7, 5), grit: [130, 0.9] }, 0.4);
    const snap = (t, g, pan, k) => { m.modes(t, [[430 * k, 0.7, 0.055], [940 * k, 1, 0.04], [1830 * k, 0.8, 0.028], [3150 * k, 0.55, 0.018], [5200 * k, 0.25, 0.01], [205, 0.7, 0.07]], g, pan, 0.0005); m.hiss(t, 0.008, { type: "hp", f: 1800, a: dec(4) }, g * 0.7); };
    snap(0.085, 1, -0.3, 1); snap(0.142, 0.5, 0.35, 1.16); snap(0.178, 0.42, 0.1, 1.08); snap(0.262, 0.9, 0.2, 0.86);
    m.modes(0.262, [[158, 0.9, 0.11], [282, 0.5, 0.08]], 0.7, 0, 0.0015);
  }],
  slide: [1.7, {}, m => { // pushed off along steel, left ear to far right
    const go = seg([0, 0], [0.05, 1], [0.3, 0.75], [0.75, 0.34], [1, 0]), pan = x => -0.25 + 1.1 * x ** 0.8;
    m.modes(0.004, [[190, 0.8, 0.07], [420, 0.6, 0.05], [880, 0.4, 0.04]], 0.55, -0.2, 0.001);
    m.hiss(0, 1.55, { f: seg([0, 1250], [0.3, 980], [1, 430]), q: 0.9, a: go, grit: [95, 0.7], pan }, 1);
    m.hiss(0, 1.5, { type: "hp", f: seg([0, 3600], [1, 6000]), a: x => go(x) * (1 - x), grit: [140, 0.8], pan }, 0.16);
    for (const [f, g] of [[312, 0.9], [741, 0.7], [1263, 0.5], [2210, 0.3]]) m.hiss(0.01, 1.62, { f, q: 38, a: x => go(x) * (1 - x * 0.4), grit: [60, 0.6], pan }, g * 2.4); // the counter sings
    m.hiss(0, 1.4, { type: "lp", f: 190, q: 0.9, a: go, grit: [38, 0.8], pan }, 0.9);
    m.filt("hp", 130, 0.7);
  }],
  sparkle: [2.3, {}, m => {
    const notes = [86, 90, 93, 95, 98, 102, 100, 105, 107, 110];
    let t = 0;
    notes.forEach((n, i) => { m.modes(t, chimeModes(mf(n), m.r(0.42, 0.7)), m.r(0.35, 0.8) * (1 - i * 0.055), m.r(-0.75, 0.75), 0.0022); t += m.r(0.03, 0.085); });
    m.hiss(0, 0.9, { type: "hp", f: 6500, a: bell(1.5), grit: [30, 0.6], pan: x => -0.6 + 1.2 * x }, 0.05);
  }],
  heartbeat: [0.85, { mono: 1 }, m => {
    const beat = (t, g, f) => { m.tone(t, 0.24, { f: x => f * (0.62 + 0.55 * Math.exp(-7 * x)), a: x => Math.min(1, x * 18) * Math.exp(-5.2 * x), h: [1, 0.8, 0.6, 0.4, 0.25, 0.12], drive: 1.4 }, g); m.modes(t + 0.004, [[196, 0.7, 0.09], [312, 0.8, 0.07], [470, 0.6, 0.05], [690, 0.25, 0.03]], g, 0, 0.004); m.hiss(t, 0.1, { type: "lp", f: 420, q: 0.8, a: ad(0.15, 5) }, 0.8 * g); };
    beat(0.01, 1, 78); beat(0.285, 0.74, 92);
  }],

  /* flowing textures, all seamless */
  rush: [4, { wrap: 1 }, m => {
    for (let i = 0; i < 2300; i++) { const u = m.rand() ** 1.15, f = 420 * 2 ** (u * 3.5); m.bub(m.rand() * 4, f, (420 / f) ** 0.62 * m.r(0.05, 1) ** 2, { pan: m.r(-0.55, 0.55), rise: 0.15 }); }
    for (const p of [-0.4, 0.4]) { m.hiss(0, 4, { f: 2300, q: 0.5, a: 1, grit: [55, 0.6], pan: p, fin: 0, out: 0 }, 0.34); m.hiss(0, 4, { f: 640, q: 0.7, a: 1, grit: [24, 0.7], pan: p, fin: 0, out: 0 }, 0.42); m.hiss(0, 4, { type: "hp", f: 4200, a: 1, grit: [80, 0.7], pan: p, fin: 0, out: 0 }, 0.16); }
  }],
  trickle: [4, { wrap: 1 }, m => {
    let t = 0;
    while (t < 4) { const f = m.r(380, 900) * (m.rand() < 0.4 ? m.r(1.5, 3.6) : 1); m.bub(t, f, m.r(0.15, 1) ** 1.6 * (500 / f) ** 0.4, { pan: m.r(-0.3, 0.3), rise: m.r(0.1, 0.35) }); t += m.r(0.004, 0.036); }
  }],
  boil: [4, { wrap: 1 }, m => {
    for (let i = 0; i < 272; i++) { const f = 190 * 2 ** (m.rand() ** 1.2 * 2.6); m.bub(m.rand() * 4, f, (190 / f) ** 0.5 * m.r(0.1, 1) ** 1.6, { pan: m.r(-0.6, 0.6), rise: m.r(0.12, 0.35) }); }
    for (let i = 0; i < 560; i++) m.bub(m.rand() * 4, m.r(1000, 3800), m.r(0.01, 0.12), { pan: m.r(-0.7, 0.7) });
  }],
  fizzy: [4, { wrap: 1 }, m => {
    for (let i = 0; i < 2600; i++) m.bub(m.rand() * 4, m.r(3200, 11000), m.r(0.1, 1) ** 3, { pan: m.r(-0.9, 0.9), tau: m.r(0.0006, 0.0022) });
    for (const p of [-0.6, 0.6]) m.hiss(0, 4, { type: "hp", f: 5200, a: 1, grit: [70, 0.5], pan: p, fin: 0, out: 0 }, 0.045);
  }],
  rain: [4, { wrap: 1 }, m => {
    for (const p of [-0.75, 0.75]) { m.hiss(0, 4, { f: 3600, q: 0.45, a: 1, grit: [160, 0.5], pan: p, fin: 0, out: 0 }, 0.2); m.hiss(0, 4, { f: 900, q: 0.6, a: 1, grit: [60, 0.5], pan: p, fin: 0, out: 0 }, 0.1); }
    for (let i = 0; i < 2700; i++) m.bub(m.rand() * 4, m.r(1400, 7500), m.r(0.05, 0.8) ** 2, { pan: m.r(-1, 1) });
    for (let i = 0; i < 48; i++) { const t = m.rand() * 4, p = m.r(-0.8, 0.8); m.hiss(t, 0.006, { f: 2600, a: dec(4), pan: p }, 0.7); m.bub(t + 0.004, m.r(600, 1500), m.r(0.2, 0.7), { pan: p, rise: 0.25 }); }
  }],

  /* instruments */
  ep: [3.6, { mono: 1 }, (m, v) => { // tine piano, three registers
    const f = mf([50, 62, 74][v]), { sr, L } = m, life = [1.7, 1.35, 1][v];
    for (let i = 0; i < L.length; i++) {
      const t = i / sr, p = TAU * f * t, x = Math.sin(p + (0.85 * Math.exp(-t / 0.7) + 0.12) * Math.sin(p)) * Math.exp(-t / life) + 0.07 * Math.sin(p * 7.03) * Math.exp(-t / 0.16) + 0.02 * Math.sin(p * 16.1) * Math.exp(-t / 0.05);
      L[i] = (Math.tanh(1.3 * x + 0.3) - 0.2913) * Math.min(1, t / 0.004);
    }
    m.hiss(0, 0.012, { type: "lp", f: 900, a: dec(4) }, 0.12);
    m.amp(x => (x > 0.8 ? (1 - x) * 5 : 1));
  }],
  ranat: [0.75, { mono: 1 }, (m, v) => { // Thai xylophone: rosewood bar, padded mallet
    const f = mf([72, 84][v]);
    m.modes(0, [[f, 1, 0.52], [f * 2.93, 0.34, 0.16], [f * 5.6, 0.16, 0.07], [f * 9.1, 0.05, 0.03], [f * 0.5, 0.1, 0.12]], 1, 0, 0.0013);
    m.hiss(0, 0.009, { f: 1500, q: 0.7, a: dec(4) }, 0.25);
  }],
  khim: [2.2, {}, (m, v) => { // hammered dulcimer: paired strings, thin bamboo beater
    const f = mf([69, 81][v]);
    m.pluck(0, f * 1.0013, { t60: 1.9, bright: 0.72, pos: 0.11, damp: 0.24, pan: -0.25 }, 0.6);
    m.pluck(0.0007, f * 0.9987, { t60: 1.8, bright: 0.72, pos: 0.12, damp: 0.24, pan: 0.25 }, 0.6);
    m.modes(0, [[f * 1.5, 0.05, 0.03], [2400, 0.1, 0.015]], 1);
    m.amp(x => (x > 0.75 ? (1 - x) * 4 : 1));
  }],
  harp: [2.6, { mono: 1 }, (m, v) => {
    m.pluck(0, mf([50, 62, 74, 86][v]), { t60: [3.4, 2.8, 2.1, 1.5][v], bright: 0.36, pos: 0.38, damp: 0.42 }, 1);
    m.amp(x => (x > 0.7 ? (1 - x) / 0.3 : 1)); m.filt("lp", 5200, 0.6);
  }],
  pizz: [0.6, { mono: 1 }, (m, v) => {
    const f = mf([50, 62][v]);
    m.pluck(0, f, { t60: 0.42, bright: 0.4, pos: 0.2, damp: 0.5 }, 1); m.modes(0, [[f * 0.99, 0.5, 0.16], [210, 0.3, 0.05], [430, 0.2, 0.04]], 0.5);
    m.amp(x => (x > 0.6 ? (1 - x) * 2.5 : 1));
  }],
  chime: [2.4, {}, m => { const f = mf(86), a = chimeModes(f); m.modes(0, a.filter((x, i) => i % 2 === 0), 0.8, -0.2, 0.0018); m.modes(0, a.filter((x, i) => i % 2), 0.9, 0.3, 0.0018); }],
  glass: [1.6, {}, m => { const f = mf(88); m.modes(0, [[f, 1, 1.2], [f * 1.004, 0.5, 1.1]], 1, -0.2, 0.02); m.modes(0, [[f * 2.32, 0.25, 0.6], [f * 4.25, 0.1, 0.25]], 1, 0.3, 0.006); }],
  tuba: [0.55, { mono: 1 }, m => {
    const f = mf(38);
    m.vox(0, 0.52, { f: x => f * (1 - 0.06 * Math.exp(-14 * x)), a: seg([0, 0], [0.09, 1], [0.3, 0.8], [0.65, 0.6], [1, 0]), form: [[150, 1, 1], [290, 1.6, 0.9], [560, 2, 0.4], [950, 2, 0.1]], breath: 0.06, tilt: 0.2, jit: 0.004 }, 1);
  }],
  fbass: [0.6, { mono: 1 }, m => { // funk bass with a talking filter
    const f = mf(38), { sr, L } = m; let l = 0, b = 0;
    for (let i = 0; i < L.length; i++) {
      const t = i / sr, p = (f * t) % 1, s = 2 * p - 1 + 0.6 * (p < 0.5 ? 1 : -1), c = Math.min(0.3, (TAU * (160 + 1500 * Math.exp(-t / 0.075))) / sr);
      for (let k = 0; k < 2; k++) { const h = s - l - 0.55 * b; b += c * 0.5 * h * 1; l += c * 0.5 * b; }
      L[i] = Math.tanh(1.4 * l) * Math.exp(-t / 0.24) * Math.min(1, t / 0.003);
    }
    m.modes(0, [[f, 0.6, 0.6], [f * 2, 0.35, 0.4]], 0.6);
    m.amp(x => (x > 0.7 ? (1 - x) / 0.3 : 1));
  }],
  rbass: [1.5, { mono: 1 }, m => { const f = mf(38); m.modes(0, [[f, 1, 1.9], [f * 2, 0.5, 1.2], [f * 3, 0.24, 0.8], [f * 4, 0.1, 0.4]], 1, 0, 0.012); m.amp(x => (x > 0.6 ? (1 - x) / 0.4 : 1)); m.drive(1.2); }],
  ens: [4, { wrap: 1 }, m => { ensemble(m, [[218.8, 0], [220.2, 0], [221, 0], [219.2, 1], [220, 1], [221.4, 1]], [0.4, 1.6], 4); m.filt("lp", 9000, 0.6); }],
  horn: [4, { wrap: 1 }, m => { ensemble(m, [[219.6, 0], [220.2, 0], [220, 1], [220.6, 1]], [4.6, 5.4], 5); m.formants([[480, 1.1, 0.5], [1250, 1.4, 1], [2600, 1.6, 0.9]], 0.8); }],
  choirL: [4, { wrap: 1 }, m => { ensemble(m, [[108.8, 0], [110, 0], [111, 0], [109.2, 1], [110.4, 1], [111.4, 1]], [4.2, 5.6], 22); m.formants([[430, 4.5, 1], [760, 6, 0.75], [2350, 11, 0.2], [2900, 12, 0.12]], 0.05); }],
  choirH: [4, { wrap: 1 }, m => { ensemble(m, [[327.4, 0], [329.6, 0], [331, 0], [328.4, 1], [330.2, 1], [332, 1]], [4.8, 6.2], 24); m.formants([[720, 5, 1], [1180, 7, 0.7], [2750, 13, 0.3], [3600, 14, 0.16]], 0.05); }],

  /* drums and hits */
  kick: [0.42, { mono: 1 }, m => { m.tone(0, 0.4, { f: x => 46 + 105 * Math.exp(-16 * x), a: x => Math.exp(-4.4 * x), h: [1, 0.25, 0.08], drive: 1.7, fin: 0.0015 }, 1); m.hiss(0, 0.006, { f: 3000, a: dec(4) }, 0.35); }],
  thud: [0.4, { mono: 1 }, m => { m.tone(0, 0.36, { f: x => 58 + 38 * Math.exp(-10 * x), a: x => Math.exp(-6 * x), h: [1, 0.4, 0.15], fin: 0.006 }, 1); m.hiss(0, 0.05, { type: "lp", f: 420, a: dec(4), fin: 0.004 }, 0.35); }],
  clap: [0.42, {}, m => { for (const [t, g, p] of [[0, 0.6, -0.3], [0.011, 0.7, 0.3], [0.024, 1, 0]]) m.hiss(t, 0.02, { f: 1350, q: 0.9, a: dec(4), pan: p }, g); m.hiss(0.026, 0.34, { f: 1250, q: 0.8, a: dec(6) }, 0.75); m.hiss(0.026, 0.16, { type: "hp", f: 3500, a: dec(6) }, 0.22); }],
  hat: [0.09, { mono: 1 }, m => { m.hiss(0, 0.075, { type: "hp", f: 7200, a: dec(6), poles: 2 }, 1); m.modes(0, [[6240, 0.3, 0.04], [8120, 0.3, 0.05], [9730, 0.2, 0.03]], 0.5); }],
  ohat: [0.34, { mono: 1 }, m => { m.hiss(0, 0.32, { type: "hp", f: 6600, a: dec(4.5), poles: 2 }, 1); m.modes(0, [[5480, 0.3, 0.25], [6240, 0.3, 0.22], [8120, 0.3, 0.2]], 0.4); }],
  chick: [0.12, { mono: 1 }, m => { for (const n of [62, 65, 69, 72]) m.pluck(m.r(0, 0.006), mf(n), { t60: 0.07, bright: 0.85, pos: 0.1, damp: 0.3 }, 0.4); m.filt("hp", 700, 0.7); m.amp(x => (1 - x) ** 1.5); }],
  brush: [0.46, {}, (m, v) => { if (v % 2) m.hiss(0, 0.07, { f: 2900, q: 0.6, a: ad(0.08, 5), grit: [140, 0.5], fin: 0.003 }, 1); else m.hiss(0, 0.42, { f: seg([0, 1900], [0.5, 3300], [1, 2200]), q: 0.7, a: bell(1.4), grit: [90, 0.55], pan: x => -0.35 + 0.7 * x }, 0.8); }],
  tick: [0.12, { mono: 1 }, m => { m.modes(0, [[1180, 0.8, 0.04], [2650, 0.6, 0.025], [4300, 0.3, 0.015], [520, 0.4, 0.03]], 1, 0, 0.0005); }],
  timp: [2, { mono: 1 }, m => { const f = 73.4; m.modes(0, [[f, 1, 1.6], [f * 1.5, 0.75, 1.3], [f * 1.99, 0.5, 1], [f * 2.44, 0.3, 0.7], [f * 2.9, 0.2, 0.5]], 1, 0, 0.003); m.hiss(0, 0.05, { type: "lp", f: 700, a: dec(4) }, 0.7); }],
  boom: [3.2, {}, m => {
    m.tone(0, 3, { f: x => 31 + 62 * Math.exp(-9 * x), a: x => Math.min(1, x * 160) * Math.exp(-4.6 * x), h: [1, 0.5, 0.25, 0.12], drive: 1.5 }, 0.95);
    for (const p of [-0.5, 0.5]) { m.hiss(0, 2.8, { type: "lp", f: x => 130 + 3600 * Math.exp(-16 * x), q: 0.7, a: x => Math.exp(-5.5 * x), pan: p, grit: [26, 0.4] }, 0.85); m.hiss(0, 0.12, { f: 1900, q: 0.5, a: dec(5), pan: p }, 0.4); }
  }],
  cymbal: [3, {}, m => {
    for (const p of [-0.6, 0.6]) {
      const l = []; for (let i = 0; i < 16; i++) l.push([m.r(2300, 10500), m.r(0.1, 0.5), m.r(1.2, 2.6)]);
      m.modes(0, l, 0.12, p, 0.01);
      m.hiss(0, 2.95, { type: "hp", f: seg([0, 3200], [1, 5200]), a: x => Math.exp(-4.4 * x), pan: p, grit: [45, 0.3], fin: 0.004 }, 0.42);
    }
  }],

  /* reaction set pieces */
  cauldron: [5.4, {}, m => {
    let t = 0;
    while (t < 5) { // fat slow bubbles that break the surface
      const f = m.r(105, 250), p = m.r(-0.6, 0.6), g = m.r(0.45, 1) * seg([0, 0.9], [3.6, 1], [5.4, 0.15])(t);
      m.bub(t, f, g, { pan: p, rise: m.r(0.28, 0.5), tau: m.r(0.045, 0.085), drive: 1.6 });
      m.hiss(t + 0.05, 0.05, { f: f * 5, q: 1.2, a: dec(5), pan: p }, 0.22 * g);
      if (m.rand() < 0.6) m.bub(t + m.r(0.05, 0.1), f * m.r(1.8, 3), 0.5 * g, { pan: p, rise: 0.3 });
      t += m.r(0.05, 0.3);
    }
    for (let i = 0; i < 240; i++) { const x = m.rand() * 4.8; m.bub(x, m.r(350, 1500), m.r(0.03, 0.2) * (1 - x / 6), { pan: m.r(-0.8, 0.8), rise: 0.2 }); }
  }],
  laugh: [1.75, { mono: 1 }, m => { // mwa-ha-ha-ha
    [[0, 0.27, 128], [0.31, 0.17, 196], [0.52, 0.17, 178], [0.73, 0.17, 160], [0.94, 0.19, 140], [1.18, 0.5, 118]].forEach(([t, d, f], i) =>
      m.vox(t, d, { f: x => f * (1.08 - 0.2 * x), a: i ? ad(0.18, 2.6) : seg([0, 0], [0.3, 0.5], [0.8, 1], [1, 0]), form: i ? [[620, 4, 1], [1010, 5, 0.85], [2250, 8, 0.4], [3000, 8, 0.2]] : [[330, 4, 1], [720, 4, 0.5], [2100, 8, 0.1]], breath: i ? x => 0.55 * Math.exp(-9 * x) + 0.05 : 0.03, sub: 0.22, jit: 0.02, tilt: 0.4 }, 0.9 - i * 0.06));
  }],
  coins: [3.6, {}, m => {
    for (let i = 0; i < 52; i++) {
      const x = m.rand() ** 1.25; let t = x * 2.7, g = m.r(0.25, 1) * (1 - x * 0.5), gap = m.r(0.06, 0.12); const c = coinModes(m), p = m.r(-0.85, 0.85);
      for (let b = 0; b < 1 + m.rand() * 3; b++) { m.modes(t, c, g, p, 0.0004); m.hiss(t, 0.003, { type: "hp", f: 5000, a: dec(3), pan: p }, 0.2 * g); t += gap; gap *= 0.7; g *= 0.5; }
    }
  }],
  birds: [4.2, {}, m => { let t = 0; const at = [-0.7, 0.6, 0.15, -0.35, 0.85]; for (let i = 0; i < 9; i++) { birdCall(m, t, at[i % 5], m.r(0.35, 0.9)); t += m.r(0.22, 0.62); } }],
  thunder: [6, {}, m => {
    let t = 0; // the crack: a ragged string of shock fronts, then the sky rolls
    for (let i = 0; i < 15; i++) { const g = (i < 3 ? 1.6 : 1) * Math.exp(-t * 6) * m.r(0.5, 1), p = m.r(-0.6, 0.6); m.hiss(t, m.r(0.025, 0.08), { type: "hp", f: m.r(700, 2200), a: dec(5), pan: p, fin: 0.0004 }, 2.1 * g); m.hiss(t, 0.15, { type: "lp", f: 900, a: dec(5), pan: p }, 1.2 * g); t += m.r(0.006, 0.055); }
    m.tone(0.012, 1.1, { f: x => 38 + 60 * Math.exp(-9 * x), a: dec(4.5), h: [1, 0.6, 0.35, 0.2], drive: 1.5 }, 0.5);
    let r = 0.16;
    while (r < 4.6) { const d = m.r(0.5, 1.4), g = Math.exp(-r * 0.38) * m.r(0.4, 1), p = m.r(-0.8, 0.8); m.hiss(r, d, { type: "lp", f: x => (190 + 900 * Math.exp(-r * 0.9)) * (1 - 0.45 * x), q: 0.7, a: ad(m.r(0.06, 0.3), 3.6), pan: p, grit: [17, 0.6], fin: 0.01 }, 3.1 * g); r += m.r(0.11, 0.36); }
    m.each(d => { let p = 0; for (let i = 0; i < d.length; i++) p = Math.max(p, Math.abs(d[i])); for (let i = 0; i < d.length; i++) d[i] /= p; });
    m.drive(2.6); m.amp(x => (x > 0.7 ? ((1 - x) / 0.3) ** 1.5 : 1));
  }],
  crystals: [4.4, {}, m => { // ice creeping over glass: ticks that rush, thin and climb
    for (let i = 0; i < 520; i++) { const x = m.rand() ** 0.75, t = x * 4, f = m.r(2100, 5200) * (1 + x * 0.9); m.modes(t, [[f, 1, m.r(0.012, 0.05)], [f * 1.72, 0.5, 0.015]], m.r(0.05, 1) ** 2.6 * bell(0.55)(x * 0.97 + 0.03) * 0.8, m.r(-0.95, 0.95), 0.0003); }
    for (let i = 0; i < 7; i++) { const t = 0.05 + i * m.r(0.3, 0.5); if (t > 3.4) break; const p = m.r(-0.7, 0.7); m.hiss(t, 0.05, { f: m.r(1700, 3000), q: 1.2, a: dec(6), pan: p, grit: [300, 0.9] }, 0.6); m.modes(t, [[m.r(500, 800), 0.6, 0.06], [m.r(1100, 1500), 0.8, 0.05]], 0.3, p); }
  }],
  door: [1.6, { mono: 1 }, m => { creak(m, 0, 1.15, seg([0, 28], [0.25, 74], [0.6, 128], [0.85, 90], [1, 40]), 0.8); creak(m, 1.22, 0.3, seg([0, 90], [1, 44]), 0.5); }],
  whisper: [2.6, {}, m => { // close to one ear, then the other; no words
    const V = [[520, 1650], [340, 2250], [720, 1250], [330, 950], [470, 1950], [600, 1050]]; let t = 0.02, side = -0.75;
    for (let i = 0; i < 10; i++) {
      const [a, b] = V[(m.rand() * 6) | 0], d = m.r(0.12, 0.26);
      if (m.rand() < 0.6) { m.hiss(t, 0.08, { f: m.r(4200, 6400), q: 1.4, a: bell(), pan: side }, 0.42); t += 0.055; }
      m.hiss(t, d, { f: x => a * (1 - 0.15 * x), q: 5, a: bell(0.8), pan: side }, 1.1); m.hiss(t, d, { f: x => b * (1 + 0.1 * x), q: 7, a: bell(0.8), pan: side }, 1); m.hiss(t, d, { f: 3300, q: 4, a: bell(), pan: side }, 0.35);
      t += d + m.r(0.0, 0.07); if (i === 4) { side = 0.75; t += 0.16; } if (t > 2.3) break;
    }
  }],
  squeak: [0.42, { mono: 1 }, (m, v) => { // rubber duck: out-breath, small in-breath
    const f = m.r(820, 930);
    m.vox(0, 0.2, { f: x => f * (0.82 + 0.62 * Math.sin(Math.PI * Math.min(1, x * 1.05 + 0.08)) ** 0.8), a: ad(0.12, 1.5), form: [[1300, 2, 0.8], [2700, 3, 0.8], [4300, 3, 0.35]], breath: 0.35, tilt: 0.7, jit: 0.02 }, 1);
    if (v % 2 === 0) m.vox(0.235, 0.15, { f: x => f * (0.95 - 0.3 * x), a: bell(0.7), form: [[1100, 2, 0.8], [2300, 3, 0.6]], breath: 0.6, tilt: 0.6, jit: 0.03 }, 0.5);
  }],
  quack: [0.3, { mono: 1 }, m => { const f = m.r(225, 260), d = m.r(0.17, 0.23); m.vox(0, d, { f: x => f * (1.12 - 0.42 * x), a: seg([0, 0], [0.07, 1], [0.6, 0.8], [1, 0]), form: [[780, 3, 0.45], [1280, 5, 1], [2150, 6, 0.85], [3300, 7, 0.4]], breath: 0.22, sub: 0.38, jit: 0.035, tilt: 0.85 }, 1); }],
  splash: [1.3, {}, m => {
    for (const p of [-0.5, 0.5]) { m.hiss(0, 0.5, { f: seg([0, 900], [0.15, 2400], [1, 1300]), q: 0.5, a: ad(0.06, 6), grit: [80, 0.6], pan: p }, 0.8); m.hiss(0, 0.22, { type: "lp", f: 480, a: ad(0.1, 4), pan: p }, 1); }
    for (let i = 0; i < 90; i++) { const x = m.rand() ** 1.8; m.bub(0.04 + x * 1.05, m.r(350, 2600), (1 - x) * m.r(0.1, 0.6), { pan: m.r(-0.9, 0.9), rise: 0.22 }); }
  }],
  lava: [0.7, { mono: 1 }, m => { const f = m.r(72, 125); m.bub(0.01, f, 0.8, { rise: 0.2, tau: m.r(0.06, 0.1), drive: 2.4 }); m.hiss(0, 0.2, { type: "lp", f: seg([0, f * 5], [0.4, f * 11], [1, f * 4]), q: 1.6, a: ad(0.25, 4), grit: [52, 0.85] }, 1.3); for (let i = 0; i < 5; i++) m.bub(0.09 + m.rand() * 0.22, f * m.r(2, 6), m.r(0.08, 0.3), { rise: 0.2 }); }],
  rocks: [2.8, {}, m => { for (let i = 0; i < 34; i++) { const x = m.rand() ** 1.4, f = m.r(140, 520), p = m.r(-0.9, 0.9), g = (1 - x * 0.7) * m.r(0.2, 1); m.modes(x * 2.5, [[f, 1, 0.07], [f * 2.3, 0.6, 0.04], [f * 4.4, 0.35, 0.02]], g, p, 0.0009); m.hiss(x * 2.5, 0.02, { f: f * 7, a: dec(5), pan: p }, 0.5 * g); } }],
  embers: [4, { wrap: 1 }, m => { for (let i = 0; i < 90; i++) { const p = m.r(-0.9, 0.9), t = m.rand() * 4; m.hiss(t, m.r(0.002, 0.009), { f: m.r(1300, 5200), q: 0.8, a: dec(4), pan: p }, m.r(0.1, 1) ** 2); } }],
  whale: [3.2, { mono: 1 }, m => m.tone(0, 3.1, { f: seg([0, 196], [0.3, 262], [0.55, 247], [1, 165]), a: bell(1.3), h: [1, 0.22, 0.1, 0.03], vib: [3.1, 0.012, 1.2] }, 1)],
  theremin: [4.6, { mono: 1 }, m => m.tone(0, 4.5, { f: seg([0, 294], [0.07, 440], [0.26, 446], [0.36, 659], [0.56, 652], [0.68, 622], [0.8, 440], [1, 277]), a: seg([0, 0], [0.09, 0.8], [0.4, 1], [0.7, 0.8], [1, 0]), h: [1, 0.3, 0.13, 0.05, 0.02], vib: [5.7, 0.021, 0.9] }, 1)],
  comet: [1.6, {}, m => { m.hiss(0, 1.5, { f: seg([0, 7500], [1, 1500]), q: 3, a: ad(0.25, 4), pan: x => 0.9 - 1.8 * x }, 1); }],
};
/* variants worth recording more than once */
const regs = n => (NOTES[n] ? NOTES[n].length : TAKES[n] || 1);
const TAKES = { tap: 4, pick: 3, clink: 6, wet: 5, ice: 4, plop: 9, squeeze: 2, whip: 2, foam: 2, spoonTap: 2, lid: 2, squeak: 2, quack: 3, lava: 3, brush: 4, tick: 1, sparkle: 2 };
const NOTES = { ep: [50, 62, 74], ranat: [72, 84], khim: [69, 81], harp: [50, 62, 74, 86], pizz: [50, 62], chime: [86], glass: [88], tuba: [38], fbass: [38], rbass: [38] };
const record = (name, i, sr, lib) => { const [dur, o, fn] = MAKE[name], m = new Mix(sr, dur, seeded(hash(name) + i * 7919), o); fn(m, i, lib); return m.finish(); };
const BASE = { ens: 220, horn: 220, choirL: 110, choirH: 329.6 };

const REACTIONS = ["poison", "galaxy", "blackhole", "volcano", "gold", "bloom", "storm", "frost", "zerog", "duck", "ghost", "disco", "fireworks", "whale", "ufo"];

/* ------------------------------------------------------------------ one-shots
 * [level dB, seconds, {room, hall, jit, prio, duck}, live graph?] ; no graph = play a take of the same name */
const SHOT = {
  tap: [-14, 0.3, { room: 0.1, jit: 0.03, prio: 0 }],
  pick: [-11, 0.34, { room: 0.1, jit: 0.04, prio: 0 }],
  ice: [-6, 1.6, { room: 0.12, jit: 0.04 }],
  plop: [-8, 0.55, { room: 0.12, jit: 0.07 }],
  squeeze: [-13, 0.95, { room: 0.08, jit: 0.05 }],
  whip: [-14, 1.35, { room: 0.1, jit: 0.04 }],
  foam: [-15, 1.15, { room: 0.1, jit: 0.04 }],
  spoonTap: [-11, 0.85, { room: 0.16, jit: 0.02 }],
  ding: [-15, 2.9, { room: 0.2, hall: 0.12 }],
  stamp: [-8, 1.55, { room: 0.12 }],
  lid: [-6, 0.62, { room: 0.12, jit: 0.03 }],
  slide: [-12, 1.7, { room: 0.22 }],
  sparkle: [-16, 2.3, { hall: 0.4 }],
  heartbeat: [-6, 0.85, { room: 0.1 }],

  reveal: [-9, 4.2, { hall: 0.3, prio: 2, duck: 2.4 }, (E, v, t) => {
    E.hit(v.in, "boom", t, { g: 0.5 });
    E.hit(v.in, "timp", t, { g: 0.26 });
    E.hit(v.in, "cymbal", t, { g: 0.16 });
    [[38, 0.3], [45, 0.26], [50, 0.24], [54, 0.2], [57, 0.2], [61, 0.17], [64, 0.15]].forEach(([n, g], i) => E.pad(v.in, "ens", t, 3.7, n, { g: g * 1.4, a: 0.035, r: 2.3, f: [mf(n) * 3, Math.min(9000, mf(n) * 18), mf(n) * 3.4], fa: 0.09, pan: (i % 2 ? 1 : -1) * 0.12 * i }));
    [[62, 0.16], [66, 0.14], [69, 0.13], [73, 0.1]].forEach(([n, g], i) => E.pad(v.in, "choirH", t + 0.02, 3.5, n, { g, a: 0.12, r: 2, pan: i % 2 ? 0.4 : -0.4 }));
    [74, 81, 85, 88, 93].forEach((n, i) => E.note(v.wet, "chime", t + 0.05 + i * 0.075, n, { g: 0.42, pan: i % 2 ? 0.6 : -0.6 }));
  }],

  "fx-fireworks": [-9, 6.4, { hall: 0.34, prio: 2, duck: 5 }, (E, v, t) => {
    [[0.72, -0.5, 1.15], [1.1, 0.55, 1.3], [1.5, 0, 0.8], [2.2, -0.65, 1.2], [2.7, 0.6, 1.05], [3.6, -0.2, 1.25]].forEach(([d, p, r], i) => { E.hit(v.in, "comet", t + d - 0.55, { g: 0.12, rate: 1.7, dur: 0.5, rel: 0.1, pan: p }); E.hit(v.in, "boom", t + d, { g: i === 2 ? 0.75 : 0.42, rate: r, pan: p }); E.hit(v.wet, "embers", t + d + 0.06, { g: 0.55, off: i * 0.5, dur: 0.9, rel: 0.7, rate: 1.3, pan: p }); });
    const s = t + 1.5; [38, 50, 57, 62, 66, 69, 74].forEach((n, i) => { const f = mf(n); E.pad(v.in, "horn", s, 3.8, n, { g: i ? 0.17 : 0.25, a: 0.04, r: 1.5, f: [f * 1.6, Math.min(12000, f * 16), f * 6], fa: 0.9, pan: (i % 2 ? 1 : -1) * 0.12 * i }); });
    [57, 62, 66, 69].forEach((n, i) => E.pad(v.in, "choirH", s + 0.1, 3.9, n, { g: 0.13, a: 0.4, r: 1.8, pan: -0.6 + i * 0.4 }));
    [74, 78, 81, 86, 90, 93, 98].forEach((n, i) => E.note(v.wet, "chime", s + 0.45 + i * 0.09, n, { g: 0.16, pan: -0.6 + i * 0.2 }));
  }],
  "fx-whale": [-11, 6.6, { hall: 0.42, prio: 2, duck: 5 }, (E, v, t) => {
    E.hit(v.in, "boil", t, { g: 0.3, dur: 1, rel: 0.4 }); E.hit(v.in, "boom", t + 1, { g: 0.55, rate: 0.7 }); E.hit(v.in, "splash", t + 1.02, { g: 0.95, rate: 0.72 }); E.hit(v.in, "splash", t + 1.35, { g: 0.4, rate: 1.1, pan: 0.4 });
    E.hit(v.in, "whale", t + 1.5, { g: 0.62, rate: 0.75, pan: -0.3 }); E.hit(v.wet, "whale", t + 3.5, { g: 0.6, rate: 1, pan: 0.35 });
    [[26, 0.34], [38, 0.3], [45, 0.24], [52, 0.2], [57, 0.18], [61, 0.14], [64, 0.13]].forEach(([n, g], i) => E.pad(v.in, "ens", t + 0.9 + i * 0.05, 4.8, n, { g, a: 1, r: 2, f: [220, 1500, 300], fa: 1.6, det: i % 2 ? 7 : -7, pan: (i % 2 ? 1 : -1) * 0.1 * i }));
    [69, 73, 76, 81, 85, 88].forEach((n, i) => E.note(v.wet, "harp", t + 1.25 + i * 0.1, n, { g: 0.2, pan: -0.5 + i * 0.2 }));
  }],
  "fx-spout": [-15, 1.8, { hall: 0.4 }, (E, v, t) => { E.hit(v.in, "splash", t, { g: 0.35, rate: 1.7 }); E.hit(v.wet, "whale", t + 0.1, { g: 0.3, rate: 1.335 }); }],
  "fx-ufo": [-11, 7, { hall: 0.26, prio: 2, duck: 5.4 }, (E, v, t) => {
    E.hit(v.in, "theremin", t, { g: 0.5, rate: 1.5, pan: -0.5 }); E.hit(v.wet, "theremin", t + 0.05, { g: 0.3, rate: 1.51 });
    [50, 56, 59, 63].forEach((n, i) => E.pad(v.in, "ens", t + 0.1, 2.2, n, { g: 0.13, a: 0.5, r: 0.8, f: [400, 2400, 500], fa: 1, trem: 11 + i, pan: -0.5 + i * 0.33 }));
    E.hit(v.in, "thud", t + 1.62, { g: 0.6, rate: 0.8 }); [62, 69, 74, 81].forEach((n, i) => E.note(v.wet, "glass", t + 1.64 + i * 0.05, n, { g: 0.26, pan: -0.4 + i * 0.26 }));
    [50, 51, 53, 54, 56, 57].forEach((n, i) => E.note(v.in, "pizz", t + 1.95 + i * 0.12, n, { g: 0.44, pan: -0.3 + i * 0.12 })); E.hit(v.in, "plop", t + 2.66, { g: 0.7, rate: 0.8 });
    for (let i = 0; i < 9; i++) E.hit(v.in, "squeeze", t + 3 + i * 0.3, { g: 0.30, rate: 0.62 + (i % 3) * 0.06, dur: 0.24, rel: 0.06, i: i % 2 }); E.hit(v.in, "trickle", t + 2.95, { g: 0.32, rate: 1.7, dur: 2.7, rel: 0.4 });
    E.hit(v.in, "laugh", t + 5.4, { g: 0.42, rate: 2.05, pan: 0.2 });
  }],

  "fx-poison": [-8, 5.8, { hall: 0.2, prio: 2, duck: 4.6 }, (E, v, t) => {
    E.hit(v.in, "cauldron", t, { g: 0.62 });
    [[38, -11, 0.42], [38, 10, 0.42], [44, 4, 0.3], [45, -16, 0.26], [50, 7, 0.2]].forEach(([n, c, g], i) => E.pad(v.in, "choirL", t + 0.05 * i, 5.2, n, { g, det: c, a: 1, r: 1.7, f: [500, 2600, 700], fa: 1.9, pan: [-0.6, 0.6, -0.2, 0.3, 0][i], bend: [3.1, 2, -110] }));
    [50, 53, 56, 59, 62, 65, 68, 71].forEach((n, i) => E.note(v.in, "pizz", t + 1.05 + i * 0.078, n, { g: 0.5 + i * 0.05, pan: -0.5 + i * 0.14 })); // villain tiptoe
    const s = t + 1.72;
    [38, 44, 47, 53, 56].forEach((n, i) => E.pad(v.in, "ens", s, 0.95, n, { g: 0.2, a: 0.02, r: 0.6, f: [300, 2600, 500], fa: 0.05, pan: -0.4 + i * 0.2, trem: 13 }));
    E.hit(v.in, "timp", s, { g: 0.6 });
    E.hit(v.in, "laugh", t + 2.5, { g: 0.95, rate: 0.94 }); E.hit(v.wet, "laugh", t + 2.52, { g: 0.6, rate: 0.9 });
  }],

  "fx-galaxy": [-8, 6, { hall: 0.45, prio: 2, duck: 5 }, (E, v, t) => {
    [[38, 0.3], [45, 0.24], [57, 0.2], [62, 0.17], [66, 0.15], [68, 0.09], [73, 0.12]].forEach(([n, g], i) => E.pad(v.in, "ens", t + i * 0.09, 5.2, n, { g, a: 1, r: 2.6, f: [500, 8000, 1100], fa: 2, pan: (i % 2 ? 1 : -1) * Math.min(0.8, 0.2 + i * 0.1) }));
    [[57, 0.14], [64, 0.13], [69, 0.1]].forEach(([n, g], i) => E.pad(v.in, "choirH", t + 0.4, 4.8, n, { g, a: 1.6, r: 2.2, pan: [-0.5, 0.5, 0][i] }));
    const sc = [74, 78, 80, 81, 85, 86, 88, 90, 93, 97, 98, 102]; let c = t + 0.15;
    for (let i = 0; i < 17; i++) { E.note(i % 3 ? v.wet : v.in, "chime", c, sc[Math.min(11, Math.floor(i * 0.4 + E.rnd() * 5))], { g: E.r(0.2, 0.52), pan: E.r(-0.95, 0.95) }); c += E.r(0.1, 0.34); }
    E.hit(v.in, "comet", t + 1.5, { g: 0.17 }); E.hit(v.in, "comet", t + 2.9, { g: 0.12, rate: 0.9 });
  }],

  "fx-blackhole": [-10, 6, { hall: 0.14, prio: 2, duck: 5 }, (E, v, t) => {
    const T = 2.25, end = t + T; // everything leans in ...
    const suck = E.gain(v.in, 0), lp = E.filter(suck, "lowpass", 700, 1.5);
    E.curve(suck.gain, t, T, x => (x > 0.985 ? (1 - x) / 0.015 : 0.03 + 0.97 * x ** 2.6));
    lp.frequency.setValueAtTime(400, t); lp.frequency.exponentialRampToValueAtTime(11000, end - 0.03);
    E.hit(lp, "pink", t, { g: 1.1, loop: 1, dur: T, rate: 0.7, slide: [T, 1.9] });
    E.hit(lp, "cymbal", end - 3, { g: 0.6, rev: 1 });
    [38, 50, 57, 58, 64].forEach((n, i) => E.pad(lp, "ens", t, T, n, { g: 0.26, a: 0.05, r: 0.02, f: [6000, 6000, 6000], bend: [0, T, i % 2 ? 700 : -900], pan: -0.8 + i * 0.4 }));
    let c = t + 0.25, gap = 0.3;
    for (let i = 0; i < 17 && c < end - 0.12; i++) { E.hit(suck, "clink", c, { g: 0.55, rev: 1, rate: E.r(0.7, 1.4), pan: (i % 2 ? 1 : -1) * (1 - i / 17) }); c += gap; gap *= 0.85; }
    const d = end + 0.13; // ... a breath of nothing, then the floor goes
    E.sweep(v.in, d, 3.2, [[0, 128], [0.35, 62], [3.2, 27]], { g: 0.8, a: 0.012, h: [1, 0.6, 0.42, 0.32, 0.22, 0.14], k: 1.4 });
    E.hit(v.in, "boom", d, { g: 0.55, rate: 0.7 });
    E.pad(v.in, "choirL", d, 3.1, 33, { g: 0.32, a: 0.3, r: 2, f: [900, 500, 160], fa: 0.4, bend: [0, 3, -500] });
    E.sweep(v.wet, d + 0.05, 2.6, [[0, 1500], [2.6, 190]], { g: 0.05, a: 0.4, h: [1] });
  }],

  "fx-volcano": [-9, 6, { hall: 0.16, prio: 2, duck: 5 }, (E, v, t) => {
    const b = t + 1.3, rum = E.gain(v.in, 0), lp = E.filter(rum, "lowpass", 130, 1.1);
    E.curve(rum.gain, t, 5.6, x => (x < 0.232 ? 0.25 + 3 * x : Math.exp(-(x - 0.232) * 4.2)) * (0.72 + 0.28 * Math.sin(x * 61) * Math.sin(x * 23)) * Math.min(1, x * 30) * Math.min(1, (1 - x) * 8));
    lp.frequency.setValueAtTime(110, t); lp.frequency.linearRampToValueAtTime(330, b); lp.frequency.exponentialRampToValueAtTime(95, t + 5);
    E.hit(lp, "brown", t, { g: 1.9, loop: 1, dur: 5.6 });
    E.hit(rum, "rocks", t + 0.1, { g: 0.25, rate: 0.8 });
    E.hit(v.in, "boom", b, { g: 0.85 }); E.hit(v.in, "boom", b + 0.09, { g: 0.35, rate: 0.72 });
    E.hit(v.in, "thunder", b, { g: 0.75, rate: 0.82, dur: 2.2, rel: 1.6 });
    E.wash(v.in, b, 2.6, { f: [2800, 520], q: 0.6, g: 0.75, a: 0.03 }); // ash column
    E.hit(v.in, "rocks", b + 0.35, { g: 0.6 });
    [38, 41, 45].forEach((n, i) => E.pad(v.in, "horn", b, 2.8, n - (i ? 0 : 12), { g: 0.26, a: 0.03, r: 1.8, f: [300, 1900, 260], fa: 0.12, pan: (i - 1) * 0.5 }));
    let c = b + 0.75, i = 0;
    while (c < t + 5.3) { E.hit(v.in, "lava", c, { g: E.r(0.35, 0.65), rate: E.r(0.75, 1.35), pan: E.r(-0.7, 0.7), i: i++ }); c += E.r(0.17, 0.5); }
    E.hit(v.in, "embers", b + 0.4, { g: 0.3, loop: 1, dur: 4, att: 0.4, rel: 1.6 });
  }],

  "fx-gold": [-7, 5.6, { hall: 0.3, prio: 2, duck: 4.6 }, (E, v, t) => {
    const br = (at, d, ns, g) => ns.forEach((n, i) => { const f = mf(n); E.pad(v.in, "horn", at, d, n, { g: g * (i ? 0.2 : 0.26), a: 0.04, r: d > 1 ? 1.4 : 0.12, f: [f * 1.6, Math.min(12000, f * (d > 1 ? 18 : 12)), f * 7], fa: d > 1 ? 0.9 : 0.07, scoop: 35, pan: (i % 2 ? 1 : -1) * 0.13 * i }); });
    br(t, 0.34, [46, 53, 58, 62, 65], 1); br(t + 0.38, 0.34, [48, 55, 60, 64, 67], 1); br(t + 0.76, 3.6, [38, 50, 57, 62, 66, 69, 74], 1.02); // flat six, flat seven, home
    [0, 0.38, 0.76].forEach((d, i) => E.hit(v.in, "timp", t + d, { g: 0.24 + i * 0.1, rate: [0.794, 0.891, 1][i] }));
    E.hit(v.in, "cymbal", t + 0.76, { g: 0.42 });
    [[57, 0.14], [62, 0.15], [66, 0.12], [69, 0.1]].forEach(([n, g], i) => E.pad(v.in, "choirH", t + 0.76, 3.8, n, { g, a: 0.35, r: 1.8, pan: -0.6 + i * 0.4 }));
    E.hit(v.in, "coins", t + 1, { g: 0.8 });
    [74, 78, 81, 86, 90, 93].forEach((n, i) => E.note(v.wet, "chime", t + 0.8 + i * 0.07, n, { g: 0.14, pan: -0.6 + i * 0.24 }));
  }],

  "fx-bloom": [-6.5, 5.8, { hall: 0.32, prio: 2, duck: 4.8 }, (E, v, t) => {
    const sc = [0, 2, 4, 6, 7, 9, 11]; let c = t;
    for (let i = 0; i < 24; i++) { const n = 50 + 12 * ((i / 7) | 0) + sc[i % 7]; E.note(v.in, "harp", c, n, { g: 0.24 + 0.012 * i, pan: -0.6 + i * 0.05 }); c += 0.074 - i * 0.0014; }
    [86, 81, 78, 74, 69, 78, 81, 86, 90].forEach((n, i) => E.note(v.in, "harp", t + 1.85 + i * 0.21 + (i > 4 ? 0.12 : 0), n, { g: 0.34 - i * 0.015, pan: 0.5 - i * 0.1 }));
    E.wash(v.in, t, 5.2, { f: [420, 900, 520], q: 1.1, g: 0.24, a: 1.6, r: 2.4 });
    [[50, 0.2], [57, 0.17], [62, 0.15], [66, 0.13], [73, 0.08]].forEach(([n, g], i) => E.pad(v.in, "ens", t + 0.4, 4.6, n, { g, a: 1.3, r: 2.4, f: [300, 1500, 450], fa: 1.7, pan: -0.5 + i * 0.25 }));
    E.hit(v.in, "birds", t + 1.2, { g: 0.14 }); E.hit(v.wet, "birds", t + 1.25, { g: 0.07, rate: 0.93 });
  }],

  "fx-storm": [-6.5, 6.2, { hall: 0.12, prio: 2, duck: 5 }, (E, v, t) => {
    E.hit(v.in, "rain", t, { g: 0.5, loop: 1, dur: 5.9, att: 0.35, rel: 2.2 });
    E.wash(v.in, t, 5.8, { f: [260, 520, 230], q: 1.2, g: 0.36, a: 0.6, r: 2.6 });
    E.hit(v.in, "thunder", t + 0.42, { g: 0.85 });
    E.hit(v.wet, "thunder", t + 0.9, { g: 0.3, rate: 0.7 });
  }],

  "fx-frost": [-8, 6, { hall: 0.34, prio: 2, duck: 4.6 }, (E, v, t) => {
    E.hit(v.in, "crystals", t, { g: 0.72 });
    E.wash(v.in, t, 5.4, { f: [700, 1500, 900, 1250, 800], q: 7, g: 0.6, a: 0.9, r: 2.2 }); E.wash(v.in, t, 5.4, { f: [300, 460, 330], q: 1, g: 0.18, a: 0.8, r: 2.2 });
    [64, 71, 76, 78, 83, 85, 88, 90, 95, 97, 100].forEach((n, i) => E.note(v.in, "glass", t + 0.12 + i * 0.27 - i * i * 0.006, n, { g: 0.2 + i * 0.022, pan: Math.sin(i * 2.4) * 0.8 }));
    [[64, 0.1], [71, 0.09], [78, 0.07]].forEach(([n, g], i) => E.pad(v.in, "choirH", t + 0.8, 4.6, n, { g, a: 1.8, r: 2, f: [900, 5000, 2000], fa: 2, pan: (i - 1) * 0.6 }));
  }],

  "fx-zerog": [-7.5, 6, { hall: 0.42, prio: 2, duck: 5 }, (E, v, t) => {
    const deep = E.filter(v.in, "lowpass", 2400, 0.6);
    [[38, 0.32], [50, 0.24], [57, 0.22], [61, 0.18], [66, 0.15]].forEach(([n, g], i) => E.pad(deep, "ens", t + i * 0.2, 5.3 - i * 0.2, n, { g, a: 1.5, r: 2.6, f: [220, 1000, 300], fa: 2.2, bend: [0, 5.5, i % 2 ? 34 : -26], pan: Math.sin(i * 1.9) * 0.7 }));
    E.hit(deep, "whale", t + 1.2, { g: 0.26 }); E.hit(v.wet, "whale", t + 2.6, { g: 0.24, rate: 1.335, pan: 0.5 });
    let c = t + 0.2, i = 0;
    while (c < t + 4.6) { const p = E.r(-0.8, 0.8); E.hit(deep, "plop", c, { g: E.r(0.22, 0.5), rate: E.r(0.42, 0.8), pan: p, i: i++ }); if (E.rnd() < 0.5) E.hit(deep, "plop", c + 0.13, { g: 0.2, rate: E.r(0.8, 1.2), pan: p, i: i++ }); c += E.r(0.28, 0.66); }
    E.hit(deep, "boil", t, { g: 0.1, loop: 1, rate: 0.6, dur: 6, att: 1.2, rel: 2.4 });
  }],

  "fx-duck": [-6, 4.6, { room: 0.2, prio: 2, duck: 3.6 }, (E, v, t) => {
    E.hit(v.in, "squeak", t, { g: 0.8, pan: -0.2, i: 0 }); E.hit(v.in, "squeak", t + 0.43, { g: 0.72, rate: 1.12, pan: 0.2, i: 1 });
    E.hit(v.in, "splash", t + 0.76, { g: 0.72 });
    const b = t + 1.3, q = 0.29; // oom-pah
    [[0, 38], [2, 33], [4, 38], [6, 33]].forEach(([k, n]) => E.note(v.in, "tuba", b + k * q, n, { g: 0.42 }));
    [1, 3, 5].forEach(k => [57, 62, 66].forEach((n, i) => E.note(v.in, "pizz", b + k * q, n, { g: 0.46, pan: (i - 1) * 0.4 })));
    [[0.5, 0], [2.5, 1], [3.5, 2], [4.5, 0]].forEach(([k, i]) => E.hit(v.in, "quack", b + k * q, { g: 1.1, i, rate: [1, 1.08, 0.94, 1][i], pan: i % 2 ? 0.35 : -0.25 }));
    E.note(v.in, "tuba", b + 8 * q, 38, { g: 0.5 }); [57, 62, 66, 69].forEach((n, i) => E.note(v.in, "pizz", b + 8 * q, n, { g: 0.55, pan: (i - 1.5) * 0.3 }));
    E.hit(v.in, "squeak", b + 9.1 * q, { g: 0.5, rate: 1.2, i: 1 });
  }],

  "fx-ghost": [-9.5, 5.8, { hall: 0.42, prio: 2, duck: 4.8 }, (E, v, t) => {
    E.hit(v.in, "theremin", t + 0.35, { g: 0.32 }); E.hit(v.wet, "theremin", t + 0.4, { g: 0.2, rate: 1.008, pan: 0.5 });
    E.hit(v.in, "door", t, { g: 1.1, pan: -0.55 });
    E.hit(v.in, "whisper", t + 2.1, { g: 0.8 });
    [[38, 0.26, 0], [39, 0.1, 0], [45, 0.18, -8], [53, 0.12, 7]].forEach(([n, g, c], i) => E.pad(v.in, "choirL", t + 0.2, 5.4, n, { g, det: c, a: 1.4, r: 2, f: [350, 1300, 400], fa: 2.2, pan: (i - 1.5) * 0.45 }));
    E.wash(v.in, t, 5.6, { f: [360, 760, 420, 640], q: 4, g: 0.42, a: 1, r: 2 });
    E.hit(v.in, "door", t + 4.1, { g: 0.16, rate: 0.8, pan: 0.7 });
  }],

  "fx-disco": [-9, 5.6, { room: 0.12, hall: 0.06, prio: 2, duck: 4.6 }, (E, v, t) => {
    const q = 0.5, s = q / 4;
    for (let b = 0; b < 8; b++) { E.hit(v.in, "kick", t + b * q, { g: 0.58 }); if (b % 2) E.hit(v.in, "clap", t + b * q, { g: 0.62 }); E.hit(v.in, "ohat", t + b * q + 2 * s, { g: 0.32, pan: 0.25 }); }
    for (let i = 0; i < 32; i++) if (i % 4 !== 2) E.hit(v.in, "hat", t + i * s, { g: i % 2 ? 0.1 : 0.16, pan: 0.3 });
    [[0, 38], [2, 50], [3, 38], [6, 50], [7, 48], [8, 43], [10, 55], [11, 43], [14, 55], [15, 53], [16, 38], [18, 50], [19, 38], [22, 50], [23, 48], [24, 45], [26, 57], [27, 45], [28, 45], [29, 47], [30, 48], [31, 49]].forEach(([i, n]) => E.note(v.in, "fbass", t + i * s, n, { g: 0.62, dur: s * 1.7 }));
    [2, 3, 5, 6, 10, 11, 13, 14, 18, 19, 21, 22, 26, 27, 29, 30].forEach((i, k) => E.hit(v.in, "chick", t + i * s, { g: k % 2 ? 0.32 : 0.46, pan: -0.45, rate: i > 7 && i < 16 ? 1.335 : 1 }));
    const str = (at, d, ns, g) => ns.forEach((n, i) => E.pad(v.in, "ens", at, d, n, { g, a: 0.015, r: Math.min(0.5, d * 0.7), f: [1800, 6500, 3000], fa: 0.05, hp: 350, pan: clamp(-0.6 + i * 0.3, -0.8, 0.8) }));
    str(t + 6 * s, 0.3, [65, 69, 72, 76], 0.22); str(t + 14 * s, 0.3, [65, 71, 74, 76], 0.22);
    [69, 71, 72, 74, 76, 77, 79, 81].forEach((n, i) => str(t + (24 + i) * s, 0.14, [n, n + 12], 0.24));
    const e = t + 8 * q;
    E.hit(v.in, "kick", e, { g: 0.75 }); E.hit(v.in, "clap", e, { g: 0.55 }); E.hit(v.in, "cymbal", e, { g: 0.3 }); E.note(v.in, "fbass", e, 38, { g: 0.8 });
    str(e, 1.15, [62, 65, 69, 72, 76, 86], 0.24);
  }],
};

/* ------------------------------------------------------------------ continuous sounds */
const LOOP = {
  /* pour: the air column left above the drink is a quarter-wave pipe, so pitch climbs as the cup fills */
  pour: [-14, { room: 0.1 }, (E, r) => {
    r.in.disconnect();
    const dry = E.gain(r.out, 0.34), body = E.filter(dry, "highpass", 260, 0.6), rush = E.gain(r.in, 0), tr = E.gain(r.in, 0);
    const top = E.filter(rush, "lowpass", 5000, 0.5), srcA = r.play("rush", top), srcB = r.play("trickle", tr);
    const tubes = [[1, 6, 2.5], [3, 9, 0.8], [5, 11, 0.34]].map(([k, q, g]) => { const f = E.filter(E.gain(r.out, g), "bandpass", 550 * k, q); r.in.connect(f); return [k, f]; });
    r.in.connect(body);
    return p => {
      const L = p.level, f = 343 / (4 * (0.155 - 0.108 * p.fill)) * p.pitch;
      E.to(rush.gain, 1.15 * L ** 1.3); E.to(tr.gain, L < 0.01 ? 0 : 0.62 * Math.sqrt(L) * (1 - 0.55 * L));
      E.to(top.frequency, 2200 + 6500 * L); E.to(dry.gain, 0.62 - 0.2 * p.fill);
      tubes.forEach(([k, n]) => E.to(n.frequency, f * k));
      E.to(srcA.playbackRate, (0.86 + 0.2 * L) * p.pitch); E.to(srcB.playbackRate, (0.9 + 0.3 * p.fill) * p.pitch);
    };
  }],
  stir: [-12, { room: 0.12 }, (E, r) => {
    const swirl = E.gain(r.in, 0), am = E.gain(swirl, 0.62), bp = E.filter(am, "bandpass", 600, 0.9), slosh = E.gain(r.in, 0), lp = E.filter(slosh, "lowpass", 1500, 0.7);
    r.play("pink", bp); r.play("trickle", lp, 0.62);
    const spin = r.lfo(1.4, 0.36, am.gain); let p = { level: 0 }, a = 0;
    r.stream((t, n) => { // cubes knock the spoon at their own whim
      const L = p.level; if (L < 0.04) return 0.08;
      a += E.r(0.8, 2.4); const g = (0.3 + 0.75 * L) * E.r(0.3, 1) ** 1.4, pan = 0.55 * Math.sin(a);
      E.hit(r.in, "wet", t, { g, pan, rate: E.r(0.85, 1.2) * p.pitch, i: n });
      if (E.rnd() < 0.3) E.hit(r.in, "clink", t + E.r(0.025, 0.06), { g: g * 0.5, pan: -pan, rate: E.r(0.75, 0.95) * p.pitch, i: n });
      return E.r(0.35, 1.7) / (1.6 + 6.5 * L);
    });
    return q => { p = q; const L = q.level; E.to(swirl.gain, 1.15 * L ** 0.8); E.to(slosh.gain, 0.32 * L); E.to(bp.frequency, (330 + 620 * L) * q.pitch); E.to(spin.frequency, 0.7 + 2.3 * L); };
  }],
  blend: [-16, { room: 0.1 }, (E, r) => {
    const mot = E.gain(r.in, 0), lp = E.filter(mot, "lowpass", 2500, 0.8), pk = E.filter(lp, "peaking", 430, 1.4, 7), pk2 = E.filter(pk, "peaking", 1250, 2, 5);
    const a = r.osc([1, 0.9, 0.75, 0.8, 0.5, 0.55, 0.34, 0.4, 0.26, 0.24, 0.2, 0.22, 0.15, 0.14, 0.12, 0.12, 0.1, 0.09], 120, E.gain(pk2, 0.32)), b = r.osc([1, 0.4, 0.5, 0.2, 0.3, 0.1, 0.18], 121, E.gain(pk2, 0.2)), w = r.osc([1, 0.2], 2100, E.gain(pk2, 0.05));
    const air = E.gain(r.in, 0), abp = E.filter(air, "bandpass", 2600, 0.7); r.play("pink", abp);
    const gur = E.gain(r.in, 0); r.play("boil", gur, 1.3);
    r.lfo(9.3, 0.07, mot.gain); let p = { level: 0 }, age = 0;
    r.stream((t, n) => { // ice under the blade: the motor sags, then recovers; fewer lumps as it is crushed
      const L = p.level; if (L < 0.08) return 0.08;
      const hard = E.r(0.35, 1); [a, b, w].forEach(o => { o.detune.setTargetAtTime(-330 * hard, t, 0.012); o.detune.setTargetAtTime(0, t + 0.05 + 0.05 * hard, 0.075); });
      lp.detune.setTargetAtTime(700 * hard, t, 0.01); lp.detune.setTargetAtTime(0, t + 0.07, 0.06);
      for (let k = 0; k < 3; k++) E.hit(r.in, "clink", t + k * E.r(0.012, 0.03), { g: 0.95 * hard * L * (1 - k * 0.25), rate: E.r(0.62, 1.15), pan: E.r(-0.4, 0.4), i: n + k });
      const gap = E.r(0.06, 0.34) * (1 + age * 0.22); age += gap; return gap;
    });
    return q => { p = q; const L = q.level, f = (58 + 150 * L) * q.pitch; E.to(mot.gain, L < 0.02 ? 0 : 0.35 + 0.6 * L); E.to(a.frequency, f, 0.12); E.to(b.frequency, f * 1.503, 0.12); E.to(w.frequency, f * 17.1, 0.12); E.to(lp.frequency, 900 + 3000 * L); E.to(air.gain, 0.95 * L * L); E.to(gur.gain, 0.5 * L); };
  }],
  bubble: [-15, { room: 0.14 }, (E, r) => {
    const g = E.gain(r.in, 0), h = E.gain(r.in, 0), a = r.play("boil", g), b = r.play("boil", h, 1.62);
    return p => { const L = p.level; E.to(g.gain, 0.95 * L ** 0.7); E.to(h.gain, 0.75 * L ** 1.8); E.to(a.playbackRate, (0.74 + 0.36 * L) * p.pitch); E.to(b.playbackRate, (1.3 + 0.5 * L) * p.pitch); };
  }],
  fizz: [-13, { room: 0.05 }, (E, r) => {
    const g = E.gain(r.in, 0), hs = E.filter(g, "highshelf", 5000, 0.7, 0), a = r.play("fizzy", hs);
    return p => { E.to(g.gain, p.level ** 0.8); E.to(hs.gain, -9 + 9 * p.level); E.to(a.playbackRate, (0.8 + 0.25 * p.level) * p.pitch); };
  }],
};

/* ------------------------------------------------------------------ music beds: never a tape loop, always a small rule */
const swells = (E, r, chords, { buf = "ens", len = 7, every = 4.5, g = 0.2, f = [250, 900, 300], a = 2.4, det = 0 }) => {
  let k = -1;
  r.stream(t => {
    k = k < 0 ? 0 : (k + 1 + (E.rnd() < 0.25 ? 1 : 0)) % chords.length;
    chords[k].forEach((n, i) => E.pad(r.in, buf, t + i * 0.12, len, n, { g: g * (1 - i * 0.09), det: E.r(-det, det), a, r: len * 0.45, f, fa: len * 0.4, pan: Math.sin(i * 2.1 + k) * 0.6 }));
    return every;
  });
};
const drops = (E, r, fn, lo, hi, first = 0.4) => r.stream((t, n) => (n ? fn(t, n) : 0, n ? E.r(lo, hi) : first));

const MIXCH = { // chord: [bass, voicing, where it may go]
  Dm: [38, [53, 57, 60, 64], ["G", "Am", "Bb"]], G: [43, [53, 57, 59, 64], ["C", "Em", "F"]], C: [36, [52, 55, 59, 62], ["F", "Am", "Dm"]], Am: [45, [52, 55, 59, 60], ["Dm", "F", "Bb"]],
  F: [41, [52, 55, 57, 60], ["G", "Em", "Dm"]], Em: [40, [50, 55, 59, 62], ["Am", "F"]], Bb: [46, [50, 53, 57, 64], ["Am", "Dm"]],
};
const PENTA = [62, 65, 67, 69, 72, 74, 77, 79, 81, 84, 86];

const BED = {
  fireworks: [-14, { hall: 0.34 }, (E, r) => {
    swells(E, r, [[50, 57, 62, 66], [55, 59, 62, 67], [52, 59, 64, 67], [57, 61, 64, 69]], { g: 0.16, len: 7.5, every: 5, f: [350, 1500, 450], a: 2.2 }); r.play("embers", E.gain(r.in, 0.10), 1.3);
    drops(E, r, t => { const p = E.r(-0.8, 0.8); E.hit(r.in, "boom", t, { g: E.r(0.10, 0.2), rate: E.r(1.1, 1.5), pan: p }); E.hit(r.in, "embers", t + 0.1, { g: 0.2, off: E.r(0, 3), dur: 0.8, rel: 0.6, rate: 1.4, pan: p }); }, 0.8, 1.9);
    drops(E, r, t => E.note(r.in, "chime", t, [74, 78, 81, 86, 90, 93][(E.rnd() * 6) | 0], { g: E.r(0.04, 0.1), pan: E.r(-0.8, 0.8) }), 0.4, 1.4);
  }],
  whale: [-15, { hall: 0.42 }, (E, r) => {
    const deep = E.filter(r.in, "lowpass", 1300, 0.6), sub = { in: deep, stream: r.stream }; r.play("boil", E.filter(E.gain(r.in, 0.10), "lowpass", 700, 0.6), 0.5);
    swells(E, sub, [[38, 45, 57, 61], [35, 47, 54, 62], [43, 50, 57, 62], [40, 47, 55, 64]], { g: 0.24, len: 10, every: 6, a: 3.4, f: [200, 900, 240], det: 9 });
    drops(E, r, t => E.hit(deep, "whale", t, { g: 0.26, rate: [1, 1.335, 0.75, 0.667][(E.rnd() * 4) | 0], pan: E.r(-0.7, 0.7) }), 4.5, 8, 3); drops(E, r, (t, n) => E.hit(deep, "plop", t, { g: E.r(0.08, 0.2), rate: E.r(0.5, 1), pan: E.r(-0.8, 0.8), i: n }), 0.5, 1.8);
  }],
  ufo: [-15, { hall: 0.28 }, (E, r) => {
    const g = E.gain(r.in, 0.10); r.osc([1, 0.3, 0.1], 110, g); r.osc([1, 0.2], 110.7, g); r.lfo(5.5, 0.06, g.gain);
    drops(E, r, t => [50, 53, 56, 57].slice(0, 2 + E.rnd() * 3).forEach((n, i) => E.note(r.in, "pizz", t + i * 0.17, n + (E.rnd() < 0.3 ? 12 : 0), { g: 0.2, pan: E.r(-0.4, 0.4) })), 1.6, 3.4); drops(E, r, t => E.hit(r.in, "theremin", t, { g: 0.10, rate: [1.5, 1.189, 2][(E.rnd() * 3) | 0], pan: E.r(-0.5, 0.5) }), 6, 11, 5);
    drops(E, r, t => E.note(r.in, "glass", t, [74, 75, 80, 81, 86][(E.rnd() * 5) | 0], { g: E.r(0.04, 0.09), pan: E.r(-0.8, 0.8) }), 0.6, 1.8);
  }],
  mix: [-19, { room: 0.1, hall: 0.16 }, (E, r) => {
    const beat = 60 / 74, six = beat / 4, keys = E.panner(r.in); if (keys.pan) r.lfo(0.31, 0.4, keys.pan);
    let ch = "Dm", bar = 0, pos = 5, mel = [], rest = 1, oct = 12;
    r.play("pink", E.filter(E.gain(r.in, 0.012), "bandpass", 1700, 0.5));
    r.stream((t, n) => {
      const s = n % 16, c = MIXCH[ch], sw = s % 2 ? six * 0.16 : 0, h = E.r(-0.006, 0.008), at = t + 0.02 + sw + h;
      if (s === 0) {
        c[1].forEach((m, i) => E.note(keys, "ep", at + i * E.r(0.008, 0.026), m, { g: E.r(0.15, 0.21) }));
        E.note(r.in, "rbass", at, c[0], { g: 0.36 }); E.hit(r.in, "thud", at, { g: 0.32 });
        if (!mel.length && --rest <= 0) { // a new ranat thought every few bars
          const len = 4 + ((E.rnd() * 5) | 0), start = [0, 2, 3, 4][(E.rnd() * 4) | 0]; let q = start;
          for (let i = 0; i < len; i++) { pos = clamp(pos + [-2, -1, -1, 1, 1, 2][(E.rnd() * 6) | 0], 0, 10); mel.push([bar * 16 + q, PENTA[pos] + (PENTA[pos] < 76 ? oct : 0), i === len - 1]); q += [1, 2, 2, 3, 4][(E.rnd() * 5) | 0]; }
          rest = 2 + ((E.rnd() * 3) | 0); oct = E.rnd() < 0.5 ? 12 : 0;
        }
      }
      if ((s === 6 && E.rnd() < 0.55) || (s === 10 && E.rnd() < 0.45)) c[1].slice(E.rnd() < 0.5 ? 1 : 2).forEach((m, i) => E.note(keys, "ep", at + i * 0.012, m + (E.rnd() < 0.15 ? 12 : 0), { g: E.r(0.1, 0.17) }));
      if (s === 14 && E.rnd() < 0.5) E.note(r.in, "rbass", at, c[0] + (E.rnd() < 0.5 ? 7 : 12), { g: 0.22 });
      if (s === 10 && E.rnd() < 0.6) E.hit(r.in, "thud", at, { g: 0.18 });
      if (s % 8 === 4) E.hit(r.in, "brush", at - 0.06, { g: 0.2, i: 0, rate: E.r(0.92, 1.05) }); else if (s % 4 === 0) E.hit(r.in, "brush", at - 0.1, { g: 0.1, i: 2, rate: E.r(0.85, 1) });
      if (s % 2 === 0 && E.rnd() < 0.7) E.hit(r.in, "brush", at, { g: E.r(0.035, 0.09), i: 1, rate: E.r(0.95, 1.15), pan: 0.25 });
      else if (E.rnd() < 0.2) E.hit(r.in, "brush", at, { g: 0.025, i: 3, pan: -0.2 });
      while (mel.length && mel[0][0] <= n) {
        const [, m, last] = mel.shift(); E.note(r.in, "ranat", at, m, { g: E.r(0.34, 0.5), pan: -0.35 });
        if (last && E.rnd() < 0.65) for (let i = 1; i < 9; i++) E.note(r.in, "ranat", at + i * 0.083, i % 2 ? m - 12 : m, { g: 0.26 * (1 - i / 10), pan: -0.35 }); // roll, mallets an octave apart
      }
      if (s === 12 && bar % 4 === 2 && E.rnd() < 0.75) [0, 1, 2, 3].slice(0, 2 + E.rnd() * 3).forEach(i => E.note(r.in, "khim", at + i * six * 1.5, PENTA[clamp(9 - i * 2 + ((E.rnd() * 2) | 0), 0, 10)], { g: 0.24, pan: 0.45 }));
      if (s === 8 && E.rnd() < 0.22) E.hit(r.in, "plop", at + E.r(0, 0.3), { g: 0.07, rate: E.r(0.9, 1.5), pan: E.r(-0.7, 0.7) }); // the lab never quite sleeps
      if (s === 15) { bar++; if (bar % 2 === 0 || E.rnd() < 0.35) ch = c[2][(E.rnd() * c[2].length) | 0]; }
      return six;
    });
  }],
  tension: [-12, { room: 0.08, hall: 0.2 }, (E, r) => {
    const q = 0.3;
    r.play("brown", E.filter(E.gain(r.in, 0.16), "lowpass", 260, 1));
    r.stream((t, n) => {
      const s = n % 16;
      E.pad(r.in, "ens", t, 0.24, [38, 38, 50, 38, 39, 38, 50, 38][n % 8], { g: s % 4 ? 0.3 : 0.5, a: 0.012, r: 0.13, f: [260, 1100 + 1300 * bell()((n % 64) / 64), 260], fa: 0.03 });
      if (n % 2 === 0) E.hit(r.in, "tick", t, { g: n % 4 ? 0.12 : 0.2, rate: n % 4 ? 0.89 : 1, pan: n % 4 ? 0.4 : -0.4 });
      if (s % 8 === 0) E.hit(r.in, "heartbeat", t, { g: 0.4 });
      if (s === 0) [69, 70, 76].slice(0, 2 + (E.rnd() * 2)).forEach((m, i) => E.pad(r.in, "ens", t, 5.6, m, { g: 0.075, a: 2.6, r: 2, f: [900, 3200, 1200], fa: 3, trem: 9 + i, pan: i % 2 ? 0.6 : -0.6 }));
      if (s === 14 && E.rnd() < 0.4) E.hit(r.in, "cymbal", t - 0.9, { g: 0.07, rev: 1, rate: 1.4 });
      return q;
    });
  }],
  poison: [-14, { hall: 0.2 }, (E, r) => {
    r.play("boil", E.filter(E.gain(r.in, 0.24), "lowpass", 1400, 0.7), 0.62);
    swells(E, r, [[38, 44, 50], [37, 43, 50], [38, 45, 53], [36, 44, 51]], { buf: "choirL", g: 0.24, f: [300, 1100, 350], det: 9 });
    drops(E, r, t => [50, 53, 56, 59].slice(0, 2 + E.rnd() * 3).forEach((n, i) => E.note(r.in, "pizz", t + i * 0.16, E.rnd() < 0.3 ? n + 12 : n, { g: 0.2, pan: E.r(-0.5, 0.5) })), 2.2, 4.5);
    drops(E, r, (t, n) => E.hit(r.in, "lava", t, { g: 0.24, rate: E.r(1.2, 1.9), pan: E.r(-0.6, 0.6), i: n }), 0.8, 2.6);
  }],
  galaxy: [-16, { hall: 0.4 }, (E, r) => {
    swells(E, r, [[38, 50, 57, 64, 66], [40, 52, 59, 62, 68], [43, 50, 59, 66], [45, 52, 61, 64, 69]], { g: 0.2, len: 9, every: 5.5, a: 3.2, f: [300, 1700, 400] });
    drops(E, r, t => E.note(r.in, "chime", t, [74, 78, 81, 85, 86, 88, 90, 93, 97][(E.rnd() * 9) | 0], { g: E.r(0.03, 0.1), pan: E.r(-0.9, 0.9) }), 0.25, 1.3);
    drops(E, r, t => E.hit(r.in, "comet", t, { g: 0.05, rate: E.r(0.6, 1), pan: 0 }), 6, 12, 3);
  }],
  blackhole: [-15, { hall: 0.2 }, (E, r) => {
    const g = E.gain(r.in, 0.28), f = E.filter(g, "bandpass", 330, 1.1); r.play("pink", f, 0.6); r.lfo(0.09, 170, f.frequency); r.lfo(0.13, 0.2, g.gain);
    swells(E, r, [[26, 38, 45], [27, 38, 46], [26, 38, 44]], { g: 0.34, len: 9, every: 5.5, f: [240, 1300, 220], a: 3 });
    drops(E, r, t => { E.hit(r.in, "cymbal", t, { g: 0.1, rev: 1, rate: E.r(0.75, 1), pan: E.r(-0.6, 0.6) }); E.hit(r.in, "thud", t + 3.6, { g: 0.4, rate: 0.7 }); }, 5, 8, 2);
  }],
  volcano: [-15, { hall: 0.12 }, (E, r) => {
    const g = E.gain(r.in, 0.3), f = E.filter(g, "lowpass", 300, 1); r.play("brown", f); r.lfo(0.17, 60, f.frequency); r.lfo(0.41, 0.16, g.gain);
    r.play("embers", E.gain(r.in, 0.3));
    swells(E, r, [[38, 45, 50], [36, 43, 51], [34, 41, 50]], { buf: "horn", g: 0.2, f: [220, 900, 240], len: 8 });
    drops(E, r, (t, n) => E.hit(r.in, "lava", t, { g: E.r(0.2, 0.42), rate: E.r(0.8, 1.4), pan: E.r(-0.7, 0.7), i: n }), 0.4, 1.7);
  }],
  gold: [-14, { hall: 0.28 }, (E, r) => {
    const C = [[50, 57, 62, 66, 69], [55, 59, 62, 66, 71], [52, 59, 62, 67, 71], [57, 61, 64, 69, 73]]; let k = 0;
    swells(E, r, C.map(c => c.slice(0, 4)), { g: 0.15, len: 7.5, every: 5, f: [350, 1500, 450], a: 2.2 });
    r.stream((t, n) => { if (n % 8 === 0) k = (k + 1) % 4; if (n % 8 < 6) E.note(r.in, "harp", t, C[k][[0, 1, 2, 3, 4, 3][n % 8]] + (n % 16 > 7 ? 12 : 0), { g: E.r(0.1, 0.17), pan: -0.4 + (n % 8) * 0.12 }); return 0.42; });
    drops(E, r, t => E.hit(r.in, "coins", t, { g: 0.05, off: E.r(0, 2.4), dur: 0.7, rel: 0.4, pan: E.r(-0.4, 0.4) }), 2.5, 6, 2);
  }],
  bloom: [-13, { hall: 0.28 }, (E, r) => {
    const w = E.gain(r.in, 0.13), f = E.filter(w, "bandpass", 600, 1); r.play("pink", f); r.lfo(0.11, 240, f.frequency); r.lfo(0.07, 0.06, w.gain);
    const C = [[50, 57, 62, 66, 69, 74, 78], [55, 62, 66, 69, 71, 74, 81], [54, 57, 61, 66, 69, 73, 81], [52, 59, 62, 66, 71, 74, 78]]; let k = 0;
    swells(E, r, C.map(c => c.slice(0, 4)), { g: 0.12, len: 8, every: 5.6, f: [250, 900, 300] });
    drops(E, r, t => { k = (k + 1) % 4; const c = C[k], m = 4 + ((E.rnd() * 4) | 0); for (let i = 0; i < m; i++) E.note(r.in, "harp", t + i * 0.24 + E.r(0, 0.03), c[(i * 2 + ((E.rnd() * 2) | 0)) % 7], { g: E.r(0.13, 0.22), pan: -0.4 + i * 0.12 }); }, 1.9, 3.4);
    drops(E, r, t => E.hit(r.in, "birds", t, { g: 0.045, off: E.r(0, 2.6), dur: E.r(0.6, 1.4), rel: 0.15, att: 0.05, rate: E.r(0.92, 1.08), pan: E.r(-0.5, 0.5) }), 1.8, 5, 1);
  }],
  storm: [-16, { hall: 0.22 }, (E, r) => {
    r.play("rain", E.filter(E.gain(r.in, 0.3), "lowpass", 5200, 0.5));
    const C = [[50, 53, 57, 60], [46, 53, 57, 62], [43, 53, 58, 62], [45, 52, 55, 61]]; let k = -1;
    drops(E, r, t => { k = (k + 1) % 4; C[k].forEach((n, i) => E.note(r.in, "ep", t + i * 0.13, n, { g: 0.17 - i * 0.012, pan: (i - 1.5) * 0.25 })); }, 3.4, 4.6);
    drops(E, r, t => E.hit(E.filter(r.in, "lowpass", 420, 0.6), "thunder", t, { g: E.r(0.25, 0.5), rate: E.r(0.6, 0.8), off: 0.15, att: 0.5, pan: E.r(-0.6, 0.6) }), 6, 12, 2.5);
  }],
  frost: [-11, { hall: 0.36 }, (E, r) => {
    const w = E.gain(r.in, 0.3), f = E.filter(w, "bandpass", 950, 7); r.play("pink", f); r.lfo(0.083, 330, f.frequency); r.lfo(0.19, 120, f.frequency); r.lfo(0.12, 0.13, w.gain);
    swells(E, r, [[52, 59, 66, 71], [49, 56, 64, 71], [57, 64, 68, 71]], { buf: "choirH", g: 0.1, len: 9, every: 6, a: 3.4, f: [700, 2600, 900] });
    drops(E, r, t => E.note(r.in, "glass", t, [76, 78, 83, 85, 88, 90, 95][(E.rnd() * 7) | 0], { g: E.r(0.05, 0.13), pan: E.r(-0.9, 0.9) }), 0.5, 2);
    drops(E, r, t => E.hit(r.in, "crystals", t, { g: 0.09, off: E.r(0, 3), dur: 0.9, att: 0.15, rel: 0.5, pan: E.r(-0.4, 0.4) }), 1.5, 4);
  }],
  zerog: [-17, { hall: 0.36 }, (E, r) => {
    const deep = E.filter(r.in, "lowpass", 1100, 0.6), sub = { in: deep, stream: r.stream };
    swells(E, sub, [[38, 50, 57, 61], [35, 47, 57, 62], [43, 50, 57, 59], [40, 47, 55, 62]], { g: 0.24, len: 10, every: 6, a: 3.6, f: [200, 700, 220], det: 10 });
    drops(E, r, (t, n) => E.hit(deep, "plop", t, { g: E.r(0.1, 0.26), rate: E.r(0.4, 0.8), pan: E.r(-0.8, 0.8), i: n }), 0.5, 1.9);
    drops(E, r, t => E.hit(deep, "whale", t, { g: 0.12, rate: [1, 1.335, 0.75][(E.rnd() * 3) | 0], pan: E.r(-0.7, 0.7) }), 6, 11, 2);
  }],
  duck: [-12, { room: 0.16 }, (E, r) => {
    const q = 0.33, C = [[38, 33, [57, 62, 66]], [43, 38, [59, 62, 67]], [45, 40, [57, 61, 67]], [38, 33, [57, 62, 66]]]; let mel = 74;
    r.stream((t, n) => {
      const c = C[(n >> 3) % 4], s = n % 4;
      if (s === 0) E.note(r.in, "tuba", t, c[0], { g: 0.24 }); else if (s === 2) E.note(r.in, "tuba", t, c[1], { g: 0.2 }); else c[2].forEach((m, i) => E.note(r.in, "pizz", t, m, { g: 0.2, pan: (i - 1) * 0.4 }));
      if (n % 32 > 7 && E.rnd() < 0.42) { mel = clamp(mel + [-5, -3, -2, 2, 3, 5][(E.rnd() * 6) | 0], 69, 86); const sc = [62, 64, 66, 67, 69, 71, 73]; let m = mel; while (!sc.some(x => (x - m) % 12 === 0)) m--; E.note(r.in, "ranat", t + (E.rnd() < 0.3 ? q / 2 : 0), m, { g: 0.3, pan: 0.2 }); }
      if (n % 32 === 31) E.hit(r.in, E.rnd() < 0.5 ? "squeak" : "quack", t, { g: 0.16, pan: E.r(-0.5, 0.5) });
      return q;
    });
    r.play("trickle", E.filter(E.gain(r.in, 0.035), "lowpass", 1600, 0.6), 0.7);
  }],
  ghost: [-11, { hall: 0.36 }, (E, r) => {
    const w = E.gain(r.in, 0.24), f = E.filter(w, "bandpass", 480, 5); r.play("pink", f); r.lfo(0.071, 190, f.frequency); r.lfo(0.17, 70, f.frequency); r.lfo(0.1, 0.11, w.gain);
    swells(E, r, [[38, 45, 53], [37, 44, 53], [34, 46, 53], [33, 45, 49]], { buf: "choirL", g: 0.2, len: 8.5, every: 5.5, f: [250, 900, 300] });
    drops(E, r, t => E.hit(r.in, "theremin", t, { g: 0.07, rate: [1, 0.75, 1.189][(E.rnd() * 3) | 0], pan: E.r(-0.5, 0.5) }), 6, 11, 2);
    drops(E, r, t => E.rnd() < 0.5 ? E.hit(r.in, "door", t, { g: 0.07, rate: E.r(0.7, 1), pan: E.r(-0.8, 0.8) }) : E.hit(r.in, "whisper", t, { g: 0.09, off: E.r(0, 1.1), dur: 1, att: 0.05, rel: 0.2 }), 4, 9, 4);
  }],
  disco: [-20, { room: 0.12, hall: 0.05 }, (E, r) => { // the club next door
    const s = 0.125, out = E.filter(r.in, "lowpass", 3800, 0.6), C = [[38, [60, 64, 65, 69]], [43, [59, 62, 65, 69]], [36, [59, 62, 64, 67]], [45, [55, 60, 64, 67]]];
    r.stream((t, n) => {
      const i = n % 16, [b, v] = C[(n >> 4) % 4];
      if (i % 4 === 0) E.hit(out, "kick", t, { g: 0.42 }); if (i % 8 === 4) E.hit(out, "clap", t, { g: 0.28 }); if (i % 4 === 2) E.hit(out, "ohat", t, { g: 0.1, pan: 0.2 }); else E.hit(out, "hat", t, { g: E.r(0.03, 0.06), pan: 0.25 });
      if ([0, 3, 6, 8, 11, 14].includes(i) || E.rnd() < 0.08) E.note(out, "fbass", t, b + (i % 4 === 2 || E.rnd() < 0.3 ? 12 : 0), { g: 0.34, dur: s * 1.7 });
      if (i === 0 || (i === 6 && E.rnd() < 0.7) || (i === 11 && E.rnd() < 0.4)) v.forEach(m => E.note(out, "ep", t, m, { g: i ? 0.08 : 0.12, dur: i ? 0.3 : 1.2 }));
      if ([2, 3, 10, 13].includes(i)) E.hit(out, "chick", t, { g: 0.2, pan: -0.4 });
      return s;
    });
  }],
};

/* ------------------------------------------------------------------ engine */

const CACHE = new Map(); // finished recordings, by sample rate

export function createEngine(ctx, { offline = false, rand = Math.random, maxVoices = 18 } = {}) {
  const sr = ctx.sampleRate, voices = [], rigs = new Set(), lastTake = {}, lastAt = {};
  const E = { ctx, voices, rigs, t: 0, rnd: rand, r: (a, b) => a + (b - a) * rand(), now: () => (offline ? E.t : ctx.currentTime) };

  /* recordings: normally delivered by the worker below, made on the spot if one is needed sooner */
  const key = (name, i) => `${sr}|${name}|${i}`;
  E.has = name => { for (let i = 0; i < regs(name); i++) if (!CACHE.has(key(name, i))) return false; return true; };
  E.accept = (name, i, chs) => {
    const k = key(name, i); if (CACHE.has(k)) return CACHE.get(k);
    const b = ctx.createBuffer(chs.length, chs[0].length, sr);
    chs.forEach((d, c) => b.getChannelData(c).set(d));
    CACHE.set(k, b); return b;
  };
  E.lib = (name, i = 0) => CACHE.get(key(name, i)) || E.accept(name, i, record(name, i, sr, (n, k) => E.lib(n, k).getChannelData(0)));
  const reversed = b => {
    if (!b.rev) { b.rev = ctx.createBuffer(b.numberOfChannels, b.length, sr); for (let c = 0; c < b.numberOfChannels; c++) { const s = b.getChannelData(c), d = b.rev.getChannelData(c), n = b.length; for (let i = 0; i < n; i++) d[i] = s[n - 1 - i]; } }
    return b.rev;
  };
  E.take = (name, i) => {
    const n = TAKES[name] || 1;
    if (i == null) { i = (rand() * n) | 0; if (n > 1 && i === lastTake[name]) i = (i + 1) % n; lastTake[name] = i; }
    return E.lib(name, i % n);
  };

  /* small graph helpers; each returns the node you feed */
  E.gain = (to, v = 1) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  E.filter = (to, type, f, q = 0.7, gain) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; if (gain != null) n.gain.value = gain; try { n.frequency.automationRate = n.Q.automationRate = n.detune.automationRate = n.gain.automationRate = "k-rate"; } catch (e) {} n.connect(to); return n; };
  E.panner = (to, p = 0) => { if (!ctx.createStereoPanner) return E.gain(to); const n = ctx.createStereoPanner(); n.pan.value = clamp(p, -1, 1); n.connect(to); return n; };
  E.to = (param, v, tc = 0.045) => param.setTargetAtTime(v, E.now(), tc);
  E.curve = (param, t, dur, fn) => { const n = Math.min(256, Math.max(8, Math.ceil(dur * 40))); param.setValueAtTime(fn(0), t); for (let i = 1; i <= n; i++) param.linearRampToValueAtTime(fn(i / n), t + (dur * i) / n); };
  const wave = h => { const re = new Float32Array(h.length + 1), im = new Float32Array(h.length + 1); h.forEach((x, i) => { im[i + 1] = x; }); return ctx.createPeriodicWave(re, im); };
  let own = null; // the voice or rig whose sources are being scheduled, so a cut also cancels notes still to come
  const as = (set, fn) => { const was = own; own = set; try { return fn(); } finally { own = was; } };
  const halt = (set, t) => set.forEach(s => { try { s.stop(t); } catch (e) {} });
  const done = (s, ...nodes) => { const o = own; if (o) o.add(s); s.onended = () => { nodes.forEach(n => n.disconnect()); s.disconnect(); if (o) o.delete(s); }; };
  const env = (g, t, dur, peak, a, r) => { a = Math.min(a, dur * 0.5); r = Math.min(r, dur - a); g.setValueAtTime(0, t); g.linearRampToValueAtTime(peak, t + a); g.setValueAtTime(peak, t + dur - r); g.linearRampToValueAtTime(peak * 0.3, t + dur - r * 0.5); g.linearRampToValueAtTime(0, t + dur); };

  /* play one recording */
  E.hit = (to, name, t, { g = 1, rate = 1, pan = 0, i, reg, off = 0, dur, att = 0, rel = 0.03, loop, rev, slide } = {}) => {
    const s = ctx.createBufferSource(), b = reg != null ? E.lib(name, reg) : E.take(name, i), v = E.gain(null, g);
    s.buffer = rev ? reversed(b) : b; s.playbackRate.value = rate;
    t = Math.max(t, 0);
    if (slide) { s.playbackRate.setValueAtTime(rate, t); s.playbackRate.exponentialRampToValueAtTime(slide[1], t + slide[0]); }
    const p = pan ? E.panner(to, pan) : null;
    s.connect(v); v.connect(p || to);
    if (loop) { s.loop = true; off = rand() * b.duration; }
    const full = loop ? dur : Math.min(dur || 1e9, (b.duration - off) / rate);
    if (dur || att || off) env(v.gain, t, full, g, att || 0.004, rel);
    s.start(t, off); s.stop(t + full + 0.02);
    p ? done(s, v, p) : done(s, v);
    return s;
  };
  /* one instrument note, from the nearest recorded register */
  E.note = (to, kind, t, midi, o = {}) => {
    const ns = NOTES[kind]; let k = 0;
    ns.forEach((n, i) => { if (Math.abs(n - midi) < Math.abs(ns[k] - midi)) k = i; });
    return E.hit(to, kind, t, { ...o, rate: mf(midi) / mf(ns[k]), reg: k });
  };
  /* sustained ensemble note with a breathing filter */
  E.pad = (to, name, t, dur, midi, { g = 0.2, a = 1, r = 1, f, fa = 0.5, det = 0, pan = 0, bend, trem, scoop, hp }) => {
    if (midi < 48) g *= 0.55;
    const s = ctx.createBufferSource(), b = E.lib(name), v = ctx.createGain(), hz = (mf(midi) / BASE[name]) * 2 ** (det / 1200), nodes = [v];
    s.buffer = b; s.loop = true; s.playbackRate.value = hz;
    if (scoop) { s.playbackRate.setValueAtTime(hz * 2 ** (-scoop / 1200), t); s.playbackRate.linearRampToValueAtTime(hz, t + 0.07); }
    if (bend) { s.playbackRate.setValueAtTime(hz, t + bend[0]); s.playbackRate.exponentialRampToValueAtTime(hz * 2 ** (bend[2] / 1200), t + bend[0] + bend[1]); }
    let head = v;
    if (f) { const lp = E.filter(v, "lowpass", f[0], 0.8); lp.frequency.setValueAtTime(f[0], t); lp.frequency.exponentialRampToValueAtTime(f[1], t + Math.min(fa, dur * 0.8)); lp.frequency.exponentialRampToValueAtTime(f[2], t + dur); head = lp; nodes.push(lp); }
    if (hp) { const h = E.filter(head, "highpass", hp, 0.6); head = h; nodes.push(h); }
    s.connect(head);
    env(v.gain, t, dur, g, a, r);
    let tail = v;
    if (trem) { const tg = ctx.createGain(), o = ctx.createOscillator(), d = ctx.createGain(); tg.gain.value = 0.65; o.frequency.value = trem; d.gain.value = 0.35; o.connect(d); d.connect(tg.gain); v.connect(tg); tail = tg; o.start(t); o.stop(t + dur + 0.02); done(o, d); nodes.push(tg); }
    const p = E.panner(to, pan); tail.connect(p); nodes.push(p);
    s.start(t, rand() * b.duration * 0.9); s.stop(t + dur + 0.02);
    done(s, ...nodes);
  };
  /* a tone that falls or climbs through [[seconds, hz], ...] */
  E.sweep = (to, t, dur, pts, { g = 1, a = 0.01, h = [1], k = 1 }) => {
    const o = ctx.createOscillator(), v = ctx.createGain();
    o.setPeriodicWave(wave(h)); o.frequency.setValueAtTime(pts[0][1], t);
    pts.slice(1).forEach(([d, f]) => o.frequency.exponentialRampToValueAtTime(f, t + d));
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.setTargetAtTime(0, t + a, dur / (3.2 * k)); v.gain.setTargetAtTime(0, t + dur - 0.25, 0.05);
    o.connect(v); v.connect(to); o.start(t); o.stop(t + dur + 0.05); done(o, v);
  };
  /* wind, ash, air: noise through a wandering band */
  E.wash = (to, t, dur, { f, q = 1, g = 0.3, a = 0.5, r = 1 }) => {
    const v = ctx.createGain(), bp = E.filter(v, "bandpass", f[0], q), s = ctx.createBufferSource(); v.connect(to);
    s.buffer = E.lib("pink"); s.loop = true; s.connect(bp); bp.frequency.setValueAtTime(f[0], t);
    for (let i = 1; i < f.length; i++) bp.frequency.exponentialRampToValueAtTime(f[i], t + (dur * i) / (f.length - 1));
    env(v.gain, t, dur, g * Math.sqrt(q) * 1.6, a, r); s.start(t, rand() * 3.9); s.stop(t + dur + 0.02); done(s, v, bp);
  };

  /* master: rumble filter, glue, limiter, then a soft ceiling that cannot be passed */
  const master = ctx.createGain();
  const ceil = ctx.createWaveShaper(), N = 4097, cv = new Float32Array(N);
  for (let i = 0; i < N; i++) { const u = ((i / (N - 1)) * 2 - 1) * 2, a = Math.abs(u); cv[i] = Math.sign(u) * (a < 0.66 ? a : 0.66 + 0.24 * Math.tanh((a - 0.66) / 0.24)); }
  ceil.curve = cv;
  const lim = ctx.createDynamicsCompressor(), glue = ctx.createDynamicsCompressor(), half = E.gain(ceil, 0.5), hp = ctx.createBiquadFilter();
  const set = (n, th, kn, ra, at, re) => { n.threshold.value = th; n.knee.value = kn; n.ratio.value = ra; n.attack.value = at; n.release.value = re; };
  set(glue, -20, 20, 2.4, 0.015, 0.2); set(lim, -6, 4, 18, 0.002, 0.11);
  hp.type = "highpass"; hp.frequency.value = 26; hp.Q.value = 0.6;
  const bus = E.gain(hp); hp.connect(glue); glue.connect(lim); lim.connect(half); ceil.connect(master); master.connect(ctx.destination);
  master.gain.value = offline ? 1 : 0;
  E.master = master;
  const sfx = E.gain(bus), music = E.gain(bus), under = E.gain(music);

  /* two generated spaces, built on first use. Long convolutions are what cook phones, so each uses a 0.3 s
     burst of dense reflections; the hall then recirculates it through four damped delays for a 3 s tail */
  const burst = (T, bright, pre, slope) => {
    const n = (T * sr) | 0, b = ctx.createBuffer(2, n, sr), rnd = seeded(77);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c), p = (pre * sr) | 0; let l = 0, h = 0;
      for (let i = p; i < n; i++) { const x = (i - p) / (n - p), k = bright * (1 - 0.7 * x); l += (rnd() * 2 - 1 - l) * k; h += (l - h) * 0.012; d[i] = (l - h) * Math.exp(-slope * x) * Math.min(1, x * 40) * Math.min(1, (1 - x) * 4) / Math.sqrt(k); }
      if (slope > 3) for (let e = 0; e < 8; e++) d[p + ((rnd() * 0.045 * sr) | 0)] += (rnd() * 2 - 1) * (1 - e / 9);
    }
    return b;
  };
  const rooms = {};
  const room = k => (rooms[k] || (rooms[k] = (() => {
    const c = ctx.createConvolver(), hall = k === "hall", out = E.gain(bus, 1.3), nodes = [c, out];
    c.buffer = hall ? burst(0.32, 0.5, 0.012, 1.2) : burst(0.32, 0.42, 0.004, 5);
    c.connect(out);
    if (hall) [0.1493, 0.1871, 0.2113, 0.2437].forEach((d, i) => {
      const dl = ctx.createDelay(0.5), lp = E.filter(dl, "lowpass", 4600 - i * 500, 0.5), g = E.gain(out, 0.55), fb = E.gain(lp, 10 ** ((-3 * d) / 3.1));
      dl.delayTime.value = d; c.connect(lp); dl.connect(g); dl.connect(fb); nodes.push(dl, lp, g, fb);
    });
    return { in: c, clear: () => nodes.forEach(n => n.disconnect()) };
  })())).in;

  const strip = (out, o) => { const sends = []; if (o.room) { const s = E.gain(room("room"), o.room); out.connect(s); sends.push(s); } if (o.hall) { const s = E.gain(room("hall"), o.hall); out.connect(s); sends.push(s); } return sends; };

  E.duck = (t, dur, depth = 0.32) => { under.gain.setTargetAtTime(depth, t, 0.06); under.gain.setTargetAtTime(1, t + dur, 0.7); };

  /* one-shots */
  const free = v => { const i = voices.indexOf(v); if (i < 0) return; voices.splice(i, 1); clearTimeout(v.timer); halt(v.srcs, 0); v.nodes.forEach(n => n.disconnect()); };
  const drop = (v, f = 0.03) => { const t = E.now(); v.out.gain.setValueAtTime(1, t); v.out.gain.linearRampToValueAtTime(0, t + f); halt(v.srcs, t + f + 0.01); voices.splice(voices.indexOf(v), 1); clearTimeout(v.timer); if (!offline) setTimeout(() => v.nodes.forEach(n => n.disconnect()), f * 1000 + 60); };
  E.play = (name, opts = {}) => {
    const S = SHOT[name]; if (!S) return false;
    const num = (x, d) => (Number.isFinite(x) ? x : d), gain = clamp(num(opts.gain, 1), 0, 4), pan = clamp(num(opts.pan, 0), -1, 1), pitch = clamp(num(opts.pitch ?? opts.rate, 1), 0.25, 4);
    const [level, dur, o, live] = S, t = E.now() + 0.004, prio = o.prio ?? 1;
    if (t - (lastAt[name] ?? -9) < (live ? 0.25 : 0.014)) return false;
    if (voices.length >= maxVoices) { let w = null; for (const v of voices) if (v.prio <= prio && (!w || v.prio < w.prio || (v.prio === w.prio && v.end < w.end))) w = v; if (!w) return false; drop(w); }
    lastAt[name] = t;
    if (live) { const big = voices.filter(v => v.live); big.forEach((v, i) => { if (v.name === name || i < big.length - 1) drop(v, 0.3); }); } // one reaction and one reveal at most
    const out = ctx.createGain(), p = E.panner(sfx, pan), sends = strip(p, o); out.connect(p);
    const vin = E.gain(out, dB(level) * gain), srcs = new Set(), v = { name, prio, out, srcs, live: !!live, in: vin, end: t + dur, nodes: [out, p, vin, ...sends] };
    if (live) { v.wet = E.gain(room("hall"), dB(level) * gain * 0.9); v.nodes.push(v.wet); as(srcs, () => live(E, v, t)); if (o.duck) E.duck(t, o.duck); [vin, v.wet].forEach(n => { n.gain.setValueAtTime(n.gain.value, v.end - 0.5); n.gain.linearRampToValueAtTime(0, v.end); }); }
    else { const rate = pitch * (1 + (o.jit || 0) * (rand() * 2 - 1)); as(srcs, () => E.hit(vin, name, t, { rate })); v.end = t + dur / rate; }
    voices.push(v);
    if (!offline) v.timer = setTimeout(() => free(v), (v.end - t + 0.25) * 1000);
    return true;
  };

  /* loops and beds share one kind of rig */
  const rig = (level, o, to, look) => {
    const out = ctx.createGain(), p = E.gain(to), r = { out: E.gain(out, dB(level)), nodes: [], srcs: [], live: new Set(), streams: [], look };
    out.gain.value = 0; out.connect(p); r.in = E.gain(r.out); r.fade = out; r.nodes = [out, p, r.in, r.out, ...strip(p, o)];
    r.play = (name, dest, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = E.lib(name); s.loop = true; s.playbackRate.value = rate; s.connect(dest); s.start(E.now(), rand() * s.buffer.duration * 0.95); r.srcs.push(s); return s; };
    r.osc = (h, f, dest) => { const s = ctx.createOscillator(); s.setPeriodicWave(wave(h)); s.frequency.value = f; s.connect(dest); s.start(E.now()); r.srcs.push(s); return s; };
    r.lfo = (f, depth, param) => { const s = ctx.createOscillator(), g = ctx.createGain(); s.frequency.value = f; g.gain.value = depth; s.connect(g); g.connect(param); s.start(E.now()); r.srcs.push(s); r.nodes.push(g); return s; };
    r.stream = fn => r.streams.push({ fn, n: 0, next: E.now() + 0.03 });
    r.pump = () => as(r.live, () => { const now = E.now(); if (r.apply && r.dirty) { r.dirty = false; r.at = now; r.apply(r.p); } for (const s of r.streams) { if (s.next < now) s.next = now + 0.01; for (let k = 0; s.next < now + look && k < 64; k++) s.next += Math.max(0.005, s.fn(s.next, s.n++)); } });
    r.stop = (f = 0.12) => { if (r.dead) return; r.dead = true; rigs.delete(r); const t = E.now(); out.gain.setTargetAtTime(0, t, f / 3.5); halt(r.srcs, t + f * 2.2); halt(r.live, t + f * 2.2); if (!offline) setTimeout(() => r.nodes.forEach(n => n.disconnect()), f * 2200 + 150); };
    rigs.add(r);
    return r;
  };
  E.loop = (name, params) => {
    const [level, o, build] = LOOP[name], r = rig(level, o, sfx, 0.15);
    r.p = params; r.apply = build(E, r); r.apply(r.p); r.at = E.now();
    r.fade.gain.setTargetAtTime(1, E.now(), 0.03);
    r.set = p => { r.p = p; if (E.now() - r.at > 0.035) { r.at = E.now(); r.apply(p); } else r.dirty = true; };
    r.pump();
    return r;
  };
  E.bed = name => { const [level, o, build] = BED[name], r = rig(level, o, under, 0.75); build(E, r); r.fade.gain.setTargetAtTime(1, E.now(), 0.5); r.pump(); return r; };
  E.pump = () => rigs.forEach(r => r.pump());
  E.silence = () => { [...rigs].forEach(r => r.stop(0.02)); [...voices].forEach(free); for (const k in rooms) { rooms[k].clear(); delete rooms[k]; } under.gain.cancelScheduledValues(0); under.gain.value = 1; };
  return E;
}

/* recordings to prepare in the background, most wanted first; then what each bed and loop waits for */
const WARM = ("tap pick clink wet ice plop rush trickle pink ep ranat rbass thud brush squeeze whip foam spoonTap lid boil khim ding sparkle heartbeat stamp slide fizzy tick brown ens cymbal boom timp chime choirH choirL horn pizz harp "
  + "cauldron laugh comet rocks lava embers thunder coins birds rain crystals glass whale squeak quack splash tuba door whisper theremin kick clap hat ohat chick fbass").split(" ");
const NEED = {
  pour: "rush trickle", stir: "pink trickle wet clink", blend: "pink boil clink", bubble: "boil", fizz: "fizzy",
  mix: "pink ep ranat rbass thud brush khim", tension: "brown ens tick heartbeat cymbal", poison: "boil choirL pizz lava", galaxy: "ens chime comet", blackhole: "pink ens cymbal thud", volcano: "brown embers horn lava",
  fireworks: "ens boom embers chime", whale: "boil ens whale plop", ufo: "pizz theremin glass",
  gold: "ens harp coins", bloom: "pink ens harp birds", storm: "rain ep thunder", frost: "pink choirH glass crystals", zerog: "ens plop whale", duck: "tuba pizz ranat trickle squeak quack", ghost: "pink choirL theremin door whisper", disco: "kick clap hat ohat chick fbass ep",
};

/* the same file, opened as a worker, is the recording studio: synthesis never costs the page a frame */
const STUDIO = "chachan-diy-studio";
if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope && self.name === STUDIO) {
  self.onmessage = ({ data: { sr, list } }) => {
    const raw = {}, lib = (n, k) => raw[n + k] || (raw[n + k] = record(n, k, sr, lib)[0]);
    for (const [n, i] of list) { const d = record(n, i, sr, lib); self.postMessage([n, i, d], d.map(x => x.buffer)); }
  };
}

/* ------------------------------------------------------------------ the public face */
export const sound = (() => {
  const KEY = "chachan-diy-muted", P0 = { level: 0.7, pitch: 1, fill: 0 };
  let ctx = null, E = null, started = false, asleep = true, muted = null, ticker = 0, nap = 0, asked = 0, moodName = "off", bed = null, hooked = false, studio = null, idling = false, noWorker = false, unlocked = false;
  const loops = new Map(); // what the game wants running, whether or not we may sound now
  const isMuted = () => { if (muted === null) { muted = false; try { muted = localStorage.getItem(KEY) === "1"; } catch (e) {} } return muted; };
  const hidden = () => typeof document !== "undefined" && document.hidden;
  const live = () => E && !asleep && (ctx.state === "running" || Date.now() - asked < 600);
  const resume = () => { asked = Date.now(); try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {} };

  const tick = () => { if (ctx.state === "running") E.pump(); };
  const pulse = () => { const need = E && !asleep && E.rigs.size > 0; if (need && !ticker) ticker = setInterval(() => { tick(); if (!E.rigs.size) pulse(); }, 60); else if (!need && ticker) { clearInterval(ticker); ticker = 0; } };

  /* background recording: worker first, idle slices of the page if workers are not allowed here */
  const missing = () => { const q = []; WARM.forEach(n => { for (let i = 0; i < regs(n); i++) if (!CACHE.has(`${ctx.sampleRate}|${n}|${i}`)) q.push([n, i]); }); return q; };
  const idleWarm = () => {
    if (idling) return; idling = true;
    const next = typeof requestIdleCallback === "function" ? f => requestIdleCallback(f, { timeout: 2000 }) : f => setTimeout(f, 80);
    const step = () => { const j = asleep ? null : missing()[0]; if (!j) { idling = false; return; } E.lib(j[0], j[1]); next(step); };
    next(step);
  };
  const warm = () => {
    if (studio || idling) return;
    const list = missing(); if (!list.length) return;
    if (noWorker) return idleWarm();
    const giveUp = () => { noWorker = true; rest(); if (!asleep) idleWarm(); };
    try {
      studio = new Worker(import.meta.url, { type: "module", name: STUDIO });
      let left = list.length; const dog = setTimeout(giveUp, 6000);
      studio.onmessage = e => { clearTimeout(dog); E.accept(...e.data); if (!--left) rest(); };
      studio.onerror = () => { clearTimeout(dog); giveUp(); };
      studio.dog = dog; studio.postMessage({ sr: ctx.sampleRate, list });
    } catch (e) { giveUp(); }
  };
  const rest = () => { if (studio) { clearTimeout(studio.dog); studio.terminate(); studio = null; } };
  /* start a loop or bed once its recordings are in, rather than freezing a frame to make them */
  const ready = (name, go, still, waited = 0) => {
    if (!still()) return;
    if (waited >= 4000 || (!studio && !idling) || NEED[name].split(" ").every(E.has)) { try { go(); } catch (e) {} pulse(); return; }
    setTimeout(() => ready(name, go, still, waited + 60), 60);
  };
  const startLoop = (name, l) => ready(name, () => { l.rig = E.loop(name, l.p); }, () => !asleep && loops.get(name) === l && !l.rig);
  const startBed = () => { const n = moodName; if (BED[n]) ready(n, () => { bed = E.bed(n); }, () => !asleep && moodName === n && !bed); };

  const wake = () => {
    if (!started || isMuted() || hidden()) return;
    clearTimeout(nap); nap = 0;
    if (!build()) return;
    if (!unlocked) { unlocked = true; const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start(0); } // unlocks older iOS
    if (ctx.state !== "running") resume();
    if (!asleep) return;
    asleep = false;
    E.master.gain.cancelScheduledValues(0); E.master.gain.setTargetAtTime(1, ctx.currentTime, 0.03);
    warm();
    loops.forEach((l, name) => startLoop(name, l));
    startBed(); pulse();
  };
  /* the context and its reverbs take a moment to make: prepare() does it while the page is still loading */
  const build = () => {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
      try { ctx = new AC({ latencyHint: "interactive" }); } catch (e) { try { ctx = new AC(); } catch (e2) { ctx = null; return false; } }
      const small = (navigator.hardwareConcurrency || 4) <= 4 || (typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches);
      E = createEngine(ctx, { maxVoices: small ? 12 : 20 });
    }
    return true;
  };
  const sleep = () => {
    if (!ctx || asleep) return;
    asleep = true; pulse(); rest();
    E.master.gain.cancelScheduledValues(0); E.master.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    nap = setTimeout(() => { nap = 0; E.silence(); bed = null; loops.forEach(l => { l.rig = null; }); try { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }, 130);
  };
  /* waking during the short fade-out must not leave the old rigs hanging */
  const rouse = () => { if (nap) { clearTimeout(nap); nap = 0; E.silence(); bed = null; loops.forEach(l => { l.rig = null; }); } wake(); };

  const hook = () => {
    if (hooked || typeof document === "undefined") return; hooked = true;
    document.addEventListener("visibilitychange", () => (hidden() ? sleep() : rouse()));
    window.addEventListener("pagehide", sleep); window.addEventListener("pageshow", rouse);
    const poke = () => { if (ctx && !asleep && ctx.state !== "running") resume(); }; // calls, Siri and tab switches interrupt iOS audio
    ["touchend", "pointerup", "keydown"].forEach(e => window.addEventListener(e, poke, { passive: true, capture: true }));
  };

  const api = {
    prepare() { if (ctx || isMuted() || hidden()) return; try { if (build()) warm(); } catch (e) {} },
    start() { started = true; hook(); rouse(); },
    get muted() { return isMuted(); },
    mute(on) { muted = !!on; try { localStorage.setItem(KEY, muted ? "1" : "0"); } catch (e) {} if (muted) sleep(); else rouse(); },
    play(name, opts) { if (live() && SHOT[name]) try { E.play(name, opts || {}); } catch (e) {} },
    loop(name, on = true, opts) {
      if (!LOOP[name]) return { set() {}, stop() {} };
      let l = loops.get(name);
      if (!on) { if (l) l.handle.stop(); return { set() {}, stop() {} }; }
      if (l) { l.handle.set(opts); return l.handle; }
      l = { p: { ...P0 }, rig: null }; const merge = o => { l.p = { ...l.p }; for (const k in o || {}) if (k in P0 && Number.isFinite(+o[k])) l.p[k] = k === "pitch" ? clamp(+o[k], 0.25, 4) : clamp(+o[k], 0, 1); };
      l.handle = { set(o) { merge(o); if (l.rig && !l.rig.dead) l.rig.set(l.p); }, stop() { if (loops.get(name) === l) loops.delete(name); if (l.rig) l.rig.stop(0.14); l.rig = null; } };
      merge(opts); loops.set(name, l);
      if (live()) startLoop(name, l);
      return l.handle;
    },
    mood(name) {
      if (name !== "off" && !BED[name]) return;
      if (name === moodName && (bed || name === "off")) return;
      moodName = name;
      if (bed) { bed.stop(1.1); bed = null; }
      if (live()) startBed();
    },
  };
  return api;
})();

/* names, for tests and tools */
export const names = { shots: Object.keys(SHOT), loops: Object.keys(LOOP), moods: Object.keys(BED), reactions: REACTIONS };
