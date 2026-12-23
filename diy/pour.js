// The stream between a spout and the drink: a thread of real liquid that thins as it falls, wobbles, and lets go at the end.
import { T, N as S } from "./lib/three.js";
import { LIQUID } from "./cup.js";
const { Fn, If, vec2, vec3, vec4, float, uniform, uv, positionLocal, positionWorld, cameraPosition, varying, mix, smoothstep, max, min, sin, cos, exp, dot, normalize, reflect, sqrt, pow } = S;
export const FLOW = { tea: { r: 0.034, a: 0.42, wob: 1, v: 3.2 }, milk: { r: 0.037, a: 0.40, wob: 0.9, v: 3.0 }, syrup: { r: 0.027, a: 0.55, wob: 0.35, v: 1.6 }, condensed: { r: 0.034, a: 0.7, wob: 0.5, v: 0.9 }, honey: { r: 0.031, a: 0.65, wob: 0.6, v: 1.0 } };
export class Stream {
  constructor(bar) {
    const fu = bar.fluid.u, env = bar.stage.env, u = this.u = { from: uniform(new T.Vector3(0, 3, 0)), to: uniform(new T.Vector3()), r: uniform(0.03), a: uniform(0.4), wob: uniform(1), head: uniform(0), tail: uniform(0), t: uniform(0), A: uniform(new T.Vector3()), C: uniform(new T.Vector3(1, 1, 1)), s: uniform(0) };
    const geo = new T.CylinderGeometry(1, 1, 1, 14, 56, true); geo.translate(0, 0.5, 0); const k = positionLocal.y.oneMinus(), fall = k.mul(u.a).add(k.mul(k).mul(float(1).sub(u.a))), vel = u.a.add(k.mul(float(1).sub(u.a)).mul(2));
    const w = sin(k.mul(11).sub(u.t.mul(17))).mul(0.6).add(sin(k.mul(23).sub(u.t.mul(29))).mul(0.4)), neck = sin(k.mul(31).sub(u.t.mul(37))).mul(0.16).mul(k).add(1), end = smoothstep(0, 0.05, k.sub(u.tail)).mul(smoothstep(0, 0.03, u.head.sub(k)));
    const lip = float(1).add(exp(k.mul(-22)).mul(0.55)), foot = float(1).add(exp(k.oneMinus().mul(-26)).mul(0.8)), rad = u.r.mul(sqrt(u.a.div(vel)).mul(1.12)).mul(neck).mul(lip).mul(foot).mul(end);
    const c = vec3(mix(u.from.x, u.to.x, k), mix(u.from.y, u.to.y, fall), mix(u.from.z, u.to.z, k)).add(vec3(w, 0, w.mul(0.6)).mul(k).mul(u.wob).mul(0.010)), side = positionLocal.xz, on = varying(end), m = new T.NodeMaterial();
    m.positionNode = c.add(vec3(side.x, 0, side.y).mul(rad)); const N0 = varying(vec3(side.x, 0.05, side.y)), R = varying(rad);
    m.fragmentNode = Fn(() => { S.Discard(on.lessThan(0.02)); const V = normalize(positionWorld.sub(cameraPosition)), n = normalize(N0), cs = max(dot(n, V.negate()), 0), thick = cs.mul(R).mul(2), wrap = (d) => dot(n, d).mul(0.5).add(0.5), light = fu.key.mul(wrap(fu.keyDir)).add(fu.back.mul(pow(wrap(fu.backDir), 1.5)).mul(0.8)).add(fu.amb).add(fu.top.mul(0.4)).add(fu.inner.mul(0.3));
      const thru = env(S.refract(V, n, 0.75), 1.5).mul(0.9).add(light.mul(0.05)), tr = exp(u.A.mul(thick).mul(-24)), op = exp(u.s.mul(thick).mul(-3.2)), fr = pow(cs.oneMinus(), 5).mul(0.9).add(0.03);
      const body = mix(light.mul(u.C).mul(1.45), thru.mul(tr), op), a = max(op.oneMinus(), float(1).sub(tr.g).mul(0.7).add(0.35)); return vec4(body.mul(a).add(env(reflect(V, n), 0.8).mul(fr)), max(a, fr)); })();
    m.transparent = true; m.depthWrite = false; m.blending = T.CustomBlending; m.blendSrc = T.OneFactor; m.blendDst = T.OneMinusSrcAlphaFactor; m.blendSrcAlpha = T.OneFactor; m.blendDstAlpha = T.OneMinusSrcAlphaFactor;
    this.mesh = new T.Mesh(geo, m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 1.5; bar.stage.scene.add(this.mesh); this.bar = bar; this.vel = 0; this.state = 0;
  }
  // from: spout in the room. to: where it lands. returns once the front reaches the drink
  start(id, from, to) { const l = LIQUID[id], thickOne = l.s > 5, f = this.f = FLOW[id === "syrup" || id === "honey" || id === "condensed" ? id : ["fresh", "evap", "almond", "oat"].includes(id) ? "milk" : "tea"], u = this.u, c = new T.Color(thickOne ? l.own : l.clear), k = new T.Color(l.clear); u.C.value.set(c.r, c.g, c.b); u.A.value.set(-Math.log(Math.max(k.r, .01)), -Math.log(Math.max(k.g, .01)), -Math.log(Math.max(k.b, .01))); u.s.value = l.s > 5 ? l.s * 2 : l.s * 4 + 2; u.r.value = f.r; u.a.value = f.a; u.wob.value = f.wob; u.from.value.set(...from); u.to.value.set(...to); u.head.value = 0; u.tail.value = 0; this.hv = f.a * 2.2; this.tv = 0; this.state = 1; this.mesh.visible = true; return (this.hitP = new Promise((r) => (this.hit = r))); }
  stop() { if (this.state) { this.state = 3; this.tv = this.f.a * 1.6; } return new Promise((r) => (this.gone = r)); }
  step(dt, t) { const u = this.u; u.t.value = t % 100; if (!this.state) return; u.to.value.y = this.bar.level - 0.01; if (u.head.value < 1.05) { this.hv += dt * 5.5 * (1 - this.f.a * 0.6); u.head.value += this.hv * dt; if (u.head.value >= 1) { u.head.value = 1.1; this.hit?.(); this.hit = null; } } if (this.state === 3) { this.tv += dt * 6 * (1 - this.f.a * 0.6); u.tail.value += this.tv * dt; if (u.tail.value > 1.05) { this.state = 0; this.mesh.visible = false; this.hit?.(); this.hit = null; this.gone?.(); } } }
}
