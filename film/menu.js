/* The full menu: the list scrolls, the cup behind it changes with the section, or with the drink under the pointer. */
import { root, $, $$, T, PAGE, BASE, EXT, pick, swapper, ready, leaps, branches } from "./shared.js";
import { listHTML } from "./words.js";
root.classList.add("js");
const { ids, names, show } = PAGE;
$("#list").innerHTML = listHTML(FULL_MENU, root.lang, Object.fromEntries(T.menu.map((m, i) => [m.img, `drinks/${ids[i]}.html`]))); // from ../content.js
branches();

const shots = $("#shots"), shown = $("#shown"), tabs = $$("#groups a"), parts = $$("#list section");
let at = -1, over = -1, group = -1;
const pics = names.map((_, i) => (i ? Object.assign(new Image(), { alt: "", decoding: "async" }) : shots.firstElementChild));
shots.append(...pics.slice(1)); const swap = swapper(pics);
const load = (i) => { if (i && !pics[i].src) pics[i].src = `${BASE}s/L/menu${i + 1}.${EXT}`; return pics[i]; };

function put(i) { // cross-fade once the picture is really there
  if (i === at) return;
  at = i;
  const im = load(i), go = () => {
    if (at !== i) return;
    swap(im);
    const name = document.createElement(ids[i] ? "a" : "b");
    if (ids[i]) name.href = `drinks/${ids[i]}.html`;
    name.textContent = names[i];
    shown.replaceChildren(PAGE.shown + " ", name);
  };
  ready(im, go);
}
function track() {
  const line = root.classList.contains("tall") ? $(".plate").offsetHeight + 130 : innerHeight * 0.3;
  const k = Math.max(0, parts.findLastIndex((p) => p.getBoundingClientRect().top < line));
  if (k !== group) {
    group = k; const t = tabs[k], strip = t.parentElement;
    tabs.forEach((a, i) => a.setAttribute("aria-current", String(i === k)));
    strip.scrollTo({ left: t.offsetLeft - (strip.clientWidth - t.offsetWidth) / 2, behavior: "smooth" });
  }
  put(over >= 0 ? over : show[k] ?? 0);
}
const enter = (e) => { const a = e.target.closest("[data-shot]"); if (a && e.pointerType !== "touch") { over = +a.dataset.shot; track(); } };
const leave = () => { over = -1; track(); };
$("#list").addEventListener("pointerover", enter); $("#list").addEventListener("pointerout", leave);
$("#list").addEventListener("focusin", enter); $("#list").addEventListener("focusout", leave);
addEventListener("resize", () => { pick(); track(); });
addEventListener("scroll", track, { passive: true });
pick(); track();
if (!matchMedia("(prefers-reduced-motion:reduce)").matches) leaps({ "#top": { y: () => 0 }, "#order": { y: () => Math.min($("#order").getBoundingClientRect().top + scrollY, root.scrollHeight - innerHeight) } }, (y) => { scrollTo({ top: y, behavior: "instant" }); track(); });
addEventListener("load", () => pics.forEach((_, i) => load(i)));
