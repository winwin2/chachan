// What the hands hold: bottles and scoops that tip, the bar spoon, the blender stick, and what goes on top.
import { T, N as S, GLTFLoader } from "./lib/three.js";
import { CUP, wall } from "./fluid.js";
import { LIQUID } from "./cup.js";
import { TOPPING } from "./bits.js";
import { HOME } from "./fx.js";
const { Fn, vec2, vec3, vec4, float, uniform, texture, uv, positionLocal, positionWorld, normalWorld, cameraPosition, mix, smoothstep, max, min, dot, normalize, reflect, pow, exp, step } = S;
const url = (f) => new URL("a/" + f, import.meta.url).href, ease = (t) => (t = Math.max(0, Math.min(1, t))) * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t;
const over = { transparent: true, depthWrite: false, depthTest: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor };

const oldSafari = +(/Version\/(\d+).*Safari/.exec(navigator.userAgent)?.[1] || 99) < 17;

// a photographed vessel, turned through its tilt frames
export class Vessel {
  constructor(bar) { this.bar = bar; this.meta = null; this.tex = {}; this.raw = {}; const n = () => texture(blank()), u = this.u = { a: uniform(0), b: uniform(0), k: uniform(0), grid: uniform(new T.Vector2(1, 1)), scale: uniform(1), glass: uniform(0), A: uniform(new T.Vector3()), len: uniform(1), tint: uniform(new T.Vector3(1, 1, 1)), show: uniform(0) };
    this.t = n(); this.tw = n(); this.th = n(); const m = Object.assign(new T.NodeMaterial(), over), at = (t, f) => t.sample(vec2(f.mod(u.grid.x), f.div(u.grid.x).add(0.001).floor()).add(vec2(uv().x, uv().y.oneMinus()).clamp(0.004, 0.996)).div(u.grid));
    const one = (f) => { const c = at(this.t, f), rgb = pow(c.rgb, vec3(2.2)).mul(u.scale), w = at(this.tw, f).r.mul(u.len), h = at(this.th, f).r, tea = rgb.mul(mix(exp(u.A.mul(w).negate()), vec3(1), h)); return vec4(mix(rgb, tea, u.glass), max(c.a, u.glass.mul(exp(u.A.y.mul(w).negate()).oneMinus()).mul(c.a.sqrt()))); };
    m.fragmentNode = Fn(() => { const c = mix(one(u.a), one(u.b), u.k); return vec4(c.rgb.mul(u.tint), c.a).mul(u.show); })(); this.mesh = new T.Mesh(new T.PlaneGeometry(1, 1), m); this.mesh.visible = false; this.mesh.renderOrder = 12; this.mesh.frustumCulled = false; bar.stage.scene.add(this.mesh); this.frame = 0; this.pos = [0, 0]; }
  async load() { try { const r = await fetch(url("props.json")); if (r.ok) this.meta = await r.json(); } catch {} }
  // bytes only, while the player is still choosing
  fetch(f) { return (this.raw[f] ||= fetch(url(f)).then((r) => (r.ok ? r.blob() : null), () => null)); }
  // unpacked off the main thread and handed to the graphics card at once, so nothing stalls when the vessel appears
  image(f) {
    return (this.tex[f] ||= (async () => {
      const b = await this.fetch(f); if (!b) { delete this.raw[f]; delete this.tex[f]; return null; } const set = (t) => Object.assign(t, { flipY: false, premultiplyAlpha: false, colorSpace: T.NoColorSpace, generateMipmaps: false, minFilter: T.LinearFilter });
      if (!oldSafari && window.createImageBitmap) try { const m = await createImageBitmap(b, { premultiplyAlpha: "none", colorSpaceConversion: "none" }), t = set(new T.Texture(m)); t.needsUpdate = true; this.bar.r.initTexture(t); return t; } catch {}
      const at = URL.createObjectURL(b); return new Promise((ok) => { const end = (t) => { URL.revokeObjectURL(at); ok(t); }, t = set(this.bar.stage.loader.load(at, () => end(t), undefined, () => end(null))); });
    })());
  }
  // a phone cannot hold every vessel at once: let go of the ones not needed for a while
  trim(keep) { this.used = [...keep, ...(this.used || []).filter((f) => !keep.includes(f))]; for (const f of this.used.splice(8)) { const p = this.tex[f]; delete this.tex[f]; p?.then((t) => { if (!t || [this.t, this.tw, this.th].some((n) => n.value === t)) return; t.image?.close?.(); t.dispose(); }); } }
  has(id) { return !!this.meta?.sprites?.[id]; }
  // which picture shows for an ingredient
  static of(k, id) { return k === "base" ? "glass" : k === "bottom" ? "scoop-" + id : id === "foam" ? "pitcher" : id === "whip" ? "nozzle" : id === "cheese" ? "pitcher" : id; }
  files(name) { const s = this.meta?.sprites?.[name]; return s ? [s.file, s.length?.file, s.glint?.file].filter(Boolean) : []; }
  fetchFor(name) { this.files(name).forEach((f) => this.fetch(f)); }
  warm(name) { return Promise.all(this.files(name).map((f) => this.image(f))); }
  async take(name, tea) { const s = this.s = this.meta?.sprites?.[name]; if (!s) return false; const [a, w, h] = await Promise.all([this.image(s.file), s.length ? this.image(s.length.file) : null, s.glint ? this.image(s.glint.file) : null]); if (!a) return false; const u = this.u; this.trim(this.files(name)); this.t.value = a; u.grid.value.set(s.cols, s.rows); u.scale.value = s.scale; u.glass.value = w ? 1 : 0; if (w) { this.tw.value = w; this.th.value = h; u.len.value = s.length.scale; const c = new T.Color(LIQUID[tea].clear), k = LIQUID[tea].s > 5 ? 1.6 : 1.9; u.A.value.set(...[c.r, c.g, c.b].map((v) => -Math.log(Math.max(v, .002)) / .62 * k)); } this.set(0); return true; }
  set(f) { const s = this.s; f = Math.max(0, Math.min(s.frames - 1, f)); this.frame = f; const i = Math.floor(f), j = Math.min(s.frames - 1, i + 1); this.u.a.value = i; this.u.b.value = j; this.u.k.value = f - i; }
  // where the spout is, relative to the pivot
  lip() { const s = this.s, f = this.frame, i = Math.floor(f), j = Math.min(s.frames - 1, i + 1), k = f - i, x = lerp(s.lip[i][0], s.lip[j][0], k), y = lerp(s.lip[i][1], s.lip[j][1], k); return [(x - s.pivot[0]) * s.unitsPerPixel, (s.pivot[1] - y) * s.unitsPerPixel]; }
  // move so the spout sits at (x, y)
  spoutAt(x, y) { const [a, b] = this.lip(); this.at(x - a, y - b); }
  at(x, y) { const s = this.s, w = s.w * s.unitsPerPixel, h = s.h * s.unitsPerPixel; this.pos = [x, y]; this.mesh.scale.set(w, h, 1); this.mesh.position.set(x - s.pivot[0] * s.unitsPerPixel + w / 2, y + s.pivot[1] * s.unitsPerPixel - h / 2, 0); }
  light() { const L = this.bar.light, t = [0, 1, 2].map((i) => (L.window[i] * .5 + L.lamp[i] * .5 + L.flash[i] * .3 + L.glow[i] * .1) / (HOME.window[i] * .5 + HOME.lamp[i] * .5)); this.u.tint.value.set(...t); }
}
function blank() { const t = new T.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); t.needsUpdate = true; return t; }

// models that move with the player's hand
const shade = (bar, m) => { const fu = bar.fluid.u, env = bar.stage.env, c = m.color || new T.Color(1, 1, 1), metal = m.metalness ?? 0, rough = m.roughness ?? 0.4, map = m.map; return Object.assign(new T.NodeMaterial(), { side: m.side, fragmentNode: Fn(() => { const n = normalize(normalWorld), v = normalize(positionWorld.sub(cameraPosition)), w = (d) => dot(n, d).mul(.5).add(.5), base = map ? texture(map).rgb.mul(vec3(c.r, c.g, c.b)) : vec3(c.r, c.g, c.b), fr = pow(max(dot(n, v).negate(), 0).oneMinus(), 5), L = fu.key.mul(pow(w(fu.keyDir), 1.4)).add(fu.back.mul(pow(w(fu.backDir), 2)).mul(.6)).add(fu.amb.mul(1.1)).add(fu.top.mul(max(n.y, 0)).mul(.5)); return vec4(mix(base.mul(L), env(reflect(v, n), rough * 5).mul(base).mul(1.15), metal).add(env(reflect(v, n), rough * 5).mul(fr.mul(.8).add(.04)).mul(1 - metal)), 1); })() }); };
export class Hand {
  constructor(bar) { this.bar = bar; this.m = {}; this.spin = 0; this.on = null; this.k = 0; this.a = 0; }
  async get(name) { return (this.m[name] ||= new GLTFLoader().loadAsync(url(`m-${name}.glb`)).then((g) => { const o = g.scene; o.traverse((x) => { if (x.isMesh) { x.material = shade(this.bar, x.material); x.renderOrder = 1.6; x.frustumCulled = false; } }); const w = new T.Group(); w.add(o); w.visible = false; this.bar.stage.scene.add(w); return w; }).catch((e) => (console.warn(name, e.message), null))); }
  async pick(name) { this.o = await this.get(name); this.on = name; }
  drop() { this.on = null; }
  step(dt) { this.k += ((this.on ? 1 : 0) - this.k) * Math.min(1, dt * 7); const o = this.o; if (!o) return; o.visible = this.k > .01; const lift = (1 - ease(this.k)) * 2.6; if (this.on === "blender" || o === this.last) this.last = null; const r = .20 * Math.min(1, this.k * 1.4), x = Math.cos(this.a) * r, z = Math.sin(this.a) * r * .8; o.position.set(x * (o.still ? .15 : 1) + lift * .25, .12 + lift, z * (o.still ? .15 : 1)); o.rotation.set(-z * .55, 0, x * .55 - .10); if (o.still) o.rotation.set(0, this.bar.time * .5, 0); }
}

// whipped cream, piped on in a rising swirl
export class Whip {
  constructor(bar) {
    const cup = bar.cup, n = 520, m = 22, turns = 3.35, P = [], N = [], K = [], I = []; const c = (t) => { const a = t * turns * 6.2832, r = .285 * Math.pow(1 - t, .72), y = .10 + .50 * Math.pow(t, .92); return new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); };
    for (let i = 0; i <= n; i++) { const t = i / n, p = c(t), q = c(Math.min(1, t + .002)), g = q.clone().sub(p).normalize(), up = new T.Vector3(0, 1, 0), s = new T.Vector3().crossVectors(g.lengthSq() ? g : up, up).normalize(), b = new T.Vector3().crossVectors(s, g).normalize(), R = .125 * Math.pow(1 - t, .55) * (1 - .12 * t) + .004; for (let j = 0; j < m; j++) { const a = j / m * 6.2832, f = 1 + .17 * Math.cos(a * 6 + t * 26), d = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a)); P.push(p.x + d.x * R * f, p.y + d.y * R * f, p.z + d.z * R * f); N.push(d.x, d.y, d.z); K.push(t); if (i < n) { const k = i * m + j, l = i * m + (j + 1) % m; I.push(k, l, k + m, l, l + m, k + m); } } }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("grow", new T.Float32BufferAttribute(K, 1)); g.setIndex(I); g.computeVertexNormals(); this.u = { k: uniform(0), melt: uniform(0) }; const t = S.varying(S.attribute("grow", "float")), mt = new T.NodeMaterial(); mt.side = T.DoubleSide; mt.positionNode = positionLocal.mul(vec3(1, float(1).sub(this.u.melt.mul(.35)), 1));
    mt.fragmentNode = Fn(() => { S.Discard(t.greaterThan(this.u.k)); const n = normalize(normalWorld), h = positionWorld.y.sub(bar.fluid.u.level), ao = smoothstep(-.02, .34, h).mul(.38).add(.62), v = normalize(positionWorld.sub(cameraPosition)); return vec4(cup.foamShade(positionWorld.mul(.6), n).mul(ao).mul(1.02).add(bar.stage.env(reflect(v, n), 3).mul(.035)), 1); })(); this.mesh = new T.Mesh(g, mt); this.mesh.visible = false; this.mesh.renderOrder = 3; this.mesh.frustumCulled = false; bar.stage.scene.add(this.mesh); this.bar = bar;
  }
  set(k) { this.u.k.value = k; this.mesh.visible = k > 0; } step() { this.bar.whipped = this.mesh.visible; if (this.mesh.visible) this.mesh.position.y = this.bar.level + this.bar.cup.u.foam.value - .06 + .004 * Math.sin(this.bar.time * 1.6); }
}

// every action the game can ask for, as promises
export class Act {
  constructor(bar, sound) { this.bar = bar; this.sound = sound; this.vessel = new Vessel(bar); this.hand = new Hand(bar); this.whip = new Whip(bar); this.runs = []; bar.tasks.push((dt) => { this.tick(dt); }); }
  // run fn(k, dt) with k from 0 to 1 over secs of game time
  over(secs, fn) { return new Promise((ok) => this.runs.push({ t: 0, secs, fn, ok })); }
  tick(dt) { for (const r of [...this.runs]) { r.t += dt; const k = Math.min(1, r.t / r.secs); r.fn?.(k, dt); if (k >= 1) { this.runs.splice(this.runs.indexOf(r), 1); r.ok(); } } this.hand.step(dt); this.whip.step(); this.vessel.light(); }
  wait(s) { return this.over(s); }
  async bring(name, from, side = 1, tea, h = 2.72) { const v = this.vessel; if (!(await v.take(name, tea))) return false; const [a, b] = from || [2.4 * side, .6], s = v.s, hover = [.34 * side, h], first = Math.max(0, (s.pours ?? 1) - 1), sx = v.mesh.scale; v.mesh.visible = true; v.u.show.value = 0; this.sound?.play("pick"); const lip0 = () => v.lip(); await this.over(.62, (k) => { const e = 1 - Math.pow(1 - k, 3); v.set(first * ease(k * 1.5 - .5)); const [lx, ly] = lip0(), X = lerp(a, hover[0] - lx, e), Y = lerp(b, hover[1] - ly, e) + Math.sin(k * Math.PI) * .25; v.at(X, Y); v.u.show.value = Math.min(1, k * 5); }); this.hover = hover; this.first = first; return true; }
  async leave(to, side = 1) { const v = this.vessel; if (!v.mesh.visible) return; const [x, y] = v.pos, f = v.frame, [a, b] = to || [2.4 * side, .6]; await this.over(.5, (k) => { const e = k * k * (3 - 2 * k); v.set(f * (1 - ease(k * 1.6))); v.at(lerp(x, a, e), lerp(y, b, e) + Math.sin(k * Math.PI) * .2); v.u.show.value = Math.min(1, (1 - k) * 4); }); v.mesh.visible = false; }
  async ice(n = 8) { this.bar.bits.addIce(n); for (let i = 0; i < n; i++) setTimeout(() => this.sound?.play("ice", { rate: .9 + Math.random() * .25, vol: .55 }), 420 + i * 70); await this.wait(1.25); }
  async liquid(k, ch, id, { up = .5, secs = 1.6, from, x = .07 } = {}) {
    const b = this.bar, v = this.vessel, name = Vessel.of(k, id), got = v.has(name) && (await this.bring(name, from, 1, id)), s = v.s, last = got ? s.frames - 1 : 0, pose = (f) => { v.set(f); v.spoutAt(this.hover[0], this.hover[1]); };
    if (got) await this.over(.22, (q) => pose(lerp(this.first, s.pours ?? 1, q))); const spout = got ? [...this.hover, .03] : [.34, 2.72, .03]; b.stream.start(id, spout, [x, 0, .05]); const S0 = this.sound?.loop("pour", true, { level: .1, fill: this.fill(), pitch: 1 }); await b.stream.hitP; const total = secs + .25;
    const flow = b.pour(ch, id, { up, secs, x }), tilt = this.over(total, (q) => { if (got) pose(lerp(s.pours ?? 1, Math.min(last, (s.pours ?? 1) + (last - (s.pours ?? 1)) * .82), q)); S0?.set?.({ level: .75 * Math.min(1, q * 8), fill: this.fill() }); });
    await flow; b.stream.stop(); S0?.stop?.(); await tilt; if (got) await this.leave(from); else await this.wait(.3);
  }
  fill() { return Math.max(0, Math.min(1, this.bar.level / 1.7)); }
  // held pours for sweetness: begin, then end when the finger lifts
  async holdStart(id, from) { const v = this.vessel, got = v.has(id) && (await this.bring(id, from, 1, id)); this.held = { id, got, from }; if (this.gone) { this.gone = false; return false; } const pose = (f) => { v.set(f); v.spoutAt(this.hover[0], this.hover[1]); }; if (got) await this.over(.18, (q) => pose(lerp(this.first, v.s.pours ?? 1, q))); this.bar.stream.start(id, got ? [...this.hover, .03] : [.34, 2.72, .03], [.05, 0, .04]); this.held.loop = this.sound?.loop("pour", true, { level: .3, fill: this.fill(), pitch: id === "syrup" ? 1.15 : .7 }); await this.bar.stream.hitP; this.held.flow = this.bar.pour(3, id, { up: .05, secs: 1e4, rate: .013, x: .05, r: .024, v: id === "syrup" ? 2 : 1.1, dye: 1 }); return true; }
  async holdEnd() { const h = this.held; if (!h) return; this.held = null; this.bar.endPour(); this.bar.stream.stop(); h.loop?.stop?.(); if (h.got) await this.leave(h.from); }
  async topping(id, from, share = 1) { const o = TOPPING[id], v = this.vessel, name = "scoop-" + id, got = v.has(name) && (await this.bring(name, from, 1, null, 2.5)), lv = this.bar.level, n = o.n; if (got) { const s = v.s; await this.over(.3, (q) => { v.set(lerp(this.first, s.pours ?? 1, q)); v.spoutAt(...this.hover); }); this.over(.85, (q) => { v.set(lerp(s.pours ?? 1, s.frames - 1, q)); v.spoutAt(...this.hover); }); } this.bar.bits.drop(id, [this.hover && got ? this.hover[0] - .06 : .2, 2.45, .02], share); for (let i = 0; i < 9; i++) setTimeout(() => this.sound?.play("plop", { rate: (o.r > .03 ? .9 : 1.35) + Math.random() * .3, vol: .5 }), 260 + i * 95); this.over(1.2, (q) => { this.bar.level = Math.min(1.78, lerp(lv, lv + .035 * share, ease(q))); }); await this.wait(1.0); if (got) await this.leave(from); await this.wait(.35); }
  mixed(k) { const f = this.bar.fluid.u, s = this.bar.share(); f.layer.value = 0; f.goal.value.set(...s); f.rate.value = k; this.bar.moving = 4; }
  layered() { const f = this.bar.fluid.u, [a, b, m, s] = this.bar.share(), t = a + b || 1; const milk = Math.min(.92, m * 2.6), low = [a / t * (1 - s * 1.2), b / t * (1 - s * 1.2), m * .06, s * 1.5], top = [a / t * (1 - milk), b / t * (1 - milk), milk, 0]; f.low.value.set(...low); f.goal.value.set(...(m > .01 ? top : [a * .7, b * .7 + a * .3, 0, 0])); f.layer.value = 1; f.rate.value = 1.0; this.bar.moving = 5; }
  calm() { const f = this.bar.fluid.u; this.bar.swirl = this.bar.churn = 0; f.rate.value = 0; }
  async top(id, from) {
    const b = this.bar, u = b.cup.u, v = this.vessel, name = Vessel.of("top", id), h = id === "whip" ? .06 : id === "cheese" ? .17 : .15, room = Math.max(.05, Math.min(h, 1.84 - b.level)); u.foamC.value.set(...(id === "cheese" ? [1, .93, .74] : [1, .975, .935])); u.foamRag.value = id === "cheese" ? .035 : .02;
    const got = v.has(name) && (await this.bring(name, from, 1, null, id === "whip" ? 2.62 : 2.45)), s = v.s; this.sound?.play(id === "whip" ? "whip" : "foam"); const two = id !== "whip"; if (two) b.stream.start(id === "cheese" ? "condensed" : "fresh", got ? [...this.hover, .03] : [.34, 2.5, .03], [0, 0, .04]);
    await this.over(id === "whip" ? 2.1 : 1.6, (q) => { if (got && s.frames > 1) { v.set(lerp(this.first, s.frames - 1, Math.min(1, q * 1.2))); v.spoutAt(...this.hover); } else if (got && id === "whip") { const a = q * 3.35 * 6.28, r = .22 * (1 - q); v.spoutAt(Math.cos(a) * r, b.level + .42 + .45 * q); } u.foam.value = room * ease(q * 1.1); if (id === "whip") this.whip.set(q); }); if (id === "whip") this.whip.set(1.01); b.stream.stop(); if (got) await this.leave(from); await this.wait(.3);
  }
  reset() { this.whip.set(0); this.vessel.mesh.visible = false; this.hand.drop(); this.runs.length = 0; this.held = null; this.calm(); }
}
