// The bar: owns the renderer and everything on the counter, and knows how to pour, drop, stir and shake.
import { T, N as S } from "./lib/three.js";
import { Fluid, CUP, wall } from "./fluid.js";
import { Cup, optics } from "./cup.js";
import { Stage } from "./stage.js";
import { Bits } from "./bits.js";
import { Motes, KIND } from "./motes.js";
import { Stream } from "./pour.js";
import { Show } from "./fx.js";

const TIER = {
  high: { n: 64, m: 96, cols: 12, dn: 96, dm: 128, dcols: 16, ln: 32, lm: 48, lcols: 8, ls: 9, jac: 9, curl: true, steps: 44, cupW: 720, msaa: 4, dpr: 2, small: false },
  mid: { n: 48, m: 72, cols: 9, dn: 64, dm: 96, dcols: 12, ln: 24, lm: 36, lcols: 6, ls: 7, jac: 6, curl: true, steps: 32, cupW: 460, msaa: 4, dpr: 1.5, small: false },
  low: { n: 40, m: 60, cols: 10, dn: 48, dm: 72, dcols: 9, ln: 16, lm: 24, lcols: 6, ls: 6, jac: 4, curl: false, steps: 22, cupW: 320, msaa: 0, dpr: 1.25, small: true },
};
export class Bar {
  static async make(canvas, { tier, gl = false, sound = null } = {}) {
    const r = new T.WebGPURenderer({ canvas, antialias: false, forceWebGL: gl, powerPreference: "high-performance", alpha: false }); await r.init();
    r.toneMapping = T.NoToneMapping; r.outputColorSpace = T.LinearSRGBColorSpace; r.autoClear = true; r.setClearColor(0, 1);
    const b = new Bar(); b.r = r; b.gpu = !!r.backend.isWebGPUBackend; const phone = matchMedia("(pointer:coarse)").matches; b.tier = tier || (phone ? (b.gpu ? "mid" : "low") : b.gpu ? "high" : "mid"); b.q = TIER[b.tier];
    b.stage = new Stage(r, b.q); b.fluid = new Fluid(r, b.q); b.cup = new Cup(r, b.fluid, b.stage, b.q); b.bits = new Bits(b); b.motes = new Motes(b); b.stream = new Stream(b); b.show = new Show(b, sound); b.stage.scene.add(b.cup.back, b.cup.near, b.cup.front); b.stage.tCup = b.cup.tIn;
    await b.stage.load(); b.reset(); b.resize(); return b;
  }
  constructor() { this.light = { window: [.42, .50, .66], lamp: [1, .80, .55], glow: [0, 0, 0], flash: [0, 0, 0] }; this.time = 0; this.level = CUP.Y0 + 0.001; this.swirl = 0; this.churn = 0; this.lift = 0; this.pours = []; this.amount = [0, 0, 0, 0]; this.mix = [{}, {}, {}, {}]; this.moving = 0; this.tasks = []; }
  reset() { this.fluid.ready = false; this.bits.clear(); this.motes.clear(); this.level = CUP.Y0 + 0.001; this.amount = [0, 0, 0, 0]; this.mix = [{}, {}, {}, {}]; this.pours = []; this.swirl = this.churn = 0; const u = this.cup.u; u.front.value = u.foam.value = u.dew.value = u.frost.value = u.slush.value = 0; for (const k of ["veins", "nebula", "cells", "stripes"]) u[k].value = 0; this.fluid.u.rate.value = 0; this.fluid.u.layer.value = 0; this.fluid.u.inner.value.set(0, 0, 0); u.ghost.value = 1; }
  resize() { const c = this.r.domElement, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight; this.stage.resize(w, h, Math.min(devicePixelRatio || 1, this.q.dpr)); }
  // ch 0,1 teas · 2 milk · 3 sweet. up: how much the drink rises. secs: how long the stream runs
  pour(ch, id, { up = 0.5, secs = 1.6, rate = 0, x = 0.07, z = 0.05, r = 0.035, v = 3.2, deep = 0.45, dye = 1 } = {}) { const M = this.mix[ch]; M[id] = M[id] || 1e-4; this.cup.setLiquid(ch, M); return new Promise((done) => this.pours.push({ ch, id, up, secs, rate, x, z, r, v, deep, dye, t: 0, done })); }
  // roughly what colour the drink is now, for drops that jump out of it
  tint() { const s = this.share(), u = this.cup.u, c = [0, 0, 0]; for (let i = 0; i < 4; i++) { const A = u.A[i].value; [A.x, A.y, A.z].forEach((v, j) => (c[j] += v * s[i])); } const m = Math.min(1, s[2] * 3); return c.map((v, j) => (Math.exp(-v * 0.32) * (1 - m) + m * [1, .82, .62][j]) * 0.9); }
  endPour() { const P = this.pours[0]; if (P) P.secs = Math.min(P.secs, P.t + 0.12); }
  // the drink's own colour under white light, as the cup shows it
  body() { const s = this.share(), u = this.cup.u, S = u.s.value.toArray().reduce((a, v, i) => a + v * s[i], 0) + .4; return ["x", "y", "z"].map((k) => { const q = u.K.reduce((a, v, i) => a + v.value[k] * s[i], 0) / S; return 1 + q - Math.sqrt(q * q + 2 * q); }); }
  share() { const s = this.amount.reduce((a, b) => a + b, 0) || 1; return this.amount.map((v) => v / s); }
  update(dt) {
    dt = Math.min(dt, 1 / 24); this.time += dt; const f = this.fluid, u = f.u, c = this.cup, P = this.pours[0]; u.jet.value.w = 0; u.rise.value = 0;
    if (P) { P.t += dt; const on = Math.min(1, P.t / 0.12) * Math.min(1, Math.max(0, (P.secs - P.t) / 0.15)); const spd = P.rate || P.up / P.secs, d = spd * dt; if (!P.t0) { P.t0 = 1; P.first = !this.amount.some((v) => v > 0.01); } if (P.first) { u.goal.value.set(0, 0, 0, 0).setComponent(P.ch, P.dye); u.rate.value = P.t < P.secs - 0.1 ? 60 : 0; } u.rise.value = spd * on; this.level = Math.min(1.78, this.level + d); const add = d * wall(this.level) ** 2 / 0.13; this.amount[P.ch] += add; this.mix[P.ch][P.id] += add; if (Object.keys(this.mix[P.ch]).length > 1) c.setLiquid(P.ch, this.mix[P.ch]); const w = Math.sin(this.time * 9) * 0.012; u.jet.value.set(P.x + w, P.z + Math.cos(this.time * 7) * 0.012, P.r, on * 0.9); u.jetV.value = P.v; u.jetDeep.value = P.deep; u.jetDye.value.set(0, 0, 0, 0).setComponent(P.ch, P.dye); c.drop.value.set(P.x / 0.42, P.z / 0.42, 0.10, 0.02 * on); this.moving = 6; if (P.t >= P.secs) { this.pours.shift(); P.done(); } }
    u.level.value = this.level; u.mean.value.set(...this.share()); u.swirl.value = this.swirl; u.churn.value = this.churn; this.moving -= dt;
    for (const t of [...this.tasks]) if (t(dt) === false) this.tasks.splice(this.tasks.indexOf(t), 1);
    this.show.update(dt); this.stream.step(dt, this.time); this.motes.step(dt, this.time); this.lights(); f.step(dt, this.level > 0.05); c.ripple();
    this.bits.step(dt, { level: this.level, swirl: this.swirl, churn: this.churn, lift: this.lift, void: this.void, onSplash: (b) => { c.drop.value.set(b.p.x / 0.42, b.p.z / 0.42, Math.max(0.05, b.r * 1.1 / 0.42), b.id === "ice" ? 0.22 : 0.05); if (!b.quiet) this.motes.splash(b.p.x, b.p.z, this.level + 0.01, b.id === "ice" ? 7 : Math.random() < 0.25 ? 2 : 0, this.tint(), b.id === "ice" ? 0.9 : 0.5); this.onSplash?.(b); } });
  }
  lights() {
    const s = this.stage, u = this.fluid.u, L = this.light, set = (v, a, k) => v.value.set(a[0] * k, a[1] * k, a[2] * k); ["window", "lamp", "glow", "flash"].forEach((g, i) => s.tint[i].value.set(...L[g]));
    const w = L.window, l = L.lamp, g = L.glow, f = L.flash; u.key.value.set(w[0] * 1.5 + l[0] * .40, w[1] * 1.5 + l[1] * .40, w[2] * 1.5 + l[2] * .40); set(u.back, l, .95); u.amb.value.set(w[0] * .30 + l[0] * .12 + f[0] * .22, w[1] * .30 + l[1] * .12 + f[1] * .22, w[2] * .30 + l[2] * .12 + f[2] * .22); set(u.top, f, 1.2);
  }
  // draw one frame with everything that can ever appear, so the graphics card builds its programs before play starts
  async warm() {
    const back = []; for (const sc of [this.stage.scene, this.bits.solids, this.bits.iceScene]) sc.traverse((o) => { if (!o.visible) { back.push(() => (o.visible = false)); o.visible = true; } if (o.isInstancedMesh && !o.count) { back.push(() => (o.count = 0)); o.count = 1; } else if (o.geometry?.isInstancedBufferGeometry && !o.geometry.instanceCount) { back.push(() => (o.geometry.instanceCount = 0)); o.geometry.instanceCount = 1; } });
    for (let k = 0; k < 2; k++) { this.update(1 / 60); this.render(); } for (const f of back) f(); this.render(); try { await this.r.backend.device?.queue?.onSubmittedWorkDone?.(); } catch {}
  }
  render() { const s = this.stage; s.u.time.value = this.time % 97; s.frame(); if (s.u.warp.value) { const [x, y] = s.toScreen(0, 1.05, 0); s.u.centre.value.set(x / s.w, y / s.h); } s.drawRoom(); this.cup.draw(s.cam.position, this.bits.solids, this.bits.iceScene); s.draw(); }
}
