// The cup: marches through the fluid, then puts the plastic, print, dew and foam over it.
import { T, N as S } from "./lib/three.js";
import { CUP, wall, wallN, toGrid, target, quad } from "./fluid.js";
const { Fn, If, Loop, Break, vec2, vec3, vec4, float, uniform, texture, texture3D, uv, screenCoordinate, positionWorld, normalWorld, cameraPosition, mix, smoothstep, min, max, clamp, exp, sin, cos, length, dot, normalize, reflect, refract, step, sqrt, abs, pow, fract, atan, sign } = S;

export const BOX = { x: 0.60, y0: -0.06, y1: 1.98 };                                       // the part of the plane through the cup's axis that its inside is drawn on
const lin = (hex) => { const c = new T.Color(hex); return [c.r, c.g, c.b]; };
const abs3 = (hex, path = 0.62) => lin(hex).map((v) => -Math.log(Math.max(v, 0.002)) / path);      // how much a clear drink takes out per unit
const pig = (hex, s) => lin(hex).map((v) => { v = Math.min(0.97, Math.max(v, 0.004)); return (1 - v) ** 2 / (2 * v) * s; });      // Kubelka-Munk: pigment that gives this colour when the milk scatters s

// clear: colour through a full cup · milky: colour as a milk tea · s: own cloudiness
const MILK = 9;
export const LIQUID = {
  red: { clear: "#CC5206", milky: "#CF6410", s: 0.22 }, green: { clear: "#7E9A1E", milky: "#93AA3A", s: 1.6 }, assam: { clear: "#B8651E", milky: "#B67A42", s: 0.3 },
  cocoa: { clear: "#2B0F06", milky: "#8E5A3E", s: 10, own: "#6A3820" }, jasmine: { clear: "#E9D98A", milky: "#E3CB7C", s: 0.12 }, camellia: { clear: "#EFDFA8", milky: "#E6CD94", s: 0.1 }, mum: { clear: "#F2B22A", milky: "#EAAB3A", s: 0.15 },
  fresh: { clear: "#FFFFFF", own: "#FFFBF2", s: 34 }, evap: { clear: "#FFF4DC", own: "#FFF0D6", s: 38 }, almond: { clear: "#FFF1DC", own: "#F1E1C9", s: 26 }, oat: { clear: "#FFF0D8", own: "#ECD8B6", s: 28 },
  syrup: { clear: "#FFF3DC", s: 0.02 }, condensed: { clear: "#FFF0CC", own: "#FFEBC2", s: 40 }, honey: { clear: "#F0A21C", milky: "#EDB65A", s: 0.1 },
};
export function optics(id) {
  const l = LIQUID[id]; if (!l) return { a: [0, 0, 0], k: [0, 0, 0], s: 0 };
  return { a: abs3(l.clear), k: l.own ? pig(l.own, l.s) : pig(l.milky, MILK * 0.40), s: l.s };
}

export class Cup {
  constructor(renderer, fluid, stage, q) {
    this.r = renderer; this.f = fluid; this.stage = stage; const f = fluid, fu = f.u;
    const v3 = () => uniform(new T.Vector3()), u = this.u = {
      A: [v3(), v3(), v3(), v3()], K: [v3(), v3(), v3(), v3()], s: uniform(new T.Vector4(0, 0, 0, 0)),
      // the reaction's skin: spreads through the drink behind a ragged front
      front: uniform(0), skinA: v3(), skinC: v3(), skinS: uniform(6), glow1: v3(), glow2: v3(), veins: uniform(0), nebula: uniform(0), cells: uniform(0), stripes: uniform(0), beat: uniform(0), metal: uniform(0),
      foam: uniform(0), foamC: uniform(new T.Vector3(1, 0.975, 0.93)), foamRag: uniform(0.02), dew: uniform(0), frost: uniform(0), ghost: uniform(1), empty: uniform(1),
      ripT: uniform(0), calm: uniform(1), slosh: uniform(new T.Vector2()), cam: uniform(new T.Vector3(0, 3.7, 10.8)), print: uniform(1), slush: uniform(0),
    };
    const noise = this.noise = noise3(48);
    const nz = (p, l = 0) => texture3D(noise, p, l);
    this.nz = nz;
    // colours of the mix: A clear loss, s cloudiness, C the colour cloudy drink sends back
    const mixOf = (d) => { const s = max(dot(d, u.s).add(u.slush.mul(d.x.add(d.y).add(d.z).add(d.w).min(1))), 1e-4), K = u.K[0].mul(d.x).add(u.K[1].mul(d.y)).add(u.K[2].mul(d.z)).add(u.K[3].mul(d.w)), A = u.A[0].mul(d.x).add(u.A[1].mul(d.y)).add(u.A[2].mul(d.z)).add(u.A[3].mul(d.w));
      const ks = K.div(s.add(0.4)), C = ks.add(1).sub(sqrt(ks.mul(ks).add(ks.mul(2)))); return { s, A, C }; };
    const loss = (d) => { const m = mixOf(d); return mix(m.A.mul(0.5).add(m.C.oneMinus().mul(m.s).mul(0.45)).add(m.s.mul(0.10)), u.skinA.mul(0.5).add(u.skinS.mul(0.2)), clamp(u.front, 0, 1)); };
    f.buildLight(loss);

    // ripples: a tiny pool of waves for the surface
    this.wave = [target(96, 96), target(96, 96)]; this.tWave = texture(this.wave[0].texture); this.drop = uniform(new T.Vector4(0, 0, 0.06, 0)); this.boil = uniform(0);
    this.pWave = quad(Fn(() => { const c = screenCoordinate.xy.div(96), e = 1 / 96, at = (x, y) => this.tWave.sample(clamp(c.add(vec2(x, y)), 0.5 / 96, 1 - 0.5 / 96)).level(0).x, me = this.tWave.sample(c).level(0);
      const p = c.sub(0.5).mul(2), r = length(p), h = at(e, 0).add(at(-e, 0)).add(at(0, e)).add(at(0, -e)).mul(0.5).sub(me.y).mul(0.975).toVar();
      h.subAssign(exp(length(p.sub(this.drop.xy)).pow(2).div(this.drop.z.pow(2)).negate()).mul(this.drop.w)); h.addAssign(S.hash(c.mul(911).add(fu.time)).sub(0.5).mul(this.boil));
      return vec4(h.mul(step(r, 1)), me.x, 0, 0); })());
    const rip = (p) => { const c = p.xz.div(wallN(p.y)).mul(0.5).add(0.5), e = 1.5 / 96, at = (x, y) => this.tWave.sample(c.add(vec2(x, y))).level(0).x; return vec2(at(-e, 0).sub(at(e, 0)), at(0, -e).sub(at(0, e))); };

    // what sits in the drink, drawn first: pearls and jelly (colour + distance), ice (its skin + distance in and out)
    const W = Math.round(q.cupW), Hh = Math.round(W * (BOX.y1 - BOX.y0) / (2 * BOX.x)); this.size = [W, Hh];
    const rt = (o) => target(W, Hh, { depthBuffer: true, ...o });
    this.solid = rt({ magFilter: T.NearestFilter, minFilter: T.NearestFilter }); this.iceA = rt({ magFilter: T.NearestFilter, minFilter: T.NearestFilter }); this.iceB = rt({ magFilter: T.NearestFilter, minFilter: T.NearestFilter }); this.inside = target(W, Hh);
    this.tSolid = texture(this.solid.texture); this.tIceA = texture(this.iceA.texture); this.tIceB = texture(this.iceB.texture); this.tIn = texture(this.inside.texture);
    this.boxCam = new T.PerspectiveCamera();

    const env = stage.env, lit = (p) => f.L.sample(f.tLit, toGrid(vec3(p.x, min(p.y, fu.level), p.z))).rgb;
    this.lit = lit;
    const foamShade = (p, n) => { const b = nz(p.mul(9)).x.mul(0.5).add(nz(p.mul(23)).x.mul(0.5)), wrap = (d) => dot(n, d).mul(0.5).add(0.5), br = smoothstep(0.30, 0.62, b).mul(0.12).add(0.88);
      return u.foamC.mul(fu.key.mul(wrap(fu.keyDir).pow(1.5)).mul(0.80).add(fu.back.mul(wrap(fu.backDir).pow(2)).mul(0.45)).add(fu.amb.mul(1.15)).add(fu.top.mul(max(n.y, 0.25))).add(fu.inner.mul(0.25))).mul(br).mul(1.5); };
    this.foamShade = foamShade;

    // glowing patterns of the reactions
    const skin = (p, t) => {
      const e = vec3(0).toVar(), dens = float(1).toVar(), q0 = p.add(vec3(0, t.mul(-0.05), 0));
      If(u.veins.greaterThan(0.001), () => { const w = nz(q0.mul(0.9).add(t.mul(0.01))).xyz.sub(0.5).mul(0.35), a = nz(q0.mul(1.7).add(w)).x, rid = smoothstep(0.10, 0.0, abs(a.sub(0.5))), b = nz(q0.mul(4.1).sub(w)).y; e.addAssign(mix(u.glow1, u.glow2, rid).mul(rid.mul(1.6).add(b.mul(b).mul(0.5))).mul(u.veins)); dens.assign(mix(1.3, 0.4, rid)); });
      If(u.nebula.greaterThan(0.001), () => { const a = atan(p.x, p.z).add(length(p.xz).mul(4)).add(t.mul(0.25)), pp = vec3(cos(a).mul(length(p.xz)), p.y, sin(a).mul(length(p.xz))), w = nz(pp.mul(0.8)).xyz.sub(0.5), n1 = nz(pp.mul(1.3).add(w.mul(0.6))).x, n2 = nz(pp.mul(2.6).sub(w)).y;
        const gas = smoothstep(0.42, 0.78, n1), gas2 = smoothstep(0.45, 0.8, n2); const cell = pp.mul(26), id = cell.floor(), h = S.hash(dot(id, vec3(1, 57, 113)).add(3)), st = smoothstep(0.42, 0.0, length(cell.sub(id).sub(0.5))).mul(step(0.965, h)).mul(sin(t.mul(3).add(h.mul(900))).mul(0.4).add(0.6));
        e.addAssign(u.glow1.mul(gas).mul(1.5).add(u.glow2.mul(gas2.mul(gas2)).mul(1.4)).add(vec3(1, .95, .85).mul(st).mul(30)).mul(u.nebula)); dens.assign(mix(0.35, 1.0, gas)); });
      If(u.cells.greaterThan(0.001), () => { const w = nz(q0.mul(1.5)).xyz.sub(0.5).mul(0.3), a = nz(q0.mul(2.2).add(w)).z, b = nz(q0.mul(3.7).sub(w).add(t.mul(0.02))).x, c = pow(clamp(abs(a.sub(b)).mul(-6).add(1), 0, 1), 3); e.addAssign(mix(u.glow1, u.glow2, a).mul(c).mul(u.cells)); });
      If(u.stripes.greaterThan(0.001), () => { const a = atan(p.x, p.z).mul(6 / 6.2832).add(p.y.mul(2.2)).sub(t.mul(0.9)), k = a.floor(), hue = fract(k.mul(0.381)).add(u.beat.mul(0.07)), c = cos(vec3(0, 2.1, 4.2).add(hue.mul(6.2832))).mul(0.5).add(0.5), edge = smoothstep(0.5, 0.36, abs(fract(a).sub(0.5))); e.addAssign(c.mul(c).mul(edge).mul(u.beat.mul(1.4).add(0.5)).mul(u.stripes).mul(2)); });
      return { e, dens };
    };

    const hitCone = (ro, rd) => { const a = CUP.R0 - CUP.T, b = (CUP.R1 - CUP.R0) / CUP.H, k = float(a).add(ro.y.mul(b)), A = dot(rd.xz, rd.xz).sub(rd.y.mul(rd.y).mul(b * b)), B = dot(ro.xz, rd.xz).sub(k.mul(rd.y).mul(b)), C = dot(ro.xz, ro.xz).sub(k.mul(k)), D = B.mul(B).sub(A.mul(C)), s = sqrt(max(D, 0)); return { D, t0: B.negate().sub(s).div(A), t1: B.negate().add(s).div(A) }; };
    this.pIn = quad(Fn(() => {
      const c = screenCoordinate.xy.div(vec2(W, Hh)), P = vec3(c.x.sub(0.5).mul(2 * BOX.x), mix(BOX.y1, BOX.y0, c.y), 0), ro = u.cam, rd = normalize(P.sub(ro)).toVar();
      const h = hitCone(ro, rd), L = fu.level, out = vec4(0).toVar();
      const t0 = h.t0, p0 = ro.add(rd.mul(t0)), F = u.foam, n0 = normalize(vec3(p0.x, -0.06, p0.z));
      const rag = nz(vec3(atan(p0.x, p0.z).mul(1.1), p0.y.mul(2), 0.3)).x.sub(0.5).add(nz(p0.mul(6)).y.sub(0.5).mul(0.5)).mul(u.foamRag).mul(smoothstep(0, 0.05, F));
      const Lr = L.add(rag), topY = L.add(F), tTop = topY.sub(ro.y).div(rd.y), t1 = min(h.t1, float(CUP.Y0).sub(ro.y).div(rd.y));
      If(h.D.greaterThan(0), () => {
        If(p0.y.greaterThan(Lr).and(p0.y.lessThan(topY)).and(F.greaterThan(0.004)), () => { out.assign(vec4(foamShade(p0, n0), 1)); })
        .ElseIf(p0.y.greaterThanEqual(topY).and(tTop.greaterThan(t1)), () => { out.assign(vec4(0)); })
        .ElseIf(p0.y.greaterThanEqual(topY).and(F.greaterThan(0.004)), () => { const p = ro.add(rd.mul(tTop)); out.assign(vec4(foamShade(p, normalize(vec3(rip(p).x.mul(3), 1, rip(p).y.mul(3)))), 1)); })
        .Else(() => {
          const over = p0.y.greaterThanEqual(L), ts = L.sub(ro.y).div(rd.y), start = t0.toVar(), refl = vec3(0).toVar(), keep = float(1).toVar();
          If(over, () => { start.assign(ts); const p = ro.add(rd.mul(ts)), g = rip(p).mul(2.2), n = normalize(vec3(g.x.add(u.slosh.x), 1, g.y.add(u.slosh.y))), cs = max(dot(rd.negate(), n), 0), fr = pow(cs.oneMinus(), 5).mul(0.98).add(0.02), R = reflect(rd, n);
            refl.assign(env(vec3(R.x, abs(R.y), R.z), 1).mul(fr)); keep.assign(fr.oneMinus()); const rr = refract(rd, n, 0.75); rd.assign(normalize(mix(rd, rr, 0.6))); ro; });
          const org = ro.add(normalize(P.sub(ro)).mul(start)).toVar(), len = max(over.select(min(hitCone(org, rd).t1, float(CUP.Y0).sub(org.y).div(rd.y)), t1.sub(start)), 0).toVar();
          const sol = this.tSolid.sample(c).level(0).toVar(), iA = this.tIceA.sample(c).level(0).toVar(), iB = this.tIceB.sample(c).level(0).toVar(), ts1 = sol.a.sub(start).toVar(), i0 = iA.z.sub(start).toVar(), i1 = iB.z.sub(start).toVar();
          const end = max(min(len, ts1), 0).toVar(), Tr = vec3(1).toVar(), C = vec3(0).toVar(), jit = S.interleavedGradientNoise ? S.interleavedGradientNoise(screenCoordinate.xy) : fract(sin(dot(screenCoordinate.xy, vec2(12.9898, 78.233))).mul(43758.5453)), time = fu.time;
          const NST = q.steps, prev = float(0).toVar();
          Loop(NST, ({ i }) => {
            const x = float(i).add(1).div(NST), tt = end.mul(x.mul(x).mul(0.55).add(x.mul(0.45))), ds = tt.sub(prev).toVar(), tm = prev.add(ds.mul(jit)).toVar(), p = org.add(rd.mul(tm)).toVar(); prev.assign(tt);
            const ice = step(i0, tm).mul(step(tm, i1)).mul(step(iA.z, 90)), g = toGrid(p), d = vec4(0).toVar();
            // fine threads the grid is too coarse for: milk edges are torn by noise that rides on the drink
            const fine = nz(p.mul(vec3(3.1, 1.7, 3.1)).add(vec3(0, time.mul(0.03), 0))).xyz.sub(0.5); d.assign(max(f.D.sample(f.tDye, g.add(fine.mul(0.035).mul(u.calm))), 0));
            const m = mixOf(d), A = m.A.toVar(), s = m.s.toVar(), col = m.C.toVar(), em = vec3(0).toVar();
            If(u.front.greaterThan(0.001), () => { const k = smoothstep(0, 0.22, u.front.mul(1.5).sub(nz(p.mul(1.4)).x.mul(0.55)).sub(length(p.xz).mul(0.4))), sk = skin(p, time); A.assign(mix(A, u.skinA, k)); s.assign(mix(s, u.skinS.mul(sk.dens), k)); col.assign(mix(col, u.skinC, k)); em.addAssign(sk.e.mul(k)); em.addAssign(u.glow2.mul(k.mul(k.oneMinus()).mul(4)).mul(3)); });
            const solidK = ice.oneMinus(), ext = A.add(s.mul(0.9)).mul(solidK).add(ice.mul(0.10)), Lt = lit(p), a = exp(ext.mul(ds).negate());
            C.addAssign(Tr.mul(Lt.mul(col).mul(exp(s.mul(solidK).mul(ds).mul(-0.9)).oneMinus()).add(Lt.mul(ice).mul(ds).mul(0.10)).add(em.mul(ds).mul(solidK))));
            Tr.mulAssign(a); If(max(Tr.r, max(Tr.g, Tr.b)).lessThan(0.012), () => { Break(); });
          });
          If(ts1.lessThan(len), () => { const p = org.add(rd.mul(ts1)); C.addAssign(Tr.mul(sol.rgb).mul(lit(p).add(0.03))); Tr.assign(vec3(0)); });
          // ice skin: a cold glint where a cube turns away from us
          If(iA.z.lessThan(90).and(i0.lessThan(end)).and(i0.greaterThan(0)), () => { const n = vec3(iA.xy, sqrt(max(float(1).sub(dot(iA.xy, iA.xy)), 0))), rim = pow(n.z.oneMinus(), 2.5), dens = exp(dot(f.D.sample(f.tDye, toGrid(org.add(rd.mul(i0.mul(0.5))))), u.s).mul(i0).negate().mul(0.9)); C.addAssign(env(reflect(rd, n), 1.5).mul(rim.mul(0.5).add(0.035)).mul(dens)); });
          // whatever is left shows the room, upside sideways like any glass of tea
          const bg = stage.room(vec2(P.x.mul(-1.15), P.y.add(0.10).add(P.y.sub(0.9).mul(0.05))), 2.5).add(env(vec3(P.x.mul(-2.2), 0.05, -1), 3).mul(0.25));
          C.addAssign(Tr.mul(bg));
          // meniscus: the drink climbs the wall and catches the light
          const men = L.sub(p0.y), line = exp(men.mul(men).div(0.00007).negate()).mul(over.select(0, 1)); C.assign(mix(C, C.mul(1.35).add(fu.key.add(fu.back).mul(0.05)), line));
          out.assign(vec4(C.mul(keep).add(refl), 1));
        });
      });
      return out;
    })());
    this.buildShell();
  }

  buildShell() {
    const { u, stage, f } = this, fu = f.u, env = stage.env, { H, R0, R1 } = CUP, rad = (z) => R0 + (R1 - R0) * z / H;
    const prof = [[0, 0.0085], [R0 * 0.72, 0.0085], [R0 * 0.86, 0.004], [R0 * 0.90, 0], [R0 - 0.012, 0], [R0 - 0.003, 0.005], [rad(0.02), 0.020]];
    for (let i = 0; i <= 30; i++) { const z = 0.05 + (H - 0.09) * i / 30; prof.push([rad(z), z]); }
    prof.push([R1 + 0.004, H - 0.022], [R1 + 0.022, H - 0.0125], [R1 + 0.036, H - 0.0112], [R1 + 0.052, H - 0.010], [R1 + 0.0575, H - 0.0065], [R1 + 0.058, H - 0.003], [R1 + 0.0565, H + 0.001], [R1 + 0.052, H + 0.004], [R1 + 0.028, H + 0.0042], [R1 - 0.002, H + 0.003], [R1 - 0.0075, H - 0.010]);
    const geo = this.geo = new T.LatheGeometry(prof.map(([x, y]) => new T.Vector2(x, y)), 160), dewT = texture(this.dewTex = dewMap(1024, 1536)), logo = texture(stage.tex("a/logo.webp", { srgb: true, mips: true }));
    const dewUV = () => vec2(atan(positionWorld.x, positionWorld.z).div(Math.PI), positionWorld.y.div(1.8).oneMinus());
    const dew = Fn(() => { const d = dewT.sample(dewUV()), on = smoothstep(0, 0.05, u.dew.sub(d.z)).mul(d.w).mul(step(positionWorld.y, 1.80)).mul(step(0.03, positionWorld.y)); return vec4(d.xy.sub(0.5).mul(2).mul(on), on, d.w); });
    const V = normalize(positionWorld.sub(cameraPosition)), basis = (n) => { const tx = normalize(vec3(n.z, 0, n.x.negate())), ty = S.cross(n, tx).negate(); return { tx, ty }; };
    const bump = (n, d) => { const b = basis(n); return normalize(n.add(b.tx.mul(d.x)).add(b.ty.mul(d.y.negate())).add(0)); };
    const mat = (node, o) => { const m = new T.NodeMaterial(); m.fragmentNode = node; m.transparent = true; m.depthWrite = false; Object.assign(m, o); return m; };
    const pre = { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor };

    // far wall: only its shine
    this.back = new T.Mesh(geo, mat(Fn(() => { const n = normalWorld.negate(), R = reflect(V, n), cs = abs(dot(V, n)), fr = pow(cs.oneMinus(), 5).mul(0.9).add(0.045); return vec4(env(R, 1).mul(fr).mul(u.empty), fr.mul(0.6)); })(), { side: T.BackSide, ...pre }));
    // near wall, first coat: the drink seen through curved plastic and dew
    const inner = (off) => { // refraction pulls the inside outwards, as any round glass of water does
      const n = normalWorld, rr = refract(V, n, 1 / 1.333), k = positionWorld.z.div(rr.z).negate(), hit = positionWorld.add(rr.mul(k)), flat = positionWorld.add(V.mul(positionWorld.z.div(V.z).negate()));
      const x = mix(flat.x, hit.x, 0.92).add(off.x), y = flat.y.add(off.y); return this.tIn.sample(vec2(x.div(2 * BOX.x).add(0.5), float(BOX.y1).sub(y).div(BOX.y1 - BOX.y0))).level(0); };
    this.near = new T.Mesh(geo, mat(Fn(() => {
      const d = dew(), off = d.xy.mul(vec2(-0.085, 0.085)), c = inner(off).toVar(), wet = c.a, fog = u.dew.mul(0.10).mul(d.z.oneMinus());
      If(u.metal.greaterThan(0.001), () => { const p = positionWorld, a = atan(p.x, p.z), q = vec3(a.mul(0.45).add(fu.time.mul(0.02)), p.y.mul(0.8).sub(fu.time.mul(0.05)), fu.time.mul(0.015)), w1 = this.nz(q).xyz.sub(0.5), w2 = this.nz(q.mul(2.7).add(w1.mul(0.4))).xyz.sub(0.5), n = normalize(normalWorld.add(w1.mul(0.9)).add(w2.mul(0.45))), R = reflect(V, n), g = env(R, 0.8).mul(vec3(1.0, 0.63, 0.20)).mul(1.5).add(fu.key.mul(vec3(1.0, 0.6, 0.18)).mul(dot(n, fu.keyDir).mul(0.5).add(0.5)).mul(0.16)); c.rgb.assign(mix(c.rgb, g, u.metal.mul(clamp(u.front, 0, 1)).mul(step(p.y, fu.level)))); });
      const lum = fu.key.add(fu.amb).mul(0.5); c.rgb.assign(mix(c.rgb, c.rgb.mul(0.88).add(lum.mul(0.10)), fog)); return vec4(c.rgb, 1).mul(wet).mul(u.ghost); })(), { side: T.FrontSide, ...pre }));
    // second coat: print, dew highlights, plastic shine, frost
    this.front = new T.Mesh(geo, mat(Fn(() => {
      const d = dew(), n0 = normalWorld, n = bump(n0, d.xy.mul(1.1)), p = positionWorld, cs = max(dot(V.negate(), n0), 0), wrap = (k) => dot(n0, k).mul(0.5).add(0.5);
      const R = reflect(V, n), fr = pow(cs.oneMinus(), 5).mul(0.85).add(0.042), shine = env(R, mix(0.6, 0, d.z)).mul(fr.add(d.z.mul(0.02))).toVar(), lip = smoothstep(H - 0.03, H - 0.012, p.y);
      const thru = stage.room(p.xy.add(n0.xy.mul(vec2(0.05, 0.12))), 1).mul(0.35).add(env(refract(V, n0, 0.68), 1).mul(0.55)); shine.assign(mix(shine, thru.add(env(reflect(V, n0), 0.5).mul(fr.add(0.10))), lip.mul(0.75)));
      const a = float(0).add(lip.mul(0.75)).add(pow(cs.oneMinus(), 3).mul(0.35)).toVar();
      const drop = d.z; shine.addAssign(env(normalize(vec3(-0.6, 0.7, 0.5)), 2).mul(pow(max(dot(n, normalize(vec3(-0.45, 0.62, 0.64))), 0), 40)).mul(drop).mul(0.9)); a.addAssign(drop.mul(0.06));
      const ang = atan(p.x, p.z), w = 0.60 * 913 / 1019, lu = vec2(ang.mul(rad(1.06)).div(w).add(0.5), float(1.06 + 0.30).sub(p.y).div(0.60)), ink = logo.sample(lu).a.mul(step(0, lu.x)).mul(step(lu.x, 1)).mul(step(0, lu.y)).mul(step(lu.y, 1)).mul(step(0, p.z)).mul(u.print);
      const inkL = vec3(1, 0.985, 0.95).mul(fu.key.mul(wrap(fu.keyDir)).mul(0.62).add(fu.amb.mul(0.95)).add(fu.back.mul(0.06)).add(fu.top.mul(0.4)).add(fu.inner.mul(0.10)));
      const o = vec4(shine, clamp(a, 0, 1)).toVar(); o.assign(vec4(inkL.add(shine), 1).mul(ink).add(o.mul(ink.oneMinus())));
      If(u.frost.greaterThan(0.001), () => { const q0 = vec3(ang.mul(0.37), p.y.mul(0.41), 0.2), wr = this.nz(q0.mul(1.3)).xyz.sub(0.5), v = this.nz(q0.mul(1.1).add(wr.mul(0.3))).x.mul(0.62).add(this.nz(q0.mul(3.7)).y.mul(0.26)).add(p.y.sub(0.9).abs().mul(-0.16)).add(0.22), k = smoothstep(0, 0.16, u.frost.mul(1.05).sub(v)), rg = (s, m) => pow(abs(this.nz(q0.mul(s).add(wr.mul(m))).z.sub(0.5)).mul(-5).add(1).max(0), 2), cr = rg(vec3(5.3, 9.1, 1), 1.1).mul(0.55).add(rg(vec3(13.7, 8.9, 1), 1.7).mul(0.45)).add(this.nz(q0.mul(23.1)).x.mul(0.25)); const fc = vec3(0.80, 0.92, 1).mul(fu.key.mul(wrap(fu.keyDir)).add(fu.amb).add(fu.back.mul(wrap(fu.backDir)))).mul(cr.add(0.35)); o.assign(mix(o, vec4(fc, 1).mul(clamp(cr.mul(0.8).add(0.42), 0, 1)), k.mul(0.94).mul(ink.mul(0.75).oneMinus()))); });
      return o.mul(u.ghost); })(), { side: T.FrontSide, ...pre }));
    this.back.renderOrder = 1; this.near.renderOrder = 2; this.front.renderOrder = 8;
  }

  // what is in one channel, {id: how much}: two milks poured one after the other blend into each other
  setLiquid(ch, mix) { if (typeof mix === "string") mix = { [mix]: 1 }; const all = Object.entries(mix), sum = all.reduce((a, x) => a + x[1], 0) || 1, A = [0, 0, 0], K = [0, 0, 0]; let s = 0; for (const [id, n] of all) { const o = optics(id), w = n / sum; for (let i = 0; i < 3; i++) { A[i] += o.a[i] * w; K[i] += o.k[i] * w; } s += o.s * w; } this.u.A[ch].value.fromArray(A); this.u.K[ch].value.fromArray(K); this.u.s.value.setComponent(ch, s); }
  // draw everything that belongs inside the cup. solids / ice are scenes of plain meshes
  draw(cam, solids, ice) {
    const r = this.r, c = this.boxCam, d = cam.z; this.u.cam.value.copy(cam); c.position.copy(cam); c.rotation.set(0, 0, 0); c.updateMatrixWorld();
    const n = 1, k = n / d; c.projectionMatrix.makePerspective(-(BOX.x + cam.x) * k, (BOX.x - cam.x) * k, (BOX.y1 - cam.y) * k, (BOX.y0 - cam.y) * k, n, 40, c.coordinateSystem); c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const old = r.getClearColor(new T.Color()), oa = r.getClearAlpha(), oc = r.autoClear; r.setClearColor(0x000000, 99); r.autoClear = true;
    r.setRenderTarget(this.solid); r.render(solids, c); r.setClearColor(new T.Color(0, 0, 99), 1);
    ice.overrideMaterial = this.iceMatA; r.setRenderTarget(this.iceA); r.render(ice, c); ice.overrideMaterial = this.iceMatB; r.setRenderTarget(this.iceB); r.render(ice, c); ice.overrideMaterial = null;
    r.setClearColor(old, oa); r.autoClear = oc; r.setRenderTarget(this.inside); this.pIn.render(r); r.setRenderTarget(null);
  }
  ripple() { this.r.setRenderTarget(this.wave[1]); this.pWave.render(this.r); this.wave.reverse(); this.tWave.value = this.wave[0].texture; this.r.setRenderTarget(null); this.drop.value.w = 0; }
}

// soft tileable noise, four different ones in r g b a
export function noise3(n) {
  const rnd = mulberry(7), out = new Uint8Array(n * n * n * 4), lat = (c) => { const g = new Float32Array(c * c * c * 4); for (let i = 0; i < g.length; i++) g[i] = rnd(); return g; };
  const oct = [[4, 0.55], [8, 0.29], [16, 0.16]].map(([c, w]) => [c, w, lat(c)]), sm = (t) => t * t * (3 - 2 * t);
  for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, o += 4) for (let ch = 0; ch < 4; ch++) {
    let v = 0; for (const [c, w, g] of oct) { const fx = x / n * c, fy = y / n * c, fz = z / n * c, x0 = fx | 0, y0 = fy | 0, z0 = fz | 0, X = sm(fx - x0), Y = sm(fy - y0), Z = sm(fz - z0), x1 = (x0 + 1) % c, y1 = (y0 + 1) % c, z1 = (z0 + 1) % c, G = (a, b, d) => g[((d * c + b) * c + a) * 4 + ch];
      const a = G(x0, y0, z0) * (1 - X) + G(x1, y0, z0) * X, b = G(x0, y1, z0) * (1 - X) + G(x1, y1, z0) * X, e = G(x0, y0, z1) * (1 - X) + G(x1, y0, z1) * X, h = G(x0, y1, z1) * (1 - X) + G(x1, y1, z1) * X; v += w * ((a * (1 - Y) + b * Y) * (1 - Z) + (e * (1 - Y) + h * Y) * Z); }
    out[o + ch] = Math.max(0, Math.min(255, ((v - 0.5) * 1.55 + 0.5) * 255)); }
  const t = new T.Data3DTexture(out, n, n, n); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
export function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// beads of cold water on the wall: slope in r g, when it appears in b, coverage in a
function dewMap(w, h) {
  const px = new Uint8Array(w * h * 4), rnd = mulberry(21), Z = new Float32Array(w * h); for (let i = 0; i < w * h; i++) { px[i * 4] = px[i * 4 + 1] = 128; }
  const drop = (cx, cy, r, birth, tall) => { const R = Math.ceil(r * tall) + 1, a = rnd() * 6.28, sk = 0.12 + rnd() * 0.16;
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const X = (cx + x + w * 4) % w | 0, Y = cy + y | 0; if (Y < 0 || Y >= h) continue; const an = Math.atan2(y, x), k = 1 + sk * Math.sin(an * 2 + a) + sk * 0.5 * Math.sin(an * 3 - a), dx = x / (r * k), dy = y / (r * k * tall) * (y < 0 ? 1.0 : 0.92), d = dx * dx + dy * dy; if (d >= 1) continue;
      const z = Math.sqrt(1 - d) * r, i = Y * w + X; if (z <= Z[i]) continue; Z[i] = z; const o = i * 4, s = 0.92; px[o] = 128 + dx * s * 127; px[o + 1] = 128 + dy * s * 127; px[o + 2] = birth * 255; px[o + 3] = Math.min(1, (1 - d) * r * 0.9) * 255; } };
  for (let i = 0; i < 15000; i++) drop(rnd() * w, rnd() * h, 0.8 + rnd() * 1.4, 0.05 + rnd() * 0.75, 1);
  for (let i = 0; i < 1500; i++) drop(rnd() * w, rnd() * h, 2 + rnd() ** 3 * 5, 0.25 + rnd() * 0.65, 1 + rnd() * 0.2);
  for (let i = 0; i < 120; i++) drop(rnd() * w, rnd() * h, 6 + rnd() ** 2 * 7, 0.45 + rnd() * 0.5, 1.1 + rnd() * 0.35);
  const t = new T.DataTexture(px, w, h, T.RGBAFormat); t.wrapS = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
