import { Reel } from "./reel.js";
import { glider, GLIDES } from "./glide.js";
import { root, $, $$, clamp, smooth, el, whole, T, PAGE, BASE, EXT, pick, timeline, bookmark, fader, drawAhead, swapper, ready, leaps, branches } from "./shared.js";
root.classList.add("js");

/* ── copy from ../content.js ── */
$$("[data-stat]").forEach((n) => (n.textContent = T.stats[n.dataset.stat].value));
const { names, ids } = PAGE;
branches();

let shape = "";

/* ── menu stills ── */
const shots = $("#shots"), picker = $("#picker"); let pics = [], put, drink = Math.max(0, ids.indexOf(sessionStorage.getItem("drink"))); // coming back from a drink page lands on that drink
const still = (n) => `${BASE}s/${shape}/${n}.${EXT}`;
function show(i, focus) {
  drink = i; const m = T.menu[i];
  $("#dName").textContent = names[i] || m.name; $("#dDesc").innerHTML = whole(m.desc); $("#dPrice").textContent = m.price; $("#dMore").href = $("#dCup").href = `drinks/${ids[i]}.html`;
  [...picker.children].forEach((b, k) => b.setAttribute("aria-pressed", k === i)); if (focus) picker.children[i].focus();
  const img = pics[i]; if (!img) return; if (!img.src) img.src = img.dataset.src;
  const go = () => { if (drink !== i || pics[i] !== img) return; if (img.parentNode !== shots) { const first = !shots.firstChild; shots.replaceChildren(...pics); if (first) { img.classList.add("up"); img.offsetWidth; } } put(img); }; ready(img, go);
}
T.menu.forEach((m, i) => picker.append(el("button", { type: "button", textContent: names[i] || m.name, onclick: () => show(i) })));
picker.addEventListener("keydown", (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); show((drink + d + T.menu.length) % T.menu.length, true); } });
function dress() { // (re)load stills for the current camera; the old ones stay up until the first new one is ready
  pics = T.menu.map((m, i) => { const im = el("img", { alt: names[i] || m.name, decoding: "async" }); im.dataset.src = still("menu" + (i + 1)); return im; }); put = swapper(pics); show(drink);
  $("#three").replaceChildren(el("img", { src: still("three"), alt: "", loading: "lazy" }));
}
new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && pics.forEach((im) => im.src || (im.src = im.dataset.src))), { rootMargin: "300%" }).observe($("#menu"));

/* ── the film ── */
const film = $("#top"), beats = $$(".beat").map((n) => ({ n, f: +n.dataset.f })), COUNT = 264;
const reel = new Reel($("#reel"), { count: COUNT, cuts: [{ at: 120, width: 5 }, { at: 192, width: 9 }, { at: 228, width: 9 }] });
const PX = 0.022, HOLD = GLIDES ? 0.04 : 0.42; // screens of scroll per frame, and of rest at each stop (the glide parks by itself, so it needs hardly any)
const MELT = 0.8, REST = GLIDES ? 0.04 : 1.1; // then: screens to dissolve into the menu, and to rest on it before the branches slide over
let line = null, tail = { end: 0, menu: 0, out: 0 }, melt = 0, leave = 0;
function plan() {
  line = timeline(beats.map((b) => b.f), COUNT, { px: PX, hold: HOLD }); const y = line.end, H = innerHeight;
  tail = { end: y, menu: y + MELT * H, out: y + (MELT + REST) * H }; $("#menu").style.top = tail.menu + REST * 0.11 * H + "px"; film.style.height = tail.out + 2 * H + "px";
}
const top = () => film.offsetTop, glide = GLIDES && glider({ // every caption, then the menu, then the branches
  stops: () => [...beats.map((b, i) => ({ in: top() + line.marks[2 * i][0], out: top() + line.marks[2 * i + 1][0], f: b.f })), { in: top() + tail.menu, out: top() + tail.out }, { in: top() + tail.out + innerHeight, out: top() + tail.out + innerHeight }],
  seconds: [1.8, 1.4, 1.6, 1.5, 2.7, 1.8, 2.2, 1.7, 1.6, 1.7, 1.3], moves: () => reel.flow?.move,
});
const track = () => (reel.goal = line.frameAt(scrollY - film.offsetTop));
const shelf = $("#shelf"), three = $("#three"), head = $("header"); let shelfKey = "";
function ending(dt) { // picture dissolves to the menu; its words leave as the branches rise over it
  const y = scrollY - film.offsetTop, k = 1 - Math.exp(-dt * 10), a = clamp((y - tail.end) / (tail.menu - tail.end)), b = clamp((y - tail.out) / (innerHeight * 0.62));
  melt = Math.abs(a - melt) < 0.002 ? a : melt + (a - melt) * k; leave = Math.abs(b - leave) < 0.002 ? b : leave + (b - leave) * k;
  head.classList.toggle("off", y > tail.out + innerHeight * 1.25);
  const key = melt.toFixed(3) + leave.toFixed(3); if (key === shelfKey) return; shelfKey = key;
  shelf.style.visibility = melt ? "visible" : "hidden"; shots.style.opacity = smooth(clamp(melt / 0.75));
  three.style.opacity = smooth(leave); const t = smooth(clamp((melt - 0.6) / 0.4)) * (1 - smooth(clamp(leave * 2.2))); shelf.style.setProperty("--t", t); shelf.classList.toggle("live", t > 0.5);
}
reel.onframe = fader(beats);

function layout() {
  const p = pick(), back = bookmark(film, line);
  if (p.s !== shape) { shape = p.s; dress(); }
  plan(); reel.use(BASE + "f/" + p.set, EXT);
  back(line);
  track(); glide && glide.measure();
}
layout(); let rz, lw = innerWidth;
addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (innerWidth !== lw || Math.abs(innerHeight - reel.h) > 140) { lw = innerWidth; reel.h = innerHeight; layout(); } else reel.fit(); }, 150); }); reel.h = innerHeight;
addEventListener("scroll", track, { passive: true });
const settle = () => { track(); reel.at = reel.goal; reel.tick(0); ending(9); }; // show this place at once instead of running to it
let last = performance.now();
(function loop(t) { requestAnimationFrame(loop); const dt = Math.min(0.1, (t - last) / 1000 || 0); last = t; glide && glide.tick(dt); if (Math.abs(reel.goal - reel.at) > 60 && !glide?.busy) settle(); else { reel.tick(dt); ending(dt); } })(last);
const stopAt = (k) => () => { const s = glide.stops()[k]; return (s.in + s.out) / 2; };
if (glide) leaps({
  "#top": { y: () => 0, ready: () => reel.prepare(0) },
  "#menu": { y: stopAt(beats.length), ready: () => new Promise((r) => ready(pics[drink], r)) },
  "#order": { y: stopAt(beats.length + 1), ready: () => { const im = $("img", three); im.loading = "eager"; return im.decode().catch(() => {}); } },
}, (y) => { glide.jump(y); settle(); });
const go = { "#menu": "#menu", "#order": "#order", "#branches": "#order", "#contact": "#order" }[location.hash]; if (go) requestAnimationFrame(() => { $(go).scrollIntoView({ behavior: "instant" }); settle(); }); // these places only exist once the film is measured
drawAhead(beats.slice(1).map((b) => b.n), () => reel.drawn !== null && !glide?.busy);
window.__film = { reel, glide, frameAt: (y) => line.frameAt(y), marks: () => line.marks };
