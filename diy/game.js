// The game itself: what is asked, in what order, and what the player's hands do.
import { GRIND, ITEMS, REACTIONS, SECOND, START, TOTAL, cost, describe, fromKey, join, label, mixName, numberOf, parts, rankOf } from "./recipe.js";
import { send, book } from "./send.js";
const $ = (s, e = document) => e.querySelector(s), el = (t, p = {}, ...k) => { const n = Object.assign(document.createElement(t), p); n.append(...k); return n; }, body = document.body, Q = new URLSearchParams(location.search);
const calmMotion = matchMedia("(prefers-reduced-motion:reduce)").matches, buzz = (n) => { try { navigator.vibrate?.(n); } catch {} };
const DOT = { red: "#C4431C", green: "#6E7F2A", assam: "#A8602A", cocoa: "#4A2114", jasmine: "#D9C46A", camellia: "#E0CF80", mum: "#E3A62B", fresh: "#fffaf0", evap: "#f6e8cd", almond: "#e9d9be", oat: "#e2cba4", syrup: "#d98a2b", condensed: "#fdf0cf", honey: "#dc8f16", pearl: "#1c120e", honeykonjac: "#a05a18", basil: "#3b3a35", grass: "#0c0a09", fishegg: "#efece2", foam: "#fff", whip: "#fff", cheese: "#fff0c4", stir: "#b9b4aa", latte: "#cfa77a", blend: "#8a8580" };
const STEPS = [
  { k: "base", from: "base", q: "เลือกชาตัวแรก", h: () => `เริ่มต้น ${START} บาท` },
  { k: "base2", from: "base", q: "ผสมชาอีกตัวไหม", h: () => `เพิ่ม ${SECOND} บาท ใส่ตัวเดิมซ้ำก็ได้`, skip: "ใช้ชาตัวเดียวพอ" },
  { k: "milk", from: "milk", many: "ใส่นมเพิ่มอีกไหม", q: "ใส่นมอะไรดี", h: () => "ผสมหลายนมก็ได้", skip: "ไม่ใส่นม" },
  { k: "sweet", from: "sweet", q: "เอาความหวานจากอะไร", skip: "ไม่หวานเลย" },
  { k: "level", q: "กดค้างที่แก้วเพื่อเท ปล่อยเมื่อพอ", h: () => `${label("sweet", r.sweet)} หรือแตะตัวเลขข้างหลอด` },
  { k: "bottom", from: "bottom", many: "ใส่ก้นแก้วเพิ่มอีกไหม", q: "ใส่อะไรไว้ก้นแก้ว", h: () => "ใส่หลายอย่างก็ได้", skip: "ไม่ใส่" },
  { k: "method", from: "method", q: "จะชงแบบไหน" },
  { k: "top", from: "top", q: "โปะหน้าด้วยอะไร", skip: "ไม่โปะ แค่นี้พอ" },
];
let bar, act, sound, r = {}, i = -1, busy = true, shown = null, props = null, view = { x: 0, y: 1.3, h: 4.1 }, layout = "intro", token = 0;

/* ---------- where the camera looks, so the cup always has room between the header and whatever is below ---------- */
function frame(snap) {
  const W = innerWidth, H = innerHeight, tall = W / H < .9 || W <= 760, a = W / H; const tube = tall && !$("#gauge").hidden; let top = 58, low = H - 40, x = tube ? (G?.kind === "grind" ? .30 : .18) : 0, up = 3.12, dn = -.16;
  if (layout === "intro") { if (tall) low = H * .60; else { x = -.17 * 4.1 * a; low = H * .90; } up = 2.5; } else if (layout === "bench") low = $("#bench").offsetTop + 30; else if (layout === "card") { if (tall) low = H - $("#card").offsetHeight - 6; else { low = H * .93; x = Math.min(.8, ($("#card").offsetWidth + 40) / 2 / H * 4.1); } }
  let h = (up - dn) * H / Math.max(120, low - top); if (tube) h = Math.max(h, (G?.kind === "grind" ? 2.4 : 2.2) / a); h = Math.min(h, 7.1, (9.5 - Math.abs(x) * 2) / a); const k = h / H, y = dn + low * k - h / 2; const yy = Math.max(layout === "card" && tall ? -9 : -2.36 - (layout === "bench" && tall ? (H - low) * .32 * k : 0) + h / 2, Math.min(4.76 - h / 2, y)); const s = bar.stage.view; view = { x, y: yy, h }; if (snap) Object.assign(s, view);
}
function glide(dt) { const s = bar.stage.view, e = 1 - Math.exp(-dt * 4.2); for (const k of ["x", "y", "h"]) s[k] += (view[k] - s[k]) * e; s.dy = (s.dy || 0) * (bar.show.name === "zerog" ? 1 : .95); place(); }
function place() {                                                                              // things of the page that stick to the cup
  if (!$("#gauge").hidden) { const [x, y] = bar.stage.toScreen(.62, .95); Object.assign($("#gauge").style, { left: Math.min(innerWidth - $("#gauge").offsetWidth - 6, x + 14) + "px", top: y + "px" }); }
  if (!$("#ring").hidden) { const [x, y] = bar.stage.toScreen(0, 1.0), [x2] = bar.stage.toScreen(.98, 1); const d = (x2 - x) * 2 + "px"; Object.assign($("#ring").style, { left: x + "px", top: y + "px", width: d, height: d }); }
}
const spot = (b) => { const q = ($("img,.dot", b) || b).getBoundingClientRect(); return bar.stage.toPlane(q.left + q.width / 2, q.top + q.height * .8); };

/* ---------- the bench ---------- */
function ask(n) {
  i = n; const s = STEPS[n]; if (!s) return finish(); busy = false; layout = "bench"; const tray = $("#tray"), sk = $("#skip"), got = s.many ? parts(r[s.k]) : []; tray.replaceChildren(); $("#q").textContent = got.length ? s.many : s.q; $("#hint").textContent = s.h && !got.length ? s.h() : ""; sk.hidden = !s.skip; sk.className = got.length ? "big" : ""; sk.textContent = got.length ? "พอแล้ว" : s.skip || ""; sk.onclick = () => choose(null, null);
  $("#gauge").hidden = s.k !== "level"; if (s.k === "level") gauge("level", (v) => { r.level = v; bill(); G.next = () => ask(n + 1); }); else { const list = ITEMS[s.from].filter((x) => x[0] !== "none"); tray.className = list.length < 4 ? "few" : list.length < 6 ? "row" : ""; const all = s.k === "base2"; if (all) $("#hint").textContent = `เพิ่ม ${SECOND} บาท ใส่ตัวเดิมซ้ำก็ได้`; const top = Math.max(...list.map(([id]) => props?.tray?.[id] ? props.tray[id].h / props.tray[id].ppu : 0)); for (const [id, name, baht] of list) { const p = props?.tray?.[id], b = el("button", { type: "button", className: "pick" }); if (p) { const im = el("img", { src: "a/" + p.file, alt: "", width: p.w, height: p.h, draggable: false }); im.style.height = `calc(var(--h,104px) * ${Math.max(.55, p.h / p.ppu / top).toFixed(3)})`; b.append(im); } else { const d = el("span", { className: "dot" }); d.style.setProperty("--c", DOT[id]); b.append(d); } b.append(name); const extra = s.k === "base" || all ? 0 : baht; const inside = got.includes(id); if (inside || extra) b.append(el("small", { textContent: inside ? "ใส่แล้ว" : `+${extra} บาท` })); b.disabled = inside; b.onclick = () => choose(id, b); b.dataset.id = id; tray.append(b); if (!inside) act.vessel.fetchFor(vesselOf(s.from, id)); } }
  $("#bench").hidden = false; $("#bench").classList.remove("busy"); frame();
}
const vesselOf = (k, id) => k === "base" ? "glass" : k === "bottom" ? "scoop-" + id : k === "top" ? { foam: "pitcher", cheese: "pitcher", whip: "nozzle" }[id] : id;
function work(on) { busy = on; $("#bench").classList.toggle("busy", on); }
function bill() { const rows = []; if (r.base) rows.push([label("base", r.base), START]); if (r.base2) rows.push([label("base", r.base2), SECOND]); for (const m of parts(r.milk)) rows.push([label("milk", m), cost("milk", m)]); if (r.level) rows.push([`${label("sweet", r.sweet)} ${r.level}%`, cost("sweet", r.sweet)]); for (const b of parts(r.bottom)) rows.push([label("bottom", b), cost("bottom", b)]); if (r.method) rows.push([mixName(r), cost("method", r.method)]); if (r.top && r.top !== "none") rows.push([label("top", r.top), cost("top", r.top)]);
  const u = $("#bill"); while (u.children.length > rows.length) u.lastChild.remove(); rows.forEach(([a, b], n) => { if (!u.children[n]) u.append(el("li", {}, el("span"), el("span"))); const [x, y] = u.children[n].children; x.textContent = a; y.textContent = b; }); u.hidden = !rows.length || layout === "card"; const sum = rows.reduce((a, x) => a + x[1], 0); $("#sum").hidden = !rows.length; $("#sum b").textContent = `${sum} บาท`; }
async function choose(id, b) {
  if (busy) return; const s = STEPS[i], me = token, at = b ? spot(b) : null, had = s.many ? parts(r[s.k]) : []; work(true); sound.play("tap"); buzz(8); b?.classList.add("out"); const live = () => me === token;
  if (s.many) { if (!id && had.length) return ask(i + 1); r[s.k] = join(s.k, [...had, id]); bill(); }
  if (s.k === "base") { r.base = id; bill(); await act.ice(8); if (!live()) return; await act.liquid("base", 0, id, { up: .90, secs: 1.9, from: at }); }
  else if (s.k === "base2") { r.base2 = id; bill(); if (id) await act.liquid("base", id === r.base ? 0 : 1, id, { up: .25, secs: 1.2, from: at, x: -.05 }); }
  else if (s.k === "milk") { if (id) await act.liquid("milk", 2, id, { up: [.28, .11, .09, .07][had.length], secs: 1.5 - had.length * .15, from: at }); else await act.liquid("base", 0, r.base, { up: .20, secs: .9, from: at }); }
  else if (s.k === "sweet") { r.sweet = id; r.level = 0; if (!id) { bill(); return live() && ask(i + 2); } r.at = at; act.vessel.warm(id); }
  else if (s.k === "bottom") { if (id) await act.topping(id, at, [1, .7, .55, .45, .4][had.length]); }
  else if (s.k === "method") { r.method = id; r.grind = 0; bill(); await { stir, latte, blend }[id](); }
  else if (s.k === "top") { r.top = id || "none"; bill(); if (id) await act.top(id, at); }
  if (live()) ask(s.many && id && had.length + 2 < ITEMS[s.from].length ? i : i + 1);                     // stays on the same question until the player says enough, or there is nothing left to add
}

/* ---------- the tube beside the cup: hold to pour the sweetness, hold to run the blender ---------- */
const SCALE = { level: [[0, 0], [25, .22], [50, .44], [100, .80], [120, 1]], grind: [[0, 0], [25, .25], [50, .5], [100, 1]] };
let G = null;
function gauge(kind, done) {
  const m = $(".marks"), box = $("#gauge"); box.className = kind; box.setAttribute("aria-label", kind === "grind" ? "ความละเอียดของการปั่น" : "ระดับความหวาน"); box.hidden = false;
  m.replaceChildren(...SCALE[kind].slice(1).map(([v, p]) => { const b = el("button", { type: "button" }, kind === "grind" ? el("b", { textContent: v }) : `${v}%`, kind === "grind" ? GRIND.find((x) => x[0] === v)[1] : ""); b.style.bottom = p * 100 + "%"; b.onclick = () => { if (G && !G.on && !G.end) { G.auto = p; down(); } }; return b; }));
  G = { kind, done, p: 0, v: 0, on: false, end: false, last: 0, ready: false }; paint(); $("#tray").replaceChildren(); $("#skip").hidden = true;
}
function paint() { $(".tube i").style.transform = `translateY(${(1 - G.p) * 100}%)`; $(".tube").classList.toggle("hot", G.kind === "level" && G.p > .82); }
async function down() { if (!G || G.on || G.end) return; const g = G, me = token; g.on = true; g.ready = g.kind === "grind"; buzz(10); if (g.ready) return; const ok = await act.holdStart(r.sweet, r.at); if (me !== token) return; g.ready = ok && g.on; }
async function up() {
  if (!G || !G.on) return; const g = G, me = token, P = SCALE[g.kind]; g.on = false; g.auto = null; if (g.kind === "level") { if (!g.ready && act.held && !act.held.flow) await act.wait(1.1); g.ready = false; await act.holdEnd(); if (me !== token) return; }
  let [v, p] = P.reduce((a, b) => (Math.abs(b[1] - g.p) < Math.abs(a[1] - g.p) ? b : a)); if (!v && g.p > .04) [v, p] = P[1]; if (!v) return; g.end = true; g.snap = p; sound.play("ding"); buzz(v === P.at(-1)[0] ? [20, 40, 20] : 14); g.done(v); await act.wait(.55); if (me === token) { G = null; $("#gauge").hidden = true; g.next?.(); }
}
function filling(dt) {
  if (!G) return; const g = G; if (g.kind === "grind") blending(g, dt);
  if (g.on && g.ready) { g.p = Math.min(1, g.p + dt / (g.kind === "grind" ? 3.6 : 3.0)); const n = SCALE[g.kind].filter((x) => x[1] <= g.p + 1e-3).length; if (n !== g.last) { g.last = n; if (n > 1) { sound.play("tap"); buzz(6); } } if (g.p >= 1 || (g.auto && g.p >= g.auto)) up(); paint(); } else if (g.end) { g.p += (g.snap - g.p) * Math.min(1, dt * 14); paint(); }
}

/* ---------- the three ways to mix ---------- */
const say = (q, h = "") => { $("#q").textContent = q; $("#hint").textContent = h; }, ring = (k) => { $("#ring .k").style.strokeDasharray = `${k * 100} 100`; };
let M = null;
function play(q, h, other) { layout = "bench"; $("#tray").replaceChildren(); say(q, h); const s = $("#skip"); s.hidden = false; s.textContent = other; $("#bench").classList.remove("busy"); $("#ring").hidden = false; ring(0); frame(); return new Promise((ok) => { M = { k: 0, ok, down: false, a: null, v: 0 }; s.onclick = () => { sound.play("tap"); if (M) M.help = true; }; }); }
function over() { $("#ring").hidden = true; $("#bench").classList.add("busy"); M = null; }
async function stir() { await act.hand.pick("spoon"); const loop = sound.loop("stir", true, { level: 0 }); M = null; const p = play("ลากนิ้ววนรอบแก้ว", "คนจนครบรอบ", "คนให้หน่อย"); M.type = "stir"; M.loop = loop; await p; over(); act.mixed(2.6); bar.swirl = 6; await act.wait(.9); act.hand.drop(); loop.stop(); sound.play("spoonTap"); bar.swirl = 2; await act.wait(.6); act.calm(); await act.wait(.3); }
async function latte() { const p = play("กดค้างนิ่ง ๆ ให้นมแยกชั้น", "อย่าเพิ่งขยับ", "รอเฉย ๆ"); M.type = "latte"; await p; over(); await act.wait(.4); act.calm(); }
async function blend() { await act.hand.pick("blender"); if (act.hand.o) act.hand.o.still = true; const loop = sound.loop("blend", true, { level: 0 }); layout = "bench"; say("กดค้างเพื่อปั่น ปล่อยเมื่อพอ", "หรือแตะระดับข้างหลอด"); $("#bench").classList.remove("busy"); await new Promise((ok) => { gauge("grind", (v) => { r.grind = v; bill(); G.next = ok; }); G.loop = loop; frame(); }); $("#bench").classList.add("busy"); bar.stage.shake = 0; loop.stop(); bar.churn = 1; act.mixed(5); await act.wait(.5); act.hand.drop(); await act.wait(.5); act.calm(); }
function blending(g, dt) {
  const on = g.on ? 1 : 0; g.v += (on - g.v) * Math.min(1, dt * 6); bar.churn = g.v * 9; bar.swirl = g.v * 7; bar.stage.shake = calmMotion ? 0 : g.v * .012; g.loop?.set({ level: g.v, pitch: .8 + g.v * .35 + g.p * .25 }); bar.moving = 3; if (g.p) bar.bits.crush(g.p); bar.cup.u.slush.value = 3.2 * g.p ** 1.6;
  bar.fluid.u.rate.value = g.v * 1.6; bar.fluid.u.goal.value.set(...bar.share()); if (g.v > .5 && Math.random() < dt * 22) bar.motes.splash((Math.random() - .5) * .3, (Math.random() - .5) * .3, bar.level + .02, 2, bar.tint(), .8);
}
function mixing(dt) {
  if (!M) return; const m = M, on = m.down || m.help; if (m.type === "stir") { if (m.help) { act.hand.a -= dt * 9; m.v = 9; m.k += dt * .42; } m.v *= Math.exp(-dt * 5); bar.swirl += (Math.min(11, m.v * 1.1) - bar.swirl) * Math.min(1, dt * 5); m.loop.set({ level: Math.min(1, m.v / 8) }); bar.fluid.u.rate.value = m.k > .5 ? (m.k - .5) * 2 : 0; const s = bar.share(); bar.fluid.u.goal.value.set(...s); bar.moving = 3; }
  if (m.type === "latte") { if (on) { m.k += dt * .42; if (!m.lay) { m.lay = 1; act.layered(); } } else m.k = Math.max(0, m.k - dt * .5); bar.moving = 3; }
  ring(Math.min(1, m.k)); if (m.k >= 1) { bar.stage.shake = 0; buzz(20); m.ok(); M = null; }
}
const cv = $("#c"); let lastA = null;
cv.addEventListener("pointerdown", (e) => { cv.setPointerCapture?.(e.pointerId); if (G) down(); if (M) { M.down = true; lastA = null; } });
addEventListener("pointermove", (e) => { if (bar) { bar.look = [(e.clientX / innerWidth - .5) * 2, (e.clientY / innerHeight - .5) * 2]; } if (!M || M.type !== "stir" || !M.down) return; const [x, y] = bar.stage.toScreen(0, 1.0), a = Math.atan2(e.clientY - y, e.clientX - x); if (lastA != null) { let d = a - lastA; if (d > Math.PI) d -= 6.2832; if (d < -Math.PI) d += 6.2832; act.hand.a = a; M.k += Math.min(.5, Math.abs(d)) / 6.2832 / 3.6; M.v = Math.min(12, M.v + Math.abs(d) * 2.6); } lastA = a; });
const release = () => { if (G) up(); if (M) M.down = false; }; addEventListener("pointerup", release); addEventListener("pointercancel", release); addEventListener("blur", release); cv.addEventListener("contextmenu", (e) => e.preventDefault());
addEventListener("keydown", (e) => { if (e.repeat || !/^( |Enter)$/.test(e.key) || e.target.closest("button,input,a,dialog")) return; if (G) down(); if (M) M.down = true; }); addEventListener("keyup", (e) => { if (/^( |Enter)$/.test(e.key) && !e.target.closest("button,input,a,dialog")) release(); });

/* ---------- the result ---------- */
async function finish() {
  const me = token; busy = true; $("#bench").classList.add("busy"); const d = (shown = describe(r)); if (Q.has("fx") && REACTIONS[Q.get("fx")]) { d.fx = Q.get("fx"); d.reaction = REACTIONS[d.fx].name; }
  bar.show.prepare(d.fx); sound.mood("tension"); bar.show.tension(true); for (let n = 0; n < 3; n++) { sound.play("heartbeat", { rate: 1 + n * .12 }); buzz(18); await act.wait(.62 - n * .08); if (me !== token) return; }
  if (calmMotion) bar.show.quiet = true; bar.show.play(d.fx); await act.wait(2.9); if (me !== token) return; card(d);
}
function card(d) {
  const c = $("#card"), b = book.add(d), G0 = { fireworks: "#FFC46B", whale: "#7FD6EE", ufo: "#9CF3B4", poison: "#8BE05A", galaxy: "#B49BFF", blackhole: "#FFB066", volcano: "#FF8A4A", gold: "#FFD166", bloom: "#FFB3C4", storm: "#9FC4FF", frost: "#A9DDFF", zerog: "#B9B4FF", duck: "#FFD84D", ghost: "#A5E3EA", disco: "#FF8AD8" }[d.fx]; c.style.setProperty("--glow", G0);
  $(".why b", c).textContent = (d.secret ? "สูตรลับ " : b.fresh ? "ค้นพบใหม่ " : "") + d.reaction; $(".why span", c).textContent = d.why; $("h2", c).replaceChildren(...d.title.split(" ").flatMap((x) => [el("span", { textContent: x }), " "])); $(".sub", c).textContent = `${d.part} ${d.how} ${d.taste}`; $(".quip", c).textContent = d.quip; c.classList.toggle("secret", d.secret); count($(".pts b", c), 0, d.points); $(".pts span", c).textContent = b.again ? "แก้วนี้เก็บแต้มไปแล้ว" : `รวมในสมุด ${b.total.toLocaleString()} แต้ม`;
  const st = $(".stats", c); st.replaceChildren(); for (const [n, v] of [["เคมีเข้ากัน", d.fit], ["ความแซ่บ", d.brave], ["โอกาสโดนขอดูด", d.sip]]) { const w = el("i"); st.append(el("dt", { textContent: n }), el("dd", { className: "bar" }, w), el("dd", { textContent: `${v}%` })); requestAnimationFrame(() => requestAnimationFrame(() => (w.style.width = Math.min(100, v) + "%"))); }
  for (const [n, v] of d.extra) st.append(el("dt", { className: "plus", textContent: n }), el("dd", { textContent: `+${v.toLocaleString()}` }));
  $(".lines", c).replaceChildren(...d.lines.map(([a, p]) => el("li", {}, el("span", { textContent: a }), el("span", { textContent: p }))), el("li", {}, el("span", { textContent: "ราคาตามป้าย DIY" }), el("span", { textContent: `${d.price} บาท` })));
  $(".note", c).textContent = `สูตรที่ ${numberOf(d.key).toLocaleString()} จาก ${TOTAL.toLocaleString()}${d.fx === "poison" ? " มีพิษเฉพาะในเกม ของจริงดื่มได้" : ""}`; $("#send").disabled = false; $("#send").textContent = "ส่งสูตรเข้าประกวด"; layout = "card"; $("#bench").hidden = true; $("#bill").hidden = true; $("#sum").hidden = true; c.hidden = false; c.scrollTop = 0; c.style.animation = "none"; c.offsetWidth; c.style.animation = ""; sound.play("reveal"); buzz(30); tally(); frame(); c.focus({ preventScroll: true });
}
function tally() { $("#bookbtn b").textContent = `${book.get().total.toLocaleString()} แต้ม`; }
function count(e, from, to) { if (calmMotion || document.hidden) { e.textContent = to.toLocaleString(); return; } const t0 = performance.now() + 350, me = (e.run = (e.run || 0) + 1), go = (t) => { if (e.run !== me) return; const k = Math.min(1, Math.max(0, (t - t0) / 900)); e.textContent = Math.round(from + (to - from) * (1 - (1 - k) ** 3)).toLocaleString(); if (k < 1) requestAnimationFrame(go); }; go(0); }
async function restart() {
  token++; M = null; G = null; busy = true; $("#card").hidden = true; $("#gauge").hidden = true; $("#ring").hidden = true; $("#bench").classList.add("busy"); $("#bill").hidden = true; $("#bill").replaceChildren(); $("#sum").hidden = true; $("#sum b").textContent = ""; act.hand.drop(); act.runs.forEach((x) => x.ok()); act.runs.length = 0; for (const n of ["stir", "blend", "pour"]) sound.loop(n, false); sound.play("slide"); bar.stream.state = 0; bar.stream.mesh.visible = false; bar.stream.hit?.(); const me = token; layout = "bench";
  bar.show.stop(); bar.show.aim({ window: [0, 0, 0], lamp: [0, 0, 0], glow: [0, 0, 0], flash: [0, 0, 0] }, 9); await act.wait(.55); if (me !== token) return; act.reset(); bar.reset(); r = {}; bar.show.stop(); bar.show.spd = 5; sound.mood("mix"); $("#again").hidden = false; ask(0);
}

/* ---------- a picture to keep ---------- */
async function snapshot() { const d = shown; bar.render(); const g0 = cv, k = document.createElement("canvas"); k.width = 1080; k.height = 1350; const g = k.getContext("2d"), [cx, cy] = bar.stage.toScreen(0, 1.35), s = g0.width / innerWidth, hh = innerHeight * s, vh = Math.min(hh, 3.9 / bar.stage.view.h * hh), vw = vh * .8, sx = Math.max(0, Math.min(g0.width - vw, cx * s - vw / 2)), sy = Math.max(0, Math.min(hh - vh, cy * s - vh * .56)); g.fillStyle = "#14110E"; g.fillRect(0, 0, 1080, 1350); g.drawImage(g0, sx, sy, vw, vh, 0, 0, 1080, 1350);
  const f = g.createLinearGradient(0, 820, 0, 1350); f.addColorStop(0, "rgba(14,11,9,0)"); f.addColorStop(.55, "rgba(14,11,9,.82)"); g.fillStyle = f; g.fillRect(0, 820, 1080, 530); await document.fonts.ready; g.fillStyle = "#F7F2EA"; g.textAlign = "center"; const wrap = (t, font, max) => { g.font = font; const seg = globalThis.Intl?.Segmenter ? [...new Intl.Segmenter("th", { granularity: "word" }).segment(t)].map((x) => x.segment) : t.split(/(?= )/), out = [""]; for (const w of seg) { if (g.measureText(out[out.length - 1] + w).width > max && out[out.length - 1]) out.push(w.trimStart()); else out[out.length - 1] += w; } return out; };
  const T = wrap(d.title, "600 68px Fahkwang, Anuphan, sans-serif", 940); let y = 1130 - (T.length - 1) * 84; g.font = "600 34px Anuphan, sans-serif"; g.fillText(`${d.secret ? "สูตรลับ " : ""}${d.reaction} ${d.points.toLocaleString()} แต้ม`, 540, y - 78); g.font = "600 68px Fahkwang, Anuphan, sans-serif"; for (const l of T) { g.fillText(l, 540, y); y += 84; } g.font = "500 32px Anuphan, sans-serif"; g.fillText(d.part, 540, y - 18); g.font = "500 30px Anuphan, sans-serif"; g.globalAlpha = .85; g.fillText("ชาฉัน DIY  chachan.in.th/diy", 540, 1296); return new Promise((ok) => k.toBlob(ok, "image/jpeg", .92)); }
async function save() { const b = await snapshot(); if (!b) return; const file = new File([b], "chachan-diy.jpg", { type: "image/jpeg" }); try { if (matchMedia("(pointer:coarse)").matches && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: shown.title }); return; } } catch (e) { if (e.name === "AbortError") return; } const a = el("a", { href: URL.createObjectURL(b), download: "chachan-diy.jpg" }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }

/* ---------- sending ---------- */
const F = $("#form"), form = $("form", F);
function openForm() { $(".what", F).textContent = `${shown.title} ${shown.part}`; $(".err", F).textContent = ""; form.hidden = false; $(".done", F).hidden = true; try { const m = JSON.parse(sessionStorage.getItem("diy-me") || "{}"); form.nick.value ||= m.nick || ""; form.contact.value ||= m.contact || ""; } catch {} F.showModal(); }
form.addEventListener("submit", async (e) => { e.preventDefault(); const err = $(".err", F), v = (n) => form[n].value.trim(), b = $("button[type=submit]", form); if (!v("nick")) { err.textContent = "ใส่ชื่อเล่นก่อน ร้านจะได้เรียกถูก"; form.nick.focus(); return; } if (v("contact").replace(/[\s-]/g, "").length < 4) { err.textContent = "ใส่เบอร์โทรหรือ LINE ID ที่ติดต่อได้"; form.contact.focus(); return; } if (!form.ok.checked) { err.textContent = "ติ๊กยินยอมก่อน ร้านถึงจะเก็บข้อมูลติดต่อได้"; form.ok.focus(); return; }
  err.textContent = ""; b.disabled = true; b.textContent = "กำลังส่ง"; const d = shown, a = await send({ key: d.key, nick: v("nick"), contact: v("contact"), own: v("own"), site: v("site"), ok: true }); b.disabled = false; b.textContent = "ส่งสูตร"; if (!a.ok) { err.textContent = a.why; return; } try { sessionStorage.setItem("diy-me", JSON.stringify({ nick: v("nick"), contact: v("contact") })); } catch {}
  form.own.value = ""; form.hidden = true; $(".done", F).hidden = false; $(".done p", F).textContent = `สูตรที่ ${a.no.toLocaleString()} ${a.same > 1 ? `มีคนคิดสูตรนี้เหมือนกันแล้ว ${a.same} คน` : "คุณเป็นคนแรกที่ส่งสูตรนี้"} ถ้าสูตรนี้ชนะ ร้านจะติดต่อกลับไป`; $("#send").textContent = "ส่งสูตรแล้ว"; $("#send").disabled = true; sound.play("stamp"); $(".done button", F).focus(); });
$("button[value=no]", form).onclick = () => F.close(); $(".done button", F).onclick = () => F.close();
const BK = $("#book"); function openBook() {
  const b = book.get(), all = Object.entries(REACTIONS), open = all.filter((x) => !x[1].secret), hush = all.filter((x) => x[1].secret), k = rankOf(b.total), had = (x) => b.fx.includes(x[0]), cups = Object.entries(b.cups).sort((x, y) => y[1] - x[1]).slice(0, 30);
  $(".total b", BK).textContent = b.total.toLocaleString(); $(".rank", BK).textContent = k.name; $(".next", BK).textContent = k.next ? `อีก ${(k.next[0] - b.total).toLocaleString()} แต้มได้เป็น${k.next[1]}` : "ไม่มีใครเหนือกว่านี้แล้ว";
  $(".n", BK).textContent = `เจอแล้ว ${open.filter(had).length} จาก ${open.length} แบบ`; $(".fx", BK).replaceChildren(...open.map((x) => had(x) ? el("li", { textContent: x[1].name }) : el("li", { className: "no", ariaLabel: "ยังไม่เจอ", textContent: "?" })));
  $(".hush", BK).replaceChildren(...hush.map((x) => el("li", { className: had(x) ? "" : "no" }, el("b", { textContent: had(x) ? x[1].name : "ยังไม่เจอ" }), el("span", { textContent: x[1].secret }))));
  $(".mine", BK).hidden = !cups.length; $(".cups", BK).replaceChildren(...cups.map(([key, p]) => { const f = fromKey(key), d = f && describe(f); return d ? el("li", {}, el("span", {}, el("b", { textContent: d.title }), el("small", { textContent: d.part })), el("span", { textContent: p.toLocaleString() })) : ""; }).filter(Boolean)); BK.showModal(); BK.scrollTop = 0;
} $("button", BK).onclick = () => BK.close();

/* ---------- start ---------- */
$("#send").onclick = openForm; $("#more").onclick = restart; $("#save").onclick = save; $("#again").onclick = restart; $("#bookbtn").onclick = openBook; tally();
const quiet = { start() {}, mute() {}, muted: true, play() {}, loop: () => ({ set() {}, stop() {} }), mood() {} };
(async () => {
  const go = $("#go"); try {
    const [{ Bar }, { Act }, s] = await Promise.all([import("./bar.js"), import("./tools.js"), import("./sound.js").then((m) => m.sound, () => quiet)]); sound = s; const mute = $("#mute"), show = () => mute.setAttribute("aria-pressed", String(!!sound.muted)); show(); mute.onclick = () => { sound.mute(!sound.muted); show(); };
    bar = await Bar.make(cv, { tier: Q.get("tier") || saved(), gl: Q.has("gl"), sound }); act = new Act(bar, sound); await act.vessel.load(); props = act.vessel.meta; frame(true); demo(); let last = performance.now(); const loop = (now) => { const dt = Math.min(.05, (now - last) / 1000); last = now; if (!document.hidden) step(dt); requestAnimationFrame(loop); }; if (Q.has("test")) window.game = { bar, act, step, choose, ask, get r() { return r; }, get i() { return i; }, get busy() { return busy; }, get M() { return M; }, get G() { return G; }, down, up, restart, finish, card, describe, snapshot, frame, async run(s) { const n = Math.round(s * 60); for (let k = 0; k < n; k++) { step(1 / 60, k < n - 1); await 0; await 0; if (k % 6 === 0) await new Promise((f) => setTimeout(f, 0)); } } }; else requestAnimationFrame(loop);
    addEventListener("resize", () => { bar.resize(); frame(true); }); sound.prepare?.(); for (const n of ["spoon", "blender"]) act.hand.get(n); if (!Q.has("test")) await act.vessel.warm("glass"); if (!Q.has("test")) { await bar.warm(); await new Promise((f) => setTimeout(f, 60)); } body.classList.add("ready"); go.disabled = false; go.textContent = "เริ่มชง"; go.onclick = () => { sound.start(); sound.play("tap"); body.classList.remove("intro"); $("#intro").hidden = true; restart(); }; window.ok = 1;
  } catch (e) { console.error(e); window.err = e.stack || String(e); go.textContent = "เครื่องนี้เปิดเกมไม่ได้"; $("#intro .small").textContent = "ลองเปิดหน้านี้ใน Chrome หรือ Safari รุ่นใหม่"; }
})();
// the cup on the title screen: already poured, milk still sinking through it
function demo() { bar.quiet = true; bar.level = 1.18; bar.amount = [.8, 0, 0, 0]; bar.cup.setLiquid(0, "red"); const u = bar.fluid.u; u.goal.value.set(1, 0, 0, 0); u.rate.value = 60; bar.moving = 1; bar.bits.addIce(8); for (const b of bar.bits.list) { b.wait = 0; b.p.y = .5 + Math.random() * .6; b.wet = true; } for (let k = 0; k < 40; k++) bar.update(1 / 60); u.rate.value = 0; bar.quiet = false; bar.cup.u.dew.value = .62; bar.pour(2, "fresh", { up: .34, secs: 1.8 }); bar.demo = 1; }
const saved = () => { try { return localStorage.getItem("chachan-diy-tier") || undefined; } catch {} };
let slow = 0, seen = 0, avg = 16;
function step(dt, dry) { if (bar.look && !calmMotion) { const e = bar.stage.eye, k = Math.min(1, dt * 3); e.x += (bar.look[0] * .34 - e.x) * k; e.y += (3.7 - bar.look[1] * .16 - e.y) * k; } glide(dt); filling(dt); mixing(dt); if (i >= 0) { const d = bar.cup.u.dew, want = bar.level > .3 ? .78 : 0; d.value += (want - d.value) * Math.min(1, dt * .16); } bar.update(dt); if (calmMotion) bar.stage.shake = 0; if (!dry) bar.render(); pace(dt); }
// keep it smooth: fewer pixels first, then a lighter drink next time
function pace(dt) { if (Q.has("test") || Q.has("tier")) return; avg += (dt * 1000 - avg) * .04; if (++seen < 90) return; if (avg > 25 && ++slow > 45) { slow = 0; seen = 30; const s = bar.stage, d = bar.r.getPixelRatio(); if (d > .85) { bar.q.dpr = Math.max(.8, d * .8); bar.resize(); } else if (bar.tier !== "low") { try { localStorage.setItem("chachan-diy-tier", bar.tier === "high" ? "mid" : "low"); } catch {} } } else if (avg <= 25) slow = 0; }
