/* Small things every film page uses: helpers, which camera fits this window, and the scroll timeline. */
import { branchesHTML } from "./words.js";
export { whole } from "./words.js";
export const root = document.documentElement, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const clamp = (x) => Math.min(1, Math.max(0, x)), smooth = (t) => t * t * (3 - 2 * t);
export const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
// this page: its language in ../content.js, and what tools/pages.mjs left in the page for the scripts
export const T = CONTENT_ALL[root.lang], PAGE = JSON.parse($("#page").textContent), BASE = new URL(".", import.meta.url).href;

// browsers without AVIF get a smaller WebP set
export const EXT = await new Promise((r) => { const i = new Image(); i.onload = () => r(i.width ? "avif" : "webp"); i.onerror = () => r("webp"); i.src = "data:image/avif;base64,AAAAHGZ0eXBhdmlmAAAAAG1pZjFhdmlmbWlhZgAAANZtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAAA5waXRtAAAAAAABAAAAImlsb2MAAAAAREAAAQABAAAAAAD6AAEAAAAAAAAAGAAAACNpaW5mAAAAAAABAAAAFWluZmUCAAAAAAEAAGF2MDEAAAAAVmlwcnAAAAA4aXBjbwAAAAxhdjFDgSACAAAAABRpc3BlAAAAAAAAAAIAAAACAAAAEHBpeGkAAAAAAwgICAAAABZpcG1hAAAAAAAAAAEAAQOBAgMAAAAgbWRhdBIACgc4ADYQENBpMgscgAAAQACvkmE8gA=="; });

/* which camera: L wide, S square-ish, P tall. CSS follows the same decision through .tall */
const SHAPES = { L: { sizes: [1280, 2560] }, S: { sizes: [1200] }, P: { sizes: [720, 1080] } };
export function pick() {
  const w = innerWidth, h = innerHeight, a = w / h, s = a > 1.18 ? "L" : a > 0.68 ? "S" : "P";
  root.classList.toggle("tall", s !== "L");
  const need = Math.min(devicePixelRatio || 1, 3) * Math.max(w, h * { L: 16 / 9, S: 6 / 7, P: 9 / 16 }[s]), sizes = SHAPES[s].sizes, size = sizes.find((x) => x >= need * 0.8) || sizes.at(-1);
  return { s, set: `${s}-${EXT === "avif" ? size : "old"}` };
}

/* scroll ⇄ frame. px = screens of scroll per frame, hold = screens of rest at each stop */
export function timeline(stops, count, { px, hold, first = 0.35 }) {
  const H = innerHeight, marks = []; let y = 0, prev = 0;
  stops.forEach((f, i) => { y += (f - prev) * px * H; marks.push([y, f]); y += hold * H * (i ? 1 : first); marks.push([y, f]); prev = f; });
  if (prev < count - 1) { y += (count - 1 - prev) * px * H; marks.push([y, count - 1]); }
  return { marks, end: y, H,
    frameAt(y) { for (let i = 1; i < marks.length; i++) if (y <= marks[i][0]) { const [y0, f0] = marks[i - 1], [y1, f1] = marks[i]; return f1 === f0 ? f0 : f0 + (f1 - f0) * clamp((y - y0) / (y1 - y0)); } return count - 1; },
    yAt(f) { const m = marks.findIndex((q) => q[1] >= f); if (m <= 0) return 0; const [y0, f0] = marks[m - 1], [y1, f1] = marks[m]; return f1 === f0 ? y0 : y0 + ((f - f0) / (f1 - f0)) * (y1 - y0); } };
}

/* the window changed shape: note where the reader is, and once everything is measured again go back to the same picture */
export function bookmark(film, line) {
  if (!line) return () => {};
  const y = scrollY - film.offsetTop, f = line.frameAt(y), over = y - line.end, tall = film.offsetHeight, H = line.H; // past the last frame everything is counted in screens
  return (line) => scrollTo({ top: film.offsetTop + (over <= 0 ? line.yAt(f) : y <= tall ? line.end + (over / H) * innerHeight : film.offsetHeight + y - tall), behavior: "instant" });
}

/* words fade in as the film nears their frame and out as it leaves */
export const fader = (beats) => (x) => beats.forEach((b, i) => {
  const gapL = i ? b.f - beats[i - 1].f : 99, gapR = beats[i + 1] ? beats[i + 1].f - b.f : 40, d = x < b.f ? (b.f - x) / Math.min(9, gapL * 0.42) : (x - b.f) / Math.min(8, gapR * 0.36), o = clamp(1.25 - d * 1.25);
  if (o !== b.o) { b.o = o; b.n.style.opacity = o; b.n.style.visibility = o ? "visible" : "hidden"; }
});

/* Links to another part of this page, and the Home and End keys: the picture dissolves straight into the place asked for,
   without playing everything in between.
   places: hash → { y: () => page position, ready: () => promise that what is shown there can be drawn }, arrive: puts the page there */
export function leaps(places, arrive) {
  let turn = 0, fade = null; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function to({ y, ready = () => {} }) {
    if (Math.abs(y() - scrollY) < 2) return; const mine = ++turn, go = () => { arrive(y()); root.classList.remove("hush"); };
    root.classList.add("leap", "hush"); // the old words go first, so they never lie across the new ones
    await Promise.all([wait(130), Promise.race([ready(), wait(900)])]); if (mine !== turn) return;
    if (document.startViewTransition) { const v = (fade = document.startViewTransition(go)); v.ready.catch(() => {}); return v.finished.finally(() => { if (mine === turn) { fade = null; root.classList.remove("leap"); } }); }
    const m = $("main"), out = m.animate({ opacity: [1, 0] }, { duration: 180, fill: "forwards" }); await out.finished; go(); out.cancel(); m.animate({ opacity: [0, 1] }, 320); root.classList.remove("leap"); // older browsers dip through the dark
  }
  document.addEventListener("click", (e) => { // while a fade runs the browser hands clicks to the page as a whole: end the fade and pass the click on to what lies there
    const v = e.target === root && (fade || document.activeViewTransition); if (!v) return; v.skipTransition(); const { clientX: x, clientY: y } = e;
    requestAnimationFrame(() => requestAnimationFrame(() => document.elementFromPoint(x, y)?.closest("a,button")?.click()));
  });
  document.addEventListener("click", (e) => { const a = e.target.closest('a[href^="#"]'), p = a && places[a.hash]; if (!p || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); history.replaceState(null, "", a.hash === "#top" ? location.pathname : a.hash); to(p); });
  addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.target.closest?.("input,textarea,select,[contenteditable]")) return;
    const p = { Home: places["#top"], End: { ...places["#order"], y: () => root.scrollHeight - innerHeight } }[e.key]; if (p) { e.preventDefault(); to(p); }
  });
}

/* The first time a browser draws words over a soft shadow it stops to prepare, up to a third of a second.
   So each caption is drawn once, too faint to see, while the reader is still looking at the first picture. */
export async function drawAhead(nodes, resting) {
  const frame = () => new Promise(requestAnimationFrame); await document.fonts?.ready;
  for (const n of nodes) { while (!resting()) await new Promise((r) => setTimeout(r, 150)); n.classList.add("ahead"); for (let i = 0; i < 3; i++) await frame(); n.classList.remove("ahead"); }
}

/* Swapping one cup picture for another. The new one comes in on top of the old one, which stays solid until it is
   covered; fading both at once would let whatever lies behind them show through halfway. */
export function swapper(pics) {
  let pile = pics.filter((p) => p.classList.contains("on")); // bottom first, and the bottom one is always solid
  const drop = (gone) => { pile = pile.filter((p) => !gone.includes(p)); gone.forEach((p) => { p.classList.remove("on", "up"); p.style.zIndex = ""; }); pile.forEach((p, k) => (p.style.zIndex = k)); };
  pics.forEach((p) => p.addEventListener("transitionend", () => { const k = pile.indexOf(p), o = getComputedStyle(p).opacity, on = p.classList.contains("on"); if (k < 0) return; if (on && o === "1") drop(pile.slice(0, k)); else if (!on && o === "0") drop([p]); }));
  return (p) => {
    if (!pile.includes(p)) { if (pile.length) { p.style.zIndex = pile.length; p.classList.add("up"); p.offsetWidth; } pile.push(p); }
    const k = pile.indexOf(p); p.classList.add("on"); pile.slice(k + 1).forEach((q) => q.classList.remove("on")); // already underneath: lift off what covers it
  };
}

// runs once a picture can really be drawn, also when its first address failed and another took its place
export const ready = (img, go) => img.decode().then(go, () => (img.naturalWidth ? go() : img.addEventListener("load", go, { once: true })));

/* prices and branches again from ../content.js, so an edit there shows without rebuilding the pages */
export const branches = () => ($("#branches").innerHTML = branchesHTML(T.branches, PAGE.order));
