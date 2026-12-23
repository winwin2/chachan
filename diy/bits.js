// Things that float and sink: ice, pearls, jelly, seeds. Small ball physics on the CPU, drawn as instances.
import { T, N as S } from "./lib/three.js";
import { CUP, wall } from "./fluid.js";
import { mulberry } from "./cup.js";
const { Fn, vec2, vec3, vec4, float, uniform, positionWorld, normalWorld, cameraPosition, mix, smoothstep, max, dot, normalize, reflect, refract, length, pow, abs, step, positionLocal, normalLocal, screenUV } = S;

// n how many, r radius, rho weight against water, shape
export const TOPPING = {
  pearl: { n: 74, r: 0.034, rho: 1.35, col: "#1A0F0B", rim: "#3A2016", gloss: 1 }, honeykonjac: { n: 78, r: 0.033, rho: 1.3, col: "#8A4A14", rim: "#E09A3C", gloss: 1 },
  basil: { n: 330, r: 0.0135, rho: 1.03, col: "#15130F", rim: "#B9B7A6", gloss: 0.6, seed: 1 }, grass: { n: 38, r: 0.052, rho: 1.22, col: "#0B0908", rim: "#2A1C12", gloss: 1.2, cube: 1 }, fishegg: { n: 250, r: 0.0185, rho: 1.18, col: "#E9E6DC", rim: "#FFFFFF", gloss: 0.9 },
};
const rnd = mulberry(5), R = (a, b) => a + (b - a) * rnd();
const box = (size, round, seg, bump = 0) => { const g = new T.BoxGeometry(1, 1, 1, seg, seg, seg), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3(), k = 0.5 - round;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(Math.max(-k, Math.min(k, v.x)), Math.max(-k, Math.min(k, v.y)), Math.max(-k, Math.min(k, v.z))); v.sub(c).normalize(); const w = 1 + bump * (Math.sin(c.x * 9 + c.y * 5) + Math.sin(c.z * 11 - c.x * 4) + Math.sin(c.y * 8 + c.z * 6)); n.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, (c.x + v.x * round) * size * w, (c.y + v.y * round) * size * w, (c.z + v.z * round) * size * w); }
  if (bump) g.computeVertexNormals(); return g; };

export class Bits {
  constructor(bar) {
    const { cup, fluid, stage } = bar, fu = fluid.u, env = stage.env; this.bar = bar; this.list = []; this.solids = new T.Scene(); this.iceScene = new T.Scene(); this.sets = {};
    const key = (n, d) => dot(n, d).mul(0.5).add(0.5), V = () => normalize(positionWorld.sub(cameraPosition));
    const inCup = () => step(length(positionWorld.xz), 0.47).mul(step(positionWorld.y, 1.86)), under = () => step(positionWorld.y, fu.level.add(cup.u.foam)).mul(inCup());
    // ice: two passes for the drink's shader, one for the part that sticks out
    const ga = this.iceGeo = box(1, 0.17, 9, 0.012), mk = (node, side) => { const m = new T.NodeMaterial(); m.fragmentNode = node; m.side = side; return m; };
    const dist = () => length(positionWorld.sub(cameraPosition)), view = () => { const v = V(), x = normalize(vec3(v.z.negate(), 0, v.x)), y = S.cross(x, v); return vec4(dot(normalWorld, x), dot(normalWorld, y), dist(), 1); };
    cup.iceMatA = mk(view(), T.FrontSide); cup.iceMatB = mk(vec4(0, 0, dist(), 1), T.BackSide);
    this.ice = new T.InstancedMesh(ga, cup.iceMatA, 30); this.ice.count = 0; this.ice.frustumCulled = false; this.iceScene.add(this.ice);
    const top = new T.NodeMaterial(); top.transparent = true; top.fragmentNode = Fn(() => { const n = normalize(normalWorld), v = V(), p = positionWorld, fr = pow(max(dot(n, v).negate(), 0).oneMinus(), 4).mul(0.85).add(0.04), rr = refract(v, n, 0.76);
      const w = cup.nz(p.mul(4.5)).x, frost = smoothstep(0.52, 0.8, w).mul(0.5), thru = stage.room(p.xy.add(rr.xy.sub(v.xy).mul(0.55)), 1.5).mul(0.62).add(env(rr, 1.5).mul(0.55)), white = fu.key.mul(key(n, fu.keyDir)).add(fu.amb).mul(0.8);
      const c = mix(thru, white, frost.mul(0.55)).add(env(reflect(v, n), 0.6).mul(fr)); S.Discard(under().greaterThan(0.5)); return vec4(c, 1); })();
    this.iceTop = new T.InstancedMesh(ga, top, 30); this.iceTop.instanceMatrix = this.ice.instanceMatrix; this.iceTop.count = 0; this.iceTop.frustumCulled = false; this.iceTop.renderOrder = 4; stage.scene.add(this.iceTop);
    const ball = new T.IcosahedronGeometry(1, 3), cube = box(1.75, 0.16, 5);
    for (const [id, o] of Object.entries(TOPPING)) {
      const shade = Fn(() => { const n = normalize(normalWorld), v = V(), f = pow(max(dot(n, v).negate(), 0).oneMinus(), 2), c0 = uniform(new T.Color(o.col)), c1 = uniform(new T.Color(o.rim)), back = pow(max(dot(n, fu.backDir), 0), 1.5);
        const body = o.seed ? mix(c0, c1, smoothstep(0.18, 0.40, f)) : mix(c0, c1, f.mul(0.7).add(back.mul(0.45))); return vec4(body.mul(key(n, fu.keyDir).mul(1.15).add(0.30)).add(env(reflect(v, n), 1.2).mul(f.mul(0.5).add(0.05)).mul(o.gloss)), dist()); });
      const m1 = new T.NodeMaterial(); m1.fragmentNode = shade(); const m2 = new T.NodeMaterial(); m2.fragmentNode = Fn(() => { S.Discard(under().greaterThan(0.5)); const s = shade(); return vec4(s.rgb.mul(fu.key.add(fu.amb).mul(0.9)), 1); })();
      const a = new T.InstancedMesh(o.cube ? cube : ball, m1, o.n), b = new T.InstancedMesh(o.cube ? cube : ball, m2, o.n); b.instanceMatrix = a.instanceMatrix; a.frustumCulled = b.frustumCulled = false; a.count = b.count = 0; b.renderOrder = 4; this.solids.add(a); stage.scene.add(b); this.sets[id] = { a, b, o };
    }
    this.M = new T.Matrix4(); this.sc = new T.Vector3(); this.dq = new T.Quaternion();
  }
  clear() { this.list = []; this.ice.count = this.iceTop.count = 0; for (const s of Object.values(this.sets)) s.a.count = s.b.count = 0; }
  addIce(n = 8) { for (let i = 0; i < n; i++) this.list.push(this.body("ice", R(0.098, 0.116), 0.90, [R(-.14, .14), 2.9 + i * 0.34, R(-.14, .14)], i * 0.055)); this.ice.count = this.iceTop.count = this.count("ice"); }
  // the blender: the further it goes (0..1), the smaller the pieces and the more of them
  crush(p) { const ice = this.list.filter((b) => b.id === "ice"), k = 1 - 0.64 * p ** 0.68, want = 8 + Math.round(20 * p); for (const b of ice) { b.r0 ??= b.r; b.r = b.r0 * k; } for (let i = ice.length; i < want && ice.length; i++) { const a = ice[i % ice.length], b = this.body("ice", a.r, 0.90, [a.p.x + R(-.05, .05), a.p.y + R(-.05, .05), a.p.z + R(-.05, .05)], 0, [R(-.6, .6), R(-.3, .8), R(-.6, .6)]); b.r0 = a.r0; b.wet = true; this.list.push(b); } this.ice.count = this.iceTop.count = this.count("ice"); }
  drop(id, from = [0.16, 2.55, 0.02], share = 1) { const o = TOPPING[id], s = this.sets[id], all = Math.round(o.n * share); for (let i = 0; i < all; i++) this.list.push(this.body(id, o.r * R(0.88, 1.12), o.rho, [from[0] + R(-.09, .09), from[1] + R(-.05, .05), from[2] + R(-.09, .09)], i / all * 0.95, [R(-.5, -.1), R(-.6, 0), R(-.25, .25)])); s.a.count = s.b.count = this.count(id); }
  count(id) { return this.list.reduce((n, b) => n + (b.id === id), 0); }
  body(id, r, rho, p, wait, v = [0, 0, 0]) { return { id, r, rho, wait, p: new T.Vector3(...p), v: new T.Vector3(...v), q: new T.Quaternion(R(-1, 1), R(-1, 1), R(-1, 1), R(-1, 1)).normalize(), w: new T.Vector3(R(-6, 6), R(-6, 6), R(-6, 6)), s: new T.Vector3(R(.92, 1.1), R(.86, 1.06), R(.92, 1.1)), wet: false }; }
  step(dt, flow) {                                                                             // flow: {level, swirl, spoon:[x,z,vx,vz], churn, drag, onSplash}
    const L = this.list, G = 9.8 * 1.4, sub = 2, h = dt / sub, big = L.filter((b) => b.wait <= 0 && b.id !== "basil");
    for (let k = 0; k < sub; k++) {
      for (const b of L) { if (b.wait > 0) { b.wait -= h; continue; } const ry = flow.level - b.p.y, dip = Math.max(0, Math.min(1, ry / (2 * b.r) + 0.5)), inside = b.p.y < CUP.H;
        if (dip > 0 && !b.wet && inside) { b.wet = true; flow.onSplash?.(b); }
        b.v.y -= G * h * (1 - dip / b.rho * (flow.void ? 0 : 1)); const dr = dip * (b.id === "ice" ? 4.5 : b.id === "basil" ? 14 : 7) + 0.15, e = Math.exp(-dr * h), up = (flow.lift || 0) * dip;
        const rr = Math.hypot(b.p.x, b.p.z), far = 1; let fx = -b.p.z * -flow.swirl * far, fz = b.p.x * -flow.swirl * far, fy = up; if (flow.churn) { fx += (rnd() - .5) * flow.churn; fz += (rnd() - .5) * flow.churn; fy += (rnd() - .42) * flow.churn * 1.2; }
        if (Math.abs(flow.swirl) > 2 && b.rho > 1 && dip) fy += Math.min(1, Math.abs(flow.swirl) / 9) * (rr / 0.35) * 1.3 * (b.p.y < flow.level * 0.55 ? 1 : 0.1);
        b.v.x = fx * dip + (b.v.x - fx * dip) * e; b.v.z = fz * dip + (b.v.z - fz * dip) * e; b.v.y = fy + (b.v.y - fy) * e;
        b.p.addScaledVector(b.v, h); b.w.multiplyScalar(Math.exp(-(dip * 2.2 + .1) * h)); if (dip) b.w.y += flow.swirl * -0.4 * h; this.dq.set(b.w.x * h / 2, b.w.y * h / 2, b.w.z * h / 2, 1).normalize(); b.q.premultiply(this.dq).normalize(); }
      // keep apart
      const cell = 0.24, map = new Map(); for (const b of big) { const id = ((b.p.x + 9) / cell | 0) * 10007 + ((b.p.y + 9) / cell | 0) * 101 + ((b.p.z + 9) / cell | 0); (map.get(id) || map.set(id, []).get(id)).push(b); b.cell = [(b.p.x + 9) / cell | 0, (b.p.y + 9) / cell | 0, (b.p.z + 9) / cell | 0]; }
      for (const b of big) for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) { const near = map.get((b.cell[0] + x) * 10007 + (b.cell[1] + y) * 101 + b.cell[2] + z); if (near) for (const c of near) { if (c === b || c.id < b.id || (c.id === b.id && c.p.x <= b.p.x)) continue; const dx = c.p.x - b.p.x, dy = c.p.y - b.p.y, dz = c.p.z - b.p.z, d2 = dx * dx + dy * dy + dz * dz, m = (b.r + c.r) * (b.id === "ice" && c.id === "ice" ? 0.98 : 1); if (d2 >= m * m || d2 < 1e-9) continue;
        const d = Math.sqrt(d2), o = (m - d) / d, mb = b.r ** 3, mc = c.r ** 3, kb = mc / (mb + mc) * 0.8, kc = mb / (mb + mc) * 0.8; b.p.x -= dx * o * kb; b.p.y -= dy * o * kb; b.p.z -= dz * o * kb; c.p.x += dx * o * kc; c.p.y += dy * o * kc; c.p.z += dz * o * kc;
        const rel = ((c.v.x - b.v.x) * dx + (c.v.y - b.v.y) * dy + (c.v.z - b.v.z) * dz) / d; if (rel < 0) { const j = rel * 0.9; b.v.x += dx / d * j * kb; b.v.y += dy / d * j * kb; b.v.z += dz / d * j * kb; c.v.x -= dx / d * j * kc; c.v.y -= dy / d * j * kc; c.v.z -= dz / d * j * kc; } } }
      // the wall and the floor
      for (const b of L) { if (b.wait > 0 || b.free) continue; const rr = Math.hypot(b.p.x, b.p.z), lim = wall(Math.max(0, Math.min(CUP.H, b.p.y))) - b.r * (b.id === "ice" ? 0.93 : 1);
        if (rr > lim && b.p.y < CUP.H + 0.05) { const k2 = lim / rr, nx = b.p.x / rr, nz = b.p.z / rr, vn = b.v.x * nx + b.v.z * nz; b.p.x *= k2; b.p.z *= k2; if (vn > 0) { b.v.x -= nx * vn * 1.25; b.v.z -= nz * vn * 1.25; } if (b.rho > 1 && !b.wet) b.p.y += 0; }
        const fl = CUP.Y0 + b.r; if (b.p.y < fl) { b.p.y = fl; if (b.v.y < 0) b.v.y *= -0.12; b.v.x *= 0.96; b.v.z *= 0.96; } }
    }
    this.write();
  }
  write() {
    const n = {}; for (const b of this.list) { const i = n[b.id] = (n[b.id] ?? -1) + 1, ice = b.id === "ice", k = b.wait > 0 ? 0 : ice ? b.r * 1.72 : b.r, o = TOPPING[b.id]; this.sc.copy(ice || o.cube ? b.s : one).multiplyScalar(k * (b.size ?? 1)); this.M.compose(b.p, b.q, this.sc); (ice ? this.ice : this.sets[b.id].a).setMatrixAt(i, this.M); }
    if (n.ice != null) this.ice.instanceMatrix.needsUpdate = true; for (const id in n) if (id !== "ice") this.sets[id].a.instanceMatrix.needsUpdate = true;
  }
}
const one = new T.Vector3(1, 1, 1);
