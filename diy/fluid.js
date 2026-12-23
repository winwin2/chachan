// The drink itself: a small 3D fluid inside the cup. Every field is a 3D grid laid out as tiles in one 2D picture,
// so the same passes run on WebGPU and on the WebGL2 fallback.
import { T, N as S } from "./lib/three.js";
const { Fn, If, Loop, vec2, vec3, vec4, float, int, ivec2, uniform, texture, screenCoordinate, mix, smoothstep, min, max, clamp, exp, sin, cos, length, dot, normalize, step } = S;

export const CUP = { H: 1.86, R0: 0.290, R1: 0.452, T: 0.0055, Y0: 0.0125, Y1: 1.845 };        // 1 unit = 10 cm, same cup as the Blender film
export const wall = (y) => CUP.R0 + (CUP.R1 - CUP.R0) * y / CUP.H - CUP.T;                  // inner radius at height y
export const wallN = (y) => float(y).mul((CUP.R1 - CUP.R0) / CUP.H).add(CUP.R0 - CUP.T);
const EX = 1.04, DY = CUP.Y1 - CUP.Y0;                                                       // the grid reaches a little past the wall
export const toGrid = (p) => { const r = wallN(p.y).mul(2 * EX); return vec3(p.x.div(r).add(0.5), p.y.sub(CUP.Y0).div(DY), p.z.div(r).add(0.5)); };
export const toWorld = (g) => { const y = g.y.mul(DY).add(CUP.Y0), r = wallN(y).mul(2 * EX); return vec3(g.x.sub(0.5).mul(r), y, g.z.sub(0.5).mul(r)); };

export function grid(n, m, cols) {
  const rows = Math.ceil(m / cols), size = vec2(n * cols, n * rows);
  const uvOf = (c, k) => { const row = k.add(0.5).div(cols).floor(); return vec2(k.sub(row.mul(cols)), row).mul(n).add(c).div(size); };
  return { n, m, W: n * cols, H: n * rows,
    here() { const px = screenCoordinate.xy.floor(), t = px.add(0.5).div(n).floor(), c = px.sub(t.mul(n)); return vec3(c.x, t.y.mul(cols).add(t.x), c.y); },   // whole cell numbers x, height, z
    centre: (c) => c.add(0.5).div(vec3(n, m, n)),
    at(tex, c) { const q = clamp(c, vec3(0), vec3(n - 1, m - 1, n - 1)); return tex.sample(uvOf(q.xz.add(0.5), q.y)).level(0); },
    sample(tex, g) { const y = clamp(g.y.mul(m).sub(0.5), 0, m - 1), k = y.floor(), c = clamp(g.xz.mul(n), 0.5, n - 0.5); return mix(tex.sample(uvOf(c, k)).level(0), tex.sample(uvOf(c, min(k.add(1), m - 1))).level(0), y.sub(k)); } };
}
export const target = (w, h, o = {}) => { const t = new T.RenderTarget(w, h, { type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: false, magFilter: T.LinearFilter, minFilter: T.LinearFilter, generateMipmaps: false, ...o }); return t; };
export const quad = (node, o = {}) => { const m = new T.NodeMaterial(); m.fragmentNode = node; m.depthTest = m.depthWrite = false; Object.assign(m, o); return new T.QuadMesh(m); };
export const hash3 = Fn(([p]) => { const q = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return S.fract(sin(q).mul(43758.5453)); });

export class Fluid {
  constructor(renderer, q) {
    this.r = renderer; this.q = q;
    const V = this.V = grid(q.n, q.m, q.cols), D = this.D = grid(q.dn, q.dm, q.dcols), L = this.L = grid(q.ln, q.lm, q.lcols);
    const vt = () => target(V.W, V.H), dt = () => target(D.W, D.H);
    this.vel = [vt(), vt()]; this.prs = [vt(), vt()]; this.crl = vt(); this.dye = [dt(), dt()]; this.tmp = dt(); this.lit = target(L.W, L.H);
    const tVel = texture(this.vel[0].texture), tVel1 = texture(this.vel[1].texture), tCrl = texture(this.crl.texture), tTmp = texture(this.tmp.texture);
    this.tDye = texture(this.dye[0].texture); this.tLit = texture(this.lit.texture); this.tVel = tVel;
    const u = this.u = {
      dt: uniform(1 / 60), time: uniform(0), level: uniform(0.02),                             // level: height of the surface in cup units
      jet: uniform(new T.Vector4(0, 0, 0.05, 0)), jetV: uniform(3), jetDye: uniform(new T.Vector4()), jetDeep: uniform(0.3), rise: uniform(0),   // x, z, radius, on
      heavy: uniform(new T.Vector4(0, 0, 0.9, 1.2)), mean: uniform(new T.Vector4()), grav: uniform(2.2),
      spoon: uniform(new T.Vector4(0, 0, 0, 0)), spoonOn: uniform(0), swirl: uniform(0), churn: uniform(0), damp: uniform(0.4), curl: uniform(0.35),
      goal: uniform(new T.Vector4()), low: uniform(new T.Vector4()), rate: uniform(0), layer: uniform(0),
      key: uniform(new T.Vector3(1, 1, 1)), back: uniform(new T.Vector3(1, 1, 1)), amb: uniform(new T.Vector3(.2, .2, .2)), inner: uniform(new T.Vector3(0, 0, 0)), top: uniform(new T.Vector3(0, 0, 0)),
      keyDir: uniform(new T.Vector3(-0.66, 0.46, 0.60).normalize()), backDir: uniform(new T.Vector3(0.25, 0.42, -0.87).normalize()),
    };
    const lv = u.level.sub(CUP.Y0).div(DY), hx = 2 * EX * 0.365 / q.n, hy = DY / q.m, inside = (g) => step(length(g.xz.sub(0.5)), 0.5 / EX);

    // 1. whirls
    this.pCurl = quad(Fn(() => {
      const c = V.here(), v = (x, y, z) => V.at(tVel, c.add(vec3(x, y, z))).xyz;
      const dx = v(1, 0, 0).sub(v(-1, 0, 0)).div(2 * hx), dy = v(0, 1, 0).sub(v(0, -1, 0)).div(2 * hy), dz = v(0, 0, 1).sub(v(0, 0, -1)).div(2 * hx);
      const w = vec3(dy.z.sub(dz.y), dz.x.sub(dx.z), dx.y.sub(dy.x)); return vec4(w, length(w));
    })());

    // 2. carry the motion along, then push it: stream, weight of the milk, spoon, whirls
    this.pPush = quad(Fn(() => {
      const c = V.here(), g = V.centre(c).toVar(), p = toWorld(g).toVar(), ext = vec3(wallN(p.y).mul(2 * EX), DY, wallN(p.y).mul(2 * EX));
      const gs = vec3(g.x, min(g.y, lv.sub(0.6 / q.m)), g.z), v0 = V.at(tVel, c).xyz;
      const v = V.sample(tVel, gs.sub(v0.mul(u.dt).div(ext))).xyz.toVar();
      v.mulAssign(exp(u.damp.mul(u.dt).negate()));
      const e = (x, y, z) => V.at(tCrl, c.add(vec3(x, y, z))).w, w = V.at(tCrl, c), eta = vec3(e(1, 0, 0).sub(e(-1, 0, 0)), e(0, 1, 0).sub(e(0, -1, 0)), e(0, 0, 1).sub(e(0, 0, -1)));
      v.addAssign(S.cross(eta.div(length(eta).add(1e-3)), w.xyz).mul(u.curl.mul(hx).mul(u.dt).mul(1.0)));
      const dye = D.sample(this.tDye, gs); v.y.subAssign(dot(dye.sub(u.mean), u.heavy).mul(u.grav).mul(u.dt));
      const depth = u.level.sub(p.y), h = hash3(vec3(c.x, c.z, u.time)).sub(0.5);
      const jr = length(p.xz.sub(u.jet.xy).add(h.xy.mul(0.03))), jw = exp(jr.mul(jr).div(u.jet.z.mul(u.jet.z).mul(depth.mul(1.6).add(1))).negate()).mul(smoothstep(u.jetDeep, 0, depth)).mul(u.jet.w);
      v.assign(mix(v, vec3(h.x.mul(1.2), u.jetV.negate(), h.y.mul(1.2)), clamp(jw, 0, 1)));
      const sr = length(p.xz.sub(u.spoon.xy)), sw = exp(sr.mul(sr).div(0.012).negate()).mul(u.spoonOn).mul(smoothstep(0.02, 0.10, p.y));
      v.xz.assign(mix(v.xz, u.spoon.zw, clamp(sw, 0, 1)));
      v.xz.addAssign(vec2(p.z, p.x.negate()).mul(u.swirl).sub(v.xz).mul(clamp(u.dt.mul(1.5), 0, 1)).mul(step(0.01, S.abs(u.swirl))));
      const n = sin(p.yzx.mul(17).add(u.time.mul(vec3(9, 7, 11)))).add(sin(p.zxy.mul(31).sub(u.time.mul(vec3(13, 17, 8))))); v.addAssign(n.mul(u.churn).mul(u.dt));
      v.y.addAssign(cos(length(p.xz).div(wallN(p.y)).mul(3.1416)).mul(u.churn).mul(-0.35).mul(u.dt));      // sucked down in the middle, up along the wall
      v.mulAssign(inside(g)); v.y.mulAssign(step(g.y, lv.add(0.5 / q.m)));
      return vec4(clamp(v, vec3(-9), vec3(9)), 0);
    })());

    // 3. keep the volume: solve pressure, take its slope away
    const vAt = (c, o) => V.at(tVel1, c.add(o)).xyz, dry = (c) => step(lv, c.y.add(0.5).div(q.m)), solid = (c) => step(0.5 / EX, length(c.xz.add(0.5).div(q.n).sub(0.5)));
    const iq = [1 / hx / hx, 1 / hy / hy], sum = 4 * iq[0] + 2 * iq[1];
    this.tP = [texture(this.prs[0].texture), texture(this.prs[1].texture)];
    this.pDiv = quad(Fn(() => { const c = V.here(), X = vec3(1, 0, 0), Y = vec3(0, 1, 0), Z = vec3(0, 0, 1);
      const d = vAt(c, X).x.sub(vAt(c, X.negate()).x).add(vAt(c, Z).z.sub(vAt(c, Z.negate()).z)).div(2 * hx).add(vAt(c, Y).y.mul(1).sub(vAt(c, Y.negate()).y).div(2 * hy));
      return vec4(V.at(this.tP[1], c).x.mul(0.85), d, 0, 0); })());
    const jac = (tp) => quad(Fn(() => { const c = V.here(), me = V.at(tp, c), nb = (o) => { const k = c.add(o); return mix(V.at(tp, k).x, me.x, solid(k)).mul(dry(k).oneMinus()); };
      const s = nb(vec3(1, 0, 0)).add(nb(vec3(-1, 0, 0))).add(nb(vec3(0, 0, 1))).add(nb(vec3(0, 0, -1))).mul(iq[0]).add(nb(vec3(0, 1, 0)).add(mix(nb(vec3(0, -1, 0)), me.x, step(c.y, 0.5))).mul(iq[1]));
      return vec4(s.sub(me.y).div(sum), me.y, 0, 0); })());
    this.pJac = [jac(this.tP[0]), jac(this.tP[1])];
    this.pProj = quad(Fn(() => { const c = V.here(), me = V.at(this.tP[0], c).x, nb = (o) => { const k = c.add(o); return mix(V.at(this.tP[0], k).x, me, solid(k)).mul(dry(k).oneMinus()); };
      const gr = vec3(nb(vec3(1, 0, 0)).sub(nb(vec3(-1, 0, 0))).div(2 * hx), nb(vec3(0, 1, 0)).sub(mix(nb(vec3(0, -1, 0)), me, step(c.y, 0.5))).div(2 * hy), nb(vec3(0, 0, 1)).sub(nb(vec3(0, 0, -1))).div(2 * hx));
      const g = V.centre(c); return vec4(V.at(tVel1, c).xyz.sub(gr.mul(dry(c).oneMinus())).mul(inside(g)), 0); })());

    // 4. carry the colours: a forward step, then a corrected one that keeps thin threads thin
    const ext = (p) => vec3(wallN(p.y).mul(2 * EX), DY, wallN(p.y).mul(2 * EX)), low = (g) => vec3(g.x, min(g.y, lv.sub(0.5 / q.dm)), g.z);
    this.pDye = quad(Fn(() => { const g = low(D.centre(D.here())), p = toWorld(g), v = V.sample(tVel, g).xyz; return D.sample(this.tDye, g.sub(v.mul(u.dt).div(ext(p)))); })());
    this.pFix = quad(Fn(() => {
      const c = D.here(), g = low(D.centre(c)).toVar(), p = toWorld(g).toVar(), v = V.sample(tVel, g).xyz, s = v.mul(u.dt).div(ext(p)), b = g.sub(s);
      const f = D.sample(tTmp, g).toVar(), old = D.sample(this.tDye, g), back = D.sample(tTmp, g.add(s));
      const o = vec3(0.5 / q.dn, 0.5 / q.dm, 0.5 / q.dn), a1 = D.sample(this.tDye, b.add(o)), a2 = D.sample(this.tDye, b.sub(o)), a3 = D.sample(this.tDye, b.add(o.mul(vec3(1, -1, -1)))), a4 = D.sample(this.tDye, b.add(o.mul(vec3(-1, 1, -1))));
      const lo = min(min(a1, a2), min(a3, a4)), hi = max(max(a1, a2), max(a3, a4)); f.assign(clamp(f.add(old.sub(back).mul(0.5)), min(lo, f), max(hi, f)));
      const depth = u.level.sub(p.y), h = hash3(vec3(c.x, c.z, u.time)).sub(0.5), jr = length(p.xz.sub(u.jet.xy).add(h.xy.mul(0.02)));
      const jw = exp(jr.mul(jr).div(u.jet.z.mul(u.jet.z).mul(depth.mul(1.2).add(0.8))).negate()).mul(smoothstep(u.jetDeep.mul(0.8), 0, depth)).mul(u.jet.w);
      // what the stream brings in stays near the top at first, in the right amount, and sinks from there
      const lump = hash3(vec3(c.x.mul(0.31).floor(), c.z.mul(0.31).floor(), u.time.mul(8).floor())).x.mul(0.9).add(0.55), fresh = u.rise.div(0.16).mul(3.2).mul(lump).mul(exp(jr.mul(jr).div(0.045).negate())).mul(exp(max(depth, 0).div(0.16).negate()));
      f.assign(mix(f, u.jetDye, clamp(jw.add(fresh.mul(u.dt)), 0, 1)));
      const wob = sin(p.x.mul(9).add(p.z.mul(7))).mul(0.018).add(sin(p.z.mul(16).sub(p.x.mul(5))).mul(0.010)), goal = mix(u.goal, mix(u.low, u.goal, smoothstep(0.20, 0.62, g.y.add(wob).div(max(lv, 0.05)))), u.layer);
      f.assign(mix(f, goal, clamp(u.rate.mul(u.dt), 0, 1)));
      return max(f, vec4(0));
    })());
    this.zero = quad(vec4(0));
    this.ready = false;
  }
  // light through the drink: one coarse grid, two lamps, a shine from inside. `optics(dye)` gives {A: loss per unit, tr: loss when milky}
  buildLight(loss, emit) {
    const { u, L, D } = this, q = this.q;
    this.pLit = quad(Fn(() => {
      const g = L.centre(L.here()), p = toWorld(g), r = length(p.xz), y = min(p.y, u.level.sub(0.01));
      const from = (dir, len) => { const s = vec3(0).toVar(), ds = len / q.ls; Loop(q.ls, ({ i }) => { const x = vec3(p.x, y, p.z).add(dir.mul(float(i).add(0.5).mul(ds))), G = toGrid(x), in_ = step(length(x.xz), wallN(x.y)).mul(step(x.y, u.level)); s.addAssign(loss(D.sample(this.tDye, G)).mul(in_.mul(ds))); }); return exp(s.negate()); };
      const edge = wallN(y).sub(r).max(0), here = loss(D.sample(this.tDye, vec3(g.x, min(g.y, u.level.sub(CUP.Y0).div(DY)), g.z)));
      const amb = exp(here.mul(edge).mul(-0.55)), up = exp(here.mul(max(u.level.sub(p.y), 0)).mul(-0.5));
      return vec4(u.key.mul(from(u.keyDir, 0.62)).add(u.back.mul(from(u.backDir, 0.62))).add(u.amb.mul(amb)).add(u.top.mul(up)).add(u.inner), 1);
    })());
  }
  clear() { for (const t of [...this.vel, ...this.prs, this.crl, ...this.dye, this.tmp, this.lit]) this.pass(this.zero, t); this.ready = true; }
  pass(q, t) { this.r.setRenderTarget(t); q.render(this.r); }
  step(dt, moving = true) {
    if (!this.ready) this.clear();
    const u = this.u; u.dt.value = dt; u.time.value = (u.time.value + dt) % 1000;
    if (moving) {
      if (this.q.curl) this.pass(this.pCurl, this.crl);
      this.pass(this.pPush, this.vel[1]); this.pass(this.pDiv, this.prs[0]);
      for (let i = 0; i < this.q.jac; i++) { this.pass(this.pJac[0], this.prs[1]); this.pass(this.pJac[1], this.prs[0]); }
      this.pass(this.pJac[0], this.prs[1]); this.pass(this.pProj, this.vel[0]);
      this.pass(this.pDye, this.tmp); this.pass(this.pFix, this.dye[1]); this.dye.reverse(); this.tDye.value = this.dye[0].texture;
    }
    if (this.pLit) this.pass(this.pLit, this.lit);
    this.r.setRenderTarget(null);
  }
}
