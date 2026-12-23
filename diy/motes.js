// Everything small that flies: smoke, petals, snow, gold leaf, sparks, bubbles, drops. One draw call.
import { T, N as S } from "./lib/three.js";
import { CUP, wall } from "./fluid.js";
const { Fn, vec2, vec3, vec4, float, uniform, texture, uv, attribute, mix, smoothstep, max, min, dot, normalize, sin, cos, cross, positionWorld, cameraPosition, varying } = S;
export const KIND = { glow: 0, smoke: 1, petal: 2, bubble: 3, snow: 4, gold: 5, star: 6, paper: 7, drop: 8, ring: 9, leaf: 10, note: 11 };
const MAX = 2100, rnd = Math.random, R = (a, b) => a + (b - a) * rnd();

export class Motes {
  constructor(bar) {
    this.bar = bar; this.p = []; this.free = MAX; const geo = this.geo = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(2, 2); geo.index = q.index; geo.setAttribute("position", q.attributes.position); geo.setAttribute("uv", q.attributes.uv);
    const at = (n) => { const a = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(T.DynamicDrawUsage); geo.setAttribute(n, a); return a; }; this.a = at("aPos"); this.b = at("aCol"); this.c = at("aRot"); geo.instanceCount = 0;
    const atlas = texture(drawAtlas()), P = attribute("aPos", "vec4"), C = attribute("aCol", "vec4"), Q = attribute("aRot", "vec4"), v = S.positionLocal, cs = cos(Q.x), sn = sin(Q.x);
    // Q: spin, flip (turning over like a petal), kind + additive share, stretch
    const flat = vec2(v.x.mul(cs).sub(v.y.mul(sn).mul(Q.w)), v.x.mul(sn).add(v.y.mul(cs).mul(Q.w))), fold = cos(Q.y), m = new T.NodeMaterial(); m.positionNode = P.xyz.add(vec3(flat.x.mul(fold), flat.y, flat.x.mul(sin(Q.y))).mul(P.w));
    const vC = varying(C), vQ = varying(Q), kind = vQ.z.add(0.004).floor(), add = max(vQ.z.sub(kind), 0).mul(1.02);
    const env = bar.stage.env, fu = bar.fluid.u;
    m.fragmentNode = Fn(() => { const cell = vec2(kind.mod(4), kind.div(4).floor()), t = atlas.sample(cell.add(uv().mul(vec2(1, -1)).add(vec2(0, 1)).mul(0.98).add(0.01)).div(vec2(4, 3))), a = t.a.mul(vC.a).toVar(), c = t.rgb.mul(vC.rgb).toVar();
      const metal = S.step(4.5, kind).mul(S.step(kind, 5.5)), n = normalize(vec3(sin(vQ.y).mul(0.9).add(uv().x.sub(0.5).mul(0.6)), sin(vQ.x).mul(0.5).add(uv().y.sub(0.5).mul(0.5)), 1)); c.assign(mix(c, env(S.reflect(vec3(0, -0.2, -1), n), 1).mul(1.3).add(fu.key.mul(max(dot(n, fu.keyDir), 0).pow(3))).mul(vC.rgb), metal));
      const near = smoothstep(-0.02, 0.05, positionWorld.y); a.mulAssign(near); return vec4(c.mul(a), a.mul(add.oneMinus())); })();
    m.transparent = true; m.depthWrite = false; m.side = T.DoubleSide; m.blending = T.CustomBlending; m.blendSrc = T.OneFactor; m.blendDst = T.OneMinusSrcAlphaFactor; m.blendSrcAlpha = T.OneFactor; m.blendDstAlpha = T.OneMinusSrcAlphaFactor;
    this.mesh = new T.Mesh(geo, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; bar.stage.scene.add(this.mesh);
  }
  // o: k kind, p, v, size, grow, col, a (opacity), life, add 0..1, spin, flip, g gravity, drag, wind, fade [in, out] shares of life, on(m, dt) each step
  add(o) { if (this.p.length >= MAX) return null; const m = { k: 0, p: [0, 0, 0], v: [0, 0, 0], size: 0.05, grow: 0, col: [1, 1, 1], a: 1, life: 1, add: 0, rot: rnd() * 6.28, spin: 0, turn: rnd() * 6.28, flip: 0, g: 0, drag: 0, wind: 0, fade: [0.1, 0.4], st: 1, t: 0, lit: 1, ...o }; this.p.push(m); return m; }
  clear() { this.p.length = 0; }
  splash(x, z, y, n, col, power = 1) { for (let i = 0; i < n; i++) { const a = rnd() * 6.28, s = R(0.2, 0.9) * power; this.add({ k: KIND.drop, p: [x, y, z], v: [Math.cos(a) * s * 0.5, R(1.0, 2.6) * power, Math.sin(a) * s * 0.5], size: R(0.006, 0.018), col, life: 1.2, g: 9.8, drop: true, fade: [0, 0.1] }); } }
  step(dt, t) {
    const P = this.p, lev = this.bar.level, fu = this.bar.fluid.u, L = [0, 1, 2].map((i) => { const k = ["x", "y", "z"][i]; return fu.key.value[k] * 0.55 + fu.amb.value[k] + fu.back.value[k] * 0.15 + fu.top.value[k] * 0.3 + fu.inner.value[k] * 0.4; }); let n = 0;
    for (let i = P.length - 1; i >= 0; i--) { const m = P[i]; m.t += dt; if (m.t > m.life) { P[i] = P[P.length - 1]; P.pop(); continue; }
      if (m.t < 0) continue; m.on?.(m, dt); const e = Math.exp(-m.drag * dt); m.v[1] -= m.g * dt; if (m.wind) { m.v[0] += Math.sin(m.p[1] * 2.1 + t * 1.3 + m.turn) * m.wind * dt; m.v[2] += Math.cos(m.p[0] * 2.3 + t * 1.1 + m.turn) * m.wind * dt; }
      for (let j = 0; j < 3; j++) { m.v[j] *= e; m.p[j] += m.v[j] * dt; } m.rot += m.spin * dt; m.turn += m.flip * dt; m.size = Math.max(0.0005, m.size + m.grow * dt);
      if (m.drop) { const r = Math.hypot(m.p[0], m.p[2]); if (m.p[1] < CUP.H && !m.out) { const w = wall(m.p[1]) - 0.01; if (r > w) { m.p[0] *= w / r; m.p[2] *= w / r; m.v[0] *= -0.2; m.v[2] *= -0.2; } if (m.p[1] < lev && m.v[1] < 0) { m.t = m.life; if (rnd() < 0.3) this.bar.cup.u && (this.bar.cup.drop.value.set(m.p[0] / 0.42, m.p[2] / 0.42, 0.05, 0.05)); } } else if (r > 0.47) m.out = true; if (m.out && m.p[1] < 0.01) { m.p[1] = 0.01; m.v = [0, 0, 0]; m.g = 0; m.st = 0.35; } } }
    P.sort((a, b) => a.p[2] - b.p[2]); const A = this.a.array, B = this.b.array, C = this.c.array;
    for (const m of P) { if (m.t < 0) continue; const k = m.t / m.life, f = Math.min(1, m.fade[0] ? k / m.fade[0] : 1) * Math.min(1, m.fade[1] ? (1 - k) / m.fade[1] : 1), o = n * 4, l = m.lit; A[o] = m.p[0]; A[o + 1] = m.p[1]; A[o + 2] = m.p[2]; A[o + 3] = m.size; for (let j = 0; j < 3; j++) B[o + j] = m.col[j] * (l ? L[j] : 1); B[o + 3] = m.a * f; C[o] = m.rot; C[o + 1] = m.turn * (m.flip ? 1 : 0); C[o + 2] = m.k + Math.min(0.98, m.add); C[o + 3] = m.st; n++; }
    this.geo.instanceCount = n; for (const a of [this.a, this.b, this.c]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } this.mesh.visible = n > 0;
  }
}
function drawAtlas() {
  const s = 128, c = document.createElement("canvas"); c.width = s * 4; c.height = s * 3; const g = c.getContext("2d"), cell = (i, fn) => { g.save(); g.beginPath(); g.rect((i % 4) * s, (i / 4 | 0) * s, s, s); g.clip(); g.translate((i % 4) * s + s / 2, (i / 4 | 0) * s + s / 2); fn(); g.restore(); }, rad = (r, st) => { const f = g.createRadialGradient(0, 0, 0, 0, 0, r); st.forEach(([o, k]) => f.addColorStop(o, k)); return f; }, w = (a) => `rgba(255,255,255,${a})`, disc = (r, f) => { g.fillStyle = f; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); };
  cell(0, () => disc(62, rad(62, [[0, w(1)], [0.12, w(.7)], [0.35, w(.2)], [1, w(0)]])));
  cell(1, () => { let a = 7; const q = () => (a = a * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 46; i++) { const an = q() * 6.28, d = q() ** .7 * 34, r = 10 + q() * 20; g.save(); g.translate(Math.cos(an) * d, Math.sin(an) * d); disc(r, rad(r, [[0, w(.13)], [1, w(0)]])); g.restore(); } disc(56, rad(56, [[0, w(.32)], [1, w(0)]])); });
  cell(2, () => { g.beginPath(); g.moveTo(0, 52); g.bezierCurveTo(-46, 26, -42, -34, -10, -50); g.quadraticCurveTo(0, -40, 10, -50); g.bezierCurveTo(42, -34, 46, 26, 0, 52); const f = g.createLinearGradient(0, -50, 0, 52); f.addColorStop(0, "rgb(255,255,255)"); f.addColorStop(.7, "rgb(246,238,226)"); f.addColorStop(1, "rgb(214,206,150)"); g.fillStyle = f; g.fill(); g.clip(); g.strokeStyle = "rgba(150,130,110,.22)"; g.lineWidth = 1.5; for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(0, 52); g.quadraticCurveTo(i * 11, 0, i * 9, -50); g.stroke(); } });
  cell(3, () => { disc(56, rad(56, [[0, w(.02)], [.72, w(.05)], [.9, w(.42)], [.97, w(.75)], [1, w(0)]])); g.save(); g.translate(-20, -24); disc(13, rad(13, [[0, w(1)], [.5, w(.6)], [1, w(0)]])); g.restore(); g.save(); g.translate(22, 24); disc(8, rad(8, [[0, w(.7)], [1, w(0)]])); g.restore(); });
  cell(4, () => { g.strokeStyle = w(.95); g.lineCap = "round"; for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 3); g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -54); g.moveTo(0, -24); g.lineTo(-12, -38); g.moveTo(0, -24); g.lineTo(12, -38); g.moveTo(0, -40); g.lineTo(-9, -50); g.moveTo(0, -40); g.lineTo(9, -50); g.stroke(); g.restore(); } });
  cell(5, () => { g.beginPath(); [[-44, -14], [-26, -44], [2, -36], [30, -50], [48, -16], [36, 12], [44, 38], [8, 50], [-20, 36], [-50, 30]].forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](x, y)); g.closePath(); g.fillStyle = "#fff"; g.fill(); });
  cell(6, () => { disc(60, rad(60, [[0, w(.9)], [.07, w(.55)], [.25, w(.1)], [1, w(0)]])); for (const [x, y] of [[60, 2.2], [2.2, 60]]) { g.save(); g.scale(x / 60, y / 60); disc(60, rad(60, [[0, w(1)], [.4, w(.55)], [1, w(0)]])); g.restore(); } });
  cell(7, () => { g.fillStyle = "#fff"; g.fillRect(-34, -22, 68, 44); });
  cell(8, () => { disc(50, rad(50, [[0, w(.55)], [.7, w(.75)], [.92, w(1)], [1, w(0)]])); g.save(); g.translate(-15, -18); disc(15, rad(15, [[0, "rgba(255,255,255,1)"], [1, w(0)]])); g.restore(); });
  cell(9, () => { g.strokeStyle = w(.9); g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 52, 0, 7); g.stroke(); disc(60, rad(60, [[0, w(0)], [.75, w(.0)], [.87, w(.35)], [1, w(0)]])); });
  cell(10, () => { g.beginPath(); g.moveTo(0, 56); g.bezierCurveTo(-34, 22, -28, -26, 0, -56); g.bezierCurveTo(28, -26, 34, 22, 0, 56); g.fillStyle = "#fff"; g.fill(); g.strokeStyle = "rgba(60,70,30,.5)"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 56); g.lineTo(0, -50); g.stroke(); });
  cell(11, () => { g.fillStyle = "#fff"; g.beginPath(); g.ellipse(-14, 34, 20, 15, -.4, 0, 7); g.fill(); g.fillRect(1, -44, 7, 78); g.beginPath(); g.moveTo(4, -44); g.bezierCurveTo(14, -20, 44, -18, 34, 12); g.bezierCurveTo(32, -8, 14, -8, 4, -14); g.fill(); });
  const t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.flipY = false; t.premultiplyAlpha = false; t.anisotropy = 2; return t;
}
// points inside a drawing, for smoke that gathers into a shape. fn draws in white on a 200 x 200 canvas
export function points(n, fn) { const c = document.createElement("canvas"); c.width = c.height = 200; const g = c.getContext("2d", { willReadFrequently: true }); fn(g); const d = g.getImageData(0, 0, 200, 200).data, out = []; let tries = 0; while (out.length < n && tries++ < 60000) { const x = rnd() * 200 | 0, y = rnd() * 200 | 0; if (d[(y * 200 + x) * 4] > 128 && d[(y * 200 + x) * 4 + 3] > 128) out.push([(x - 100) / 100, (100 - y) / 100]); } return out; }
