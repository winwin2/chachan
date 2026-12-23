/* One drink: its ingredients lift off the counter and hang round the cup as the page scrolls. */
import { Reel } from "./reel.js";
import { glider, GLIDES } from "./glide.js";
import { root, $, $$, clamp, el, T, PAGE, BASE, EXT, pick, timeline, bookmark, fader, drawAhead, leaps, branches } from "./shared.js";
const n = PAGE.drink, id = PAGE.ids[n], COUNT = 80;
root.classList.add("js"); try { sessionStorage.setItem("drink", id); } catch {}
$$("[data-price]").forEach((b) => (b.textContent = T.menu[n].price)); // prices live in ../content.js
branches();

const film = $("#top"), beats = $$(".beat").map((b) => ({ n: b, f: +b.dataset.f })), stops = beats.map((b) => b.f), steps = $("#steps");
const reel = new Reel($("#reel"), { count: COUNT, reach: COUNT, only: EXT === "avif" ? null : new Set(stops) }); // the small WebP set holds the stops only
let line, now = null;
$$(".beat[data-step]").forEach((b) => steps.append(el("button", { type: "button", textContent: b.dataset.step, onclick: () => (glide ? glide.to(stops.indexOf(+b.dataset.f), 1.3) : scrollTo({ top: film.offsetTop + line.yAt(+b.dataset.f) + innerHeight * 0.12 })) })));
const buttons = [...steps.children], targets = $$(".beat[data-step]").map((b) => +b.dataset.f), fade = fader(beats);
reel.onframe = (x) => {
  fade(x); const k = targets.reduce((a, f, i) => (Math.abs(f - x) < Math.abs(targets[a] - x) ? i : a), 0), on = x > 6, near = Math.abs(targets[k] - x) < 7 ? k : -1;
  if (near !== now) { now = near; buttons.forEach((b, i) => b.setAttribute("aria-current", i === near ? "step" : "false")); }
  steps.classList.toggle("live", on);
};
const top = () => film.offsetTop, glide = GLIDES && glider({ stops: () => beats.map((b, i) => ({ in: top() + line.marks[2 * i][0], out: top() + line.marks[2 * i + 1][0], f: b.f })), seconds: [1.5, 1.8, 1.4, 1.6, 1.5], moves: () => reel.flow?.move });
const head = $("header"), track = () => { const y = scrollY - film.offsetTop; reel.goal = line.frameAt(y); head.classList.toggle("off", y > film.offsetHeight - 90); };
function layout() {
  const p = pick(), back = bookmark(film, line);
  line = timeline(stops, COUNT, GLIDES ? { px: 0.03, hold: 0.04 } : { px: 0.03, hold: 0.45, first: 0.12 }); film.style.height = line.end + innerHeight * 1.15 + "px"; reel.use(`${BASE}d/${id}/${p.set}`, EXT);
  back(line);
  track(); glide && glide.measure();
}
layout(); let rz, lw = innerWidth, lh = innerHeight;
addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (innerWidth !== lw || Math.abs(innerHeight - lh) > 140) { lw = innerWidth; lh = innerHeight; layout(); } else reel.fit(); }, 150); });
addEventListener("scroll", track, { passive: true });
let last = performance.now();
(function loop(t) { requestAnimationFrame(loop); const dt = Math.min(0.1, (t - last) / 1000 || 0); last = t; glide && glide.tick(dt); reel.tick(dt); })(last);
const placeOf = (s) => () => Math.min($(s).getBoundingClientRect().top + scrollY, root.scrollHeight - innerHeight);
if (glide) leaps({ "#top": { y: () => 0, ready: () => reel.prepare(0) }, "#order": { y: placeOf("#order") } }, (y) => { glide.jump(y); track(); reel.at = reel.goal; reel.tick(0); });
drawAhead([...beats.slice(1).map((b) => b.n), steps], () => reel.drawn !== null && !glide?.busy);
window.__film = { reel, glide, marks: () => line.marks, frameAt: (y) => line.frameAt(y) };
