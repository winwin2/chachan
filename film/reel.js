/* Scroll film. Plays pre-rendered frames forwards and backwards as the page scrolls.
   - a coarse pass (every 8th frame) loads first so every scroll position has a picture; full detail follows the reader
   - only a small window of frames stays decoded, so memory is flat however long the film is
   - the canvas always matches real device pixels: sharpness is never traded away silently
   - between two frames it draws the moment in between, from a small file that says how each part of the picture moves (see paint.js), so motion is as smooth as the screen allows */
import { painter, flowFile } from "./paint.js";
export class Reel {
  constructor(canvas, { count, cuts = [], only = null, window: win = 10, reach = 44 }) {
    Object.assign(this, { canvas, count, cuts, only, win, reach });
    this.gl = painter(canvas, () => (this.dirty = true)); if (!this.gl) this.ctx = canvas.getContext("2d", { alpha: false }); this.since = 0;
    this.goal = this.at = 0; this.focus = [0.5, 0.5]; this.onframe = null;
  }

  use(dir, ext = "avif") { // choose a set of frames (orientation + size); safe to call again on resize
    if (dir === this.dir) return this.fit();
    this.dir = dir; this.ext = ext; this.gen = (this.gen || 0) + 1; this.bits?.forEach((b) => b.close());
    this.blobs = new Array(this.count); this.bits = new Map(); this.decoding = new Set(); this.wanted = new Set(); this.drawn = null; this.dirty = true; this.gl?.clear(); this.flow = null;
    if (this.gl && !this.only) { const g = this.gen; flowFile(dir).then((f) => { if (g === this.gen && f?.pairs === this.count - 1) { this.flow = f; this.warm = true; this.dirty = true; } }).catch(() => {}); }
    this.coarse = []; const seen = new Set();
    for (const s of [this.count >> 2, 32, 16, 8]) for (let i = 0; i < this.count; i += s) if (!seen.has(i)) { seen.add(i); this.coarse.push(i); }
    this.fit(); for (let i = 0; i < 8; i++) this.pull(this.gen);
  }
  fit() {
    const r = this.canvas.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 3), w = Math.round(r.width * k), h = Math.round(r.height * k);
    if (w && h && (w !== this.canvas.width || h !== this.canvas.height)) { this.canvas.width = w; this.canvas.height = h; }
    if (this.ctx) { this.ctx.imageSmoothingEnabled = true; this.ctx.imageSmoothingQuality = "high"; } this.dirty = true;
  }

  next() { // frames around the reader first, then the coarse pass
    const n = Math.round(this.goal), free = (i) => i >= 0 && i < this.count && (!this.only || this.only.has(i)) && !this.blobs[i] && !this.wanted.has(i);
    if (this.coarse.length && (this.coarseTurn = !this.coarseTurn)) { while (this.coarse.length) { const i = this.coarse.shift(); if (free(i)) return i; } }
    for (let d = 0; d <= this.reach; d++) { if (free(n + d)) return n + d; if (d < this.reach / 2 && free(n - d)) return n - d; }
    while (this.coarse.length) { const i = this.coarse.shift(); if (free(i)) return i; }
    return -1;
  }
  async pull(gen) {
    while (gen === this.gen) {
      const i = this.next(); if (i < 0) { await new Promise((r) => setTimeout(r, 120)); continue; }
      this.wanted.add(i);
      try { const r = await fetch(`${this.dir}/${String(i).padStart(4, "0")}.${this.ext}`); if (!r.ok) throw 0; const b = await r.blob(); if (gen !== this.gen) return; this.blobs[i] = b; this.dirty = true; }
      catch { await new Promise((r) => setTimeout(r, 900)); }
      this.wanted.delete(i);
    }
  }
  async decode(i) {
    if (!this.blobs[i] || this.bits.has(i) || this.decoding.has(i)) return;
    const gen = this.gen; this.decoding.add(i);
    try { const b = await (this.gl ? createImageBitmap(this.blobs[i], { premultiplyAlpha: "premultiply", colorSpaceConversion: "none" }) : createImageBitmap(this.blobs[i])); if (gen === this.gen) { this.bits.set(i, b); this.dirty = true; } else b.close(); } catch {}
    this.decoding.delete(i);
  }
  async prepare(i) { this.pin = i; for (let n = 0; n < 60 && !this.bits.has(i); n++) { this.decode(i); await new Promise((r) => setTimeout(r, 15)); } } // have a far-off frame ready to show at once
  near(i, lo, hi, has) { for (let d = 0; d < this.count; d++) { if (i - d >= lo && has(i - d)) return i - d; if (i + d <= hi && has(i + d)) return i + d; } return -1; }
  moment(x, lo, hi, has) { // what to show at x: one frame, or two and how far along
    x = Math.max(lo, Math.min(hi, x)); let i = Math.floor(x), t = x - i; if (t > 0.996) { i++; t = 0; }
    if (t > 0.004 && this.flow && has(i) && has(i + 1)) return { i, t }; const n = this.near(Math.round(x), lo, hi, has); return n < 0 ? null : { i: n, t: 0 };
  }
  paint({ i, t }, alpha) {
    if (this.gl) return this.gl.draw(i, t, alpha, (k) => this.bits.get(k), this.flow, this.focus);
    const img = this.bits.get(i), { width: W, height: H } = this.canvas, s = Math.max(W / img.width, H / img.height), w = img.width * s, h = img.height * s;
    this.ctx.globalAlpha = alpha; this.ctx.drawImage(img, Math.min(0, Math.max(W - w, W / 2 - w * this.focus[0])), Math.min(0, Math.max(H - h, H / 2 - h * this.focus[1])), w, h); this.ctx.globalAlpha = 1;
  }

  tick(dt) {
    const gap = this.goal - this.at; this.at = Math.abs(gap) < 0.02 ? this.goal : this.at + gap * (1 - Math.exp(-dt * 10));
    const x = Math.max(0, Math.min(this.count - 1, this.at)), dir = gap < 0 ? -1 : 1;
    // one frame normally; two during a dissolve between shots
    let lo = 0, hi = this.count - 1, second = null;
    for (const c of this.cuts) { if (x < c.at - 0.5) hi = Math.min(hi, c.at - 1); else lo = Math.max(lo, c.at);
      if (Math.abs(x - (c.at - 0.5)) < c.width / 2) { const t = (x - (c.at - 0.5)) / c.width + 0.5; second = { c, a: t * t * (3 - 2 * t) }; } }
    const f = Math.round(x), has = (k) => this.bits.has(k), got = (k) => !!this.blobs[k];
    for (let d = 0; d <= this.win; d++) { this.decode(f + d * dir); if (d < 5) this.decode(f - d * dir); }
    const est = this.near(f, lo, hi, got); if (est >= 0) this.decode(est);
    let layers;
    if (second) { const { c, a } = second, p = Math.min(f, c.at - 1), q = Math.max(f, c.at); this.decode(this.near(p, 0, c.at - 1, got)); this.decode(this.near(q, c.at, this.count - 1, got)); layers = [[this.moment(x, 0, c.at - 1, has), 1], [this.moment(x, c.at, this.count - 1, has), a]].filter(([m]) => m); }
    else { const m = this.moment(x, lo, hi, has); layers = m ? [[m, 1]] : []; }
    if (this.bits.size > this.win * 2) for (const [k, b] of this.bits) if (Math.abs(k - f) > this.win * 1.2 && k !== this.pin && !layers.some(([m]) => m.i === k)) { b.close(); this.bits.delete(k); }
    const key = layers.map(([m, a]) => m.i + "+" + m.t.toFixed(3) + ":" + a.toFixed(3)).join(); this.since += dt;
    if (this.warm && has(f) && has(f + 1)) { this.warm = false; this.gl.draw(f, 0.5, 1, (k) => this.bits.get(k), this.flow, this.focus); this.dirty = true; }
    if (layers.length && (this.dirty || (key !== this.drawn && (this.since > 0.007 || this.at === this.goal)))) { layers.forEach(([m, a]) => this.paint(m, a)); this.drawn = key; this.dirty = false; this.since = 0; this.canvas.classList.add("on"); this.gl?.ahead([Math.floor(x) + (dir > 0 ? 2 : -1)], (k) => this.bits.get(k)); }
    else if (this.at === this.goal && this.flow) this.gl.ahead([f + 1, f - 1, f + 2], (k) => this.bits.get(k)); // resting: have both ways out ready
    this.onframe?.(x);
  }
}
