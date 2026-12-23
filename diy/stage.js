// The room: a photographed counter whose lights can be recoloured, a camera that frames any screen shape, and the lens.
import { T, N as S } from "./lib/three.js";
import { CUP, wallN, target, quad } from "./fluid.js";
const { Fn, If, Loop, vec2, vec3, vec4, float, uniform, texture, uv, screenCoordinate, screenUV, positionWorld, cameraPosition, mix, smoothstep, min, max, clamp, exp, sin, cos, length, dot, normalize, reflect, step, sqrt, abs, pow, fract, atan, acos } = S;
const D = 10.8, EYE = 3.7, GROUPS = ["window", "lamp", "glow", "flash"];

export class Stage {
  constructor(renderer, q) {
    this.r = renderer; this.q = q; this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(); this.cam.coordinateSystem = renderer.coordinateSystem; this.cam.position.set(0, EYE, D);
    this.view = { x: 0, y: 0.92, h: 4.1 }; this.eye = new T.Vector3(0, EYE, D); this.shake = 0; this.loader = new T.TextureLoader();
    const u = this.u = { win: uniform(new T.Vector4(-3.7, 3, 7.4, 4.1)), time: uniform(0), exposure: uniform(1), bloom: uniform(0.09), vig: uniform(0.30), grain: uniform(0.018), warp: uniform(0), pull: uniform(0), centre: uniform(new T.Vector2(0.5, 0.5)), white: uniform(0), tintLow: uniform(new T.Vector3(1, 1, 1)), fringe: uniform(0), aspect: uniform(1), zoom: uniform(1), spots: uniform(0), spotT: uniform(0), spotC: uniform(new T.Vector3(1, 1, 1)) };
    this.tint = GROUPS.map(() => uniform(new T.Vector3())); this.scale = GROUPS.map(() => uniform(1)); this.envScale = GROUPS.map(() => uniform(1));
    this.tPlate = GROUPS.map(() => texture(blank())); this.tPano = GROUPS.map(() => texture(blank()));
    // the panorama for this moment's lights, blurred copies included
    this.envT = new T.RenderTarget(512, 256, { type: T.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }); this.envT.texture.wrapS = T.RepeatWrapping; this.tEnv = texture(this.envT.texture);
    const sum = (list, scale, at) => list.map((t, i) => pow(t.sample(at).level(0).rgb, vec3(2.2)).mul(scale[i]).mul(this.tint[i])).reduce((a, b) => a.add(b));
    this.pEnv = quad(vec4(sum(this.tPano, this.envScale, screenCoordinate.xy.div(vec2(512, 256))), 1));
    this.env = (d, lod = 0) => { const n = normalize(d); return this.tEnv.sample(vec2(atan(n.x, n.z.negate()).div(6.28319).add(0.5), acos(clamp(n.y, -1, 1)).div(3.14159))).level(float(lod)).rgb; };
    // the room on its own, for looking through glass
    this.back = new T.RenderTarget(8, 8, { type: T.HalfFloatType, depthBuffer: true, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }); this.tBack = texture(this.back.texture);
    this.main = new T.RenderTarget(8, 8, { type: T.HalfFloatType, depthBuffer: true, samples: q.msaa }); this.tMain = texture(this.main.texture);
    this.room = (p, lod = 0) => this.tBack.sample(vec2(p.x.sub(u.win.x).div(u.win.z), u.win.y.sub(p.y).div(u.win.w))).level(float(lod)).rgb;
    this.plate = (p) => { const k = float(D).div(float(D).sub(p.z)), a = vec2(p.x.mul(k).add(4.8).div(9.6), float(4.8).sub(p.y.sub(EYE).mul(k).add(EYE)).div(7.2).sub(1).abs().oneMinus()); return sum(this.tPlate, this.scale, a); };
    this.roomScene = new T.Scene(); this.cupImage = null;
    this.buildPost();
  }
  tex(url, { srgb = false, mips = false } = {}) { const t = this.loader.load(new URL(url, import.meta.url).href, () => { this.loaded = (this.loaded || 0) + 1; }); t.flipY = false; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.generateMipmaps = mips; t.minFilter = mips ? T.LinearMipmapLinearFilter : T.LinearFilter; if (mips) t.anisotropy = 4; return t; }
  image(url) { return new Promise((ok) => { const t = this.loader.load(new URL(url, import.meta.url).href, () => ok(t), undefined, () => ok(null)); t.flipY = false; t.colorSpace = T.NoColorSpace; t.generateMipmaps = false; t.minFilter = T.LinearFilter; }); }
  async load() {
    let set = null; try { const a = await fetch(new URL("a/set.json", import.meta.url)); if (a.ok) set = await a.json(); } catch {}
    const small = this.q.small ? "-s" : "", imgs = set ? await Promise.all(GROUPS.flatMap((g) => [this.image(`a/plate-${g}${small}.webp`), this.image(`a/env-${g}.webp`)])) : [];
    GROUPS.forEach((g, i) => { const p = imgs[i * 2], e = imgs[i * 2 + 1]; if (p) { this.tPlate[i].value = p; this.scale[i].value = set.groups[g].scale; } if (e) { e.wrapS = T.RepeatWrapping; this.tPano[i].value = e; this.envScale[i].value = set.groups[g].envScale; } });
    if (!set) stand_in(this); this.set = set; this.buildRoom(set?.proxies);
    return set;
  }
  buildRoom(proxies) {
    const quads = proxies?.length ? proxies.map((p) => p.corners || p.quad || p.points || p) : [[[-9, 1.9, 0], [9, 1.9, 0], [9, -7, 0], [-9, -7, 0]], [[-12, 1.9, 0], [12, 1.9, 0], [12, 1.9, 9], [-12, 1.9, 9]]];
    for (const c of quads) { const g = new T.BufferGeometry(), P = c.map(([x, y, z]) => new T.Vector3(x, z, z === 0 && y < -4 ? 7.6 : -y)); // the counter runs on under the bench: below the plate it is the plate mirrored
      g.setAttribute("position", new T.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((i) => P[i].toArray()), 3)); g.computeVertexNormals();
      const flat = Math.abs(P[0].y - P[2].y) < 1e-3 && P[0].y < 0.05, m = new T.NodeMaterial(); m.side = T.DoubleSide;
      m.fragmentNode = Fn(() => { const p = positionWorld, base = this.plate(p).toVar();
        if (flat) If(length(p.xz.mul(vec2(1, 0.4)).sub(vec2(0, 0.25))).lessThan(1.1), () => {            // the cup mirrored in brushed steel
          const V = normalize(p.sub(cameraPosition)), acc = vec4(0).toVar(), n0 = S.interleavedGradientNoise(screenCoordinate.xy).toVar();
          Loop(8, ({ i }) => { const a = float(i).add(n0).div(8).sub(0.5), b = fract(n0.mul(7.13).add(float(i).mul(0.618))).sub(0.5), n = normalize(vec3(a.mul(0.10), 1, b.mul(0.30))), R = reflect(V, n);
            const k0 = float(CUP.R0), kb = (CUP.R1 - CUP.R0) / CUP.H, k = k0.add(p.y.mul(kb)), A = dot(R.xz, R.xz).sub(R.y.mul(R.y).mul(kb * kb)), B = dot(p.xz, R.xz).sub(k.mul(R.y).mul(kb)), C = dot(p.xz, p.xz).sub(k.mul(k)), dd = B.mul(B).sub(A.mul(C)), t = B.negate().sub(sqrt(max(dd, 0))).div(A), h = p.add(R.mul(t)), ok = step(0, dd).mul(step(0, t)).mul(step(h.y, 1.88)).mul(step(0.0, h.y));
            const c = this.tCup.sample(vec2(h.x.div(1.2).add(0.5), float(1.98).sub(h.y).div(2.04))).level(0); acc.addAssign(vec4(c.rgb, c.a).mul(ok)); });
          acc.divAssign(8); const far = smoothstep(1.7, 0.2, p.z); base.assign(base.mul(acc.a.mul(0.75).mul(far).oneMinus()).add(acc.rgb.mul(0.52).mul(far))); });
        If(this.u.spots.greaterThan(0.001), () => { const d = normalize(p.sub(vec3(0, 3.0, 1.6))), la = S.asin(d.y).mul(7.5), row = la.floor(), n = cos(row.add(0.5).div(7.5)).mul(20).floor().max(4), lo = atan(d.x, d.z).div(6.28319).add(this.u.spotT.mul(0.045)).mul(n), e = vec2(fract(la).sub(0.5), fract(lo).sub(0.5)), h = S.hash(row.mul(57).add(lo.floor().add(400))), k = smoothstep(0.24, 0.13, length(e)).mul(h.mul(0.8).add(0.4)), tone = mix(this.u.spotC, this.u.spotC.zxy, step(0.5, h)); base.addAssign(pow(this.tPlate[0].sample(vec2(p.x.mul(float(D).div(float(D).sub(p.z))).add(4.8).div(9.6), float(4.8).sub(p.y.sub(EYE).mul(float(D).div(float(D).sub(p.z))).add(EYE)).div(7.2))).level(0).rgb, vec3(2.2)).mul(this.scale[0]).add(0.004).mul(tone).mul(k).mul(this.u.spots).mul(1.6)); });
        return vec4(base, 1); })();
      this.roomScene.add(new T.Mesh(g, m)); }
    const m = new T.NodeMaterial(); m.depthTest = m.depthWrite = false; m.fragmentNode = vec4(this.tBack.sample(screenUV).level(0).rgb, 1); m.vertexNode = vec4(S.positionLocal.xy, 0, 1);
    const bg = new T.Mesh(new T.PlaneGeometry(2, 2), m); bg.frustumCulled = false; bg.renderOrder = -10; this.scene.add(bg);
  }
  buildPost() {
    const u = this.u, B = 6; this.blo = Array.from({ length: B }, () => target(8, 8)); this.blu = Array.from({ length: B - 1 }, () => target(8, 8));
    const down = (src, t) => quad(Fn(() => { const s = screenCoordinate.xy.div(vec2(t.w, t.h)), e = vec2(1).div(vec2(t.sw, t.sh)), a = (x, y) => src.sample(s.add(e.mul(vec2(x, y)))).level(0).rgb; return vec4(min(a(-1, -1).add(a(1, -1)).add(a(-1, 1)).add(a(1, 1)).mul(0.125).add(a(0, 0).mul(0.25)).add(a(-2, 0).add(a(2, 0)).add(a(0, 2)).add(a(0, -2)).mul(0.0625)), vec3(40)), 1); })());
    this.sz = Array.from({ length: B }, () => ({ w: uniform(1), h: uniform(1), sw: uniform(1), sh: uniform(1) })); this.tb = this.blo.map((t) => texture(t.texture)); this.tu = this.blu.map((t) => texture(t.texture));
    this.pDown = this.blo.map((_, i) => down(i ? this.tb[i - 1] : this.tMain, this.sz[i]));
    this.pUp = this.blu.map((_, i) => { const t = this.sz[i], hi = this.tb[i], lo = i === B - 2 ? this.tb[B - 1] : this.tu[i + 1]; return quad(Fn(() => { const s = screenCoordinate.xy.div(vec2(t.w, t.h)), e = vec2(1).div(vec2(t.w, t.h)).mul(1.2), a = (x, y) => lo.sample(s.add(e.mul(vec2(x, y)))).level(0).rgb; return vec4(hi.sample(s).level(0).rgb.mul(0.55).add(a(-1, -1).add(a(1, -1)).add(a(-1, 1)).add(a(1, 1)).mul(0.0625).add(a(0, 0).mul(0.25)).add(a(-1, 0).add(a(1, 0)).add(a(0, 1)).add(a(0, -1)).mul(0.125)).mul(0.85)), 1); })()); });
    this.pOut = quad(Fn(() => {
      const s0 = screenUV.toVar(), q = s0.sub(u.centre).mul(vec2(u.aspect, 1)), r = length(q).add(1e-4);
      s0.subAssign(q.div(r).mul(min(u.warp.mul(exp(r.mul(u.zoom).mul(-7))).add(u.pull.mul(0.012).div(r.mul(u.zoom).add(0.04))).div(u.zoom), r.mul(0.985))).div(vec2(u.aspect, 1)));      // a lens in space: straight lines bend round the cup
      const fr = s0.sub(0.5).mul(u.fringe), col = vec3(this.tMain.sample(s0.add(fr)).level(0).r, this.tMain.sample(s0).level(0).g, this.tMain.sample(s0.sub(fr)).level(0).b).toVar();
      const glow = this.tu[0].sample(s0).level(0).rgb; col.assign(col.add(max(glow.sub(0.55), 0).mul(u.bloom.mul(1.0))).add(glow.mul(u.bloom.mul(0.35))));
      const v = s0.sub(0.5), r2 = dot(v, v).mul(2); col.mulAssign(float(1).sub(pow(r2, 1.3).mul(u.vig)));
      const a = S.agxToneMapping(col, u.exposure), srgb = pow(clamp(a, 0, 1), vec3(1 / 2.2)).toVar(); srgb.assign(mix(srgb, srgb.mul(srgb).mul(float(3).sub(srgb.mul(2))), 0.42)); srgb.mulAssign(mix(u.tintLow, vec3(1), smoothstep(0, 0.5, srgb.g)));
      const g = fract(sin(dot(screenCoordinate.xy.add(fract(u.time).mul(311)), vec2(12.9898, 78.233))).mul(43758.5453)).sub(0.5); srgb.addAssign(g.mul(u.grain).mul(1.2)); return vec4(mix(srgb, vec3(1, .985, .95), u.white), 1);
    })());
  }
  resize(w, h, dpr) {
    this.w = w; this.h = h; const W = Math.max(8, Math.round(w * dpr)), H = Math.max(8, Math.round(h * dpr)); this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.main.setSize(W, H); this.back.setSize(W, H); this.u.aspect.value = w / h;
    let a = W, b = H; this.blo.forEach((t, i) => { const s = this.sz[i]; s.sw.value = a; s.sh.value = b; a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); t.setSize(a, b); this.blu[i]?.setSize(a, b); s.w.value = a; s.h.value = b; });
  }
  // how much of the counter shows: all of `need` (width, height round the cup) always fits
  frame() {
    const a = this.w / this.h, v = this.view, h = v.h, w = h * a, x0 = v.x - w / 2, y1 = v.y + (v.dy || 0) + h / 2, s = this.shake, j = () => (Math.random() - 0.5) * s; const jx = j(), jy = j();
    this.u.win.value.set(x0 + jx, y1 + jy, w, h); const c = this.cam, n = 0.5, k = n / this.eye.z; c.position.copy(this.eye); c.rotation.set(0, 0, 0); c.updateMatrixWorld();
    c.projectionMatrix.makePerspective((x0 + jx - c.position.x) * k, (x0 + w + jx - c.position.x) * k, (y1 + jy - c.position.y) * k, (y1 - h + jy - c.position.y) * k, n, 60, c.coordinateSystem); c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }
  toScreen(x, y, z = 0) { const v = new T.Vector3(x, y, z).project(this.cam); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h]; }
  toPlane(px, py) { const w = this.u.win.value; return [w.x + px / this.w * w.z, w.y - py / this.h * w.w]; }
  drawRoom() { const r = this.r; r.setRenderTarget(this.envT); this.pEnv.render(r); r.setRenderTarget(this.back); r.render(this.roomScene, this.cam); r.setRenderTarget(null); }
  draw() { const r = this.r; r.setRenderTarget(this.main); r.render(this.scene, this.cam); this.blo.forEach((t, i) => { r.setRenderTarget(t); this.pDown[i].render(r); }); for (let i = this.blu.length - 1; i >= 0; i--) { r.setRenderTarget(this.blu[i]); this.pUp[i].render(r); } r.setRenderTarget(null); this.pOut.render(r); }
}
function blank() { const t = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; }
// a rough room to work in until the photographed one is there
function stand_in(st) {
  const make = (w, h, fn) => { const d = new Uint8Array(w * h * 4); for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) { const c = fn(x / w, y / h); for (let i = 0; i < 3; i++) d[o + i] = 255 * Math.min(1, Math.max(0, c[i] ?? c[0])) ** (1 / 2.2); d[o + 3] = 255; } const t = new T.DataTexture(d, w, h); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t; };
  const g = (x, m, s) => Math.exp(-((x - m) ** 2) / s / s), box = (x, a, b, e) => Math.min(1, Math.max(0, (x - a) / e)) * Math.min(1, Math.max(0, (b - x) / e)), one = (v) => [v, v, v];
  const plates = [(x, y) => one(y > .52 ? .20 + .10 * g(x, .2, .4) : .10 + .06 * x), (x, y) => { const v = y > .52 ? .10 + .25 * g(x, .5, .25) * g(y, .52, .3) : .06 + .5 * g(x, .5, .2) * g(y, .33, .2); return [v, v * .8, v * .55]; }, (x, y) => one(y > .52 ? .8 * g(x, .5, .12) * g(y, .66, .13) : .12 * g(x, .5, .3)), (x, y) => one(y > .52 ? .6 * g(x, .5, .25) : .2)];
  const panos = [(x, y) => one(.05 + 1.0 * box(x, .78, .90, .01) * box(y, .15, .48, .02) * (Math.abs(x - .84) < .004 ? .2 : 1) + .25 * box(x, .02, .10, .05) * box(y, .2, .4, .05)), (x, y) => { const v = .03 + .9 * box(x, .42, .62, .02) * box(y, .36, .42, .01) + .10 * g(x, .5, .2) * g(y, .45, .2); return [v, v * .78, v * .5]; }, (x, y) => one(y > .5 ? .2 : .02), (x, y) => one(y < .12 ? 1 : .05)];
  GROUPS.forEach((_, i) => { st.tPlate[i].value = make(192, 144, plates[i]); const e = make(256, 128, panos[i]); e.wrapS = T.RepeatWrapping; st.tPano[i].value = e; st.scale[i].value = 0.22; st.envScale[i].value = i < 2 ? 6 : 2; });
}
