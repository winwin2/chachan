// Writes every page of the site in Thai, English and Chinese.
//   node tools/pages.mjs preview   → film/…          (for looking at it first; hidden from search engines)
//   node tools/pages.mjs live      → the real pages  (index.html, menu.html, drinks/, en/, zh/, sitemap.xml)
// Words: tools/copy.mjs. Prices, drink descriptions, full menu, branches: content.js (the browser reads that file again, so a price change there needs no rebuild).
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm";
import { LANGS, IDS, UI, NAMES, HOME, DRINKS, STEP_HIGH, MENU, SHOP } from "./copy.mjs"; import { esc, whole, branchesHTML, listHTML } from "../film/words.js";
const mode = process.argv[2]; if (!["preview", "live"].includes(mode)) { console.error("usage: node tools/pages.mjs preview | live"); process.exit(1); }
const LIVE = mode === "live", WEB = path.resolve(import.meta.dirname, ".."), OUT = LIVE ? WEB : `${WEB}/film`, SITE = "https://chachan.in.th/", box = {};
vm.runInNewContext(fs.readFileSync(`${WEB}/content.js`, "utf8") + ";this.C=CONTENT_ALL;this.F=FULL_MENU", box); const { C, F } = box, LINE = "https://lin.ee/U5sircB6";
const text = (t, l) => t.split("|").map(whole).join("<br>").replace("{n}", `<span data-stat="3">${C[l].stats[3].value}</span>`).replace("{score}", `<span data-stat="2">${C[l].stats[2].value}</span>`);
const html = (page) => page.replace(/(^|\/)$/, "$1index.html");      // "" → index.html, "en/" → en/index.html

function shell(l, page, { title, desc, cls = "", data = {}, script, head = "", nav, main, foot, image }) {
  const { dir } = LANGS[l], u = UI[l], file = dir + page, up = "../".repeat(file.split("/").length - 1), film = LIVE ? `${up}film/` : up || "./", site = LIVE ? up : `../${up}`, abs = (k) => SITE + LANGS[k].dir + page;
  const fonts = l === "zh" ? "family=Fahkwang:wght@600&family=Anuphan:wght@400;500;600&family=Noto+Serif+SC:wght@600&family=Noto+Sans+SC:wght@400;500;600" : "family=Fahkwang:wght@600&family=Anuphan:wght@400;500;600";
  const seo = !LIVE ? `<meta name="robots" content="noindex">` : [`<link rel="canonical" href="${abs(l)}">`, ...Object.keys(LANGS).map((k) => `<link rel="alternate" hreflang="${k}" href="${abs(k)}">`), `<link rel="alternate" hreflang="x-default" href="${abs("th")}">`,
    ...Object.entries({ "og:type": "website", "og:site_name": "ChaChan ชาฉัน", "og:locale": LANGS[l].locale, "og:title": title, "og:description": desc, "og:url": abs(l), "og:image": SITE + image, "og:image:type": "image/jpeg", "og:image:width": 1200, "og:image:height": 630, "og:image:alt": title }).map(([p, c]) => `<meta property="${p}" content="${esc(c)}">`), `<meta name="twitter:card" content="summary_large_image">`].join("\n");
  const other = Object.keys(LANGS).filter((k) => k !== l).map((k) => `<a href="${up}${LANGS[k].dir}${page}${page ? "" : k === "th" && !up ? "./" : ""}" lang="${k}" hreflang="${k}">${{ th: "ไทย", en: "EN", zh: "中文" }[k]}</a>`).join("");
  const doc = `<!doctype html>
<html lang="${l}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${seo}
<meta name="theme-color" content="#4A443C">
<link rel="icon" type="image/png" sizes="32x32" href="${site}img/favicon-32.png">
<link rel="apple-touch-icon" href="${site}img/favicon-180.png">
<style>@view-transition{navigation:auto}</style>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?${fonts}&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${film}style.css">${script === "menu.js" ? "" : ["reel", "paint", "glide", "shared"].map((m) => `
<link rel="modulepreload" href="${film}${m}.js">`).join("")}
${head}</head>
<body${cls ? ` class="${cls}"` : ""}>
<header>
  <a class="logo" href="${nav.logo}" aria-label="${u.home}"></a>
  <nav aria-label="${u.nav}">${nav.menu}<a href="#order">${u.branches}</a><a href="${LINE}" target="_blank" rel="noopener">LINE</a><span class="langs" role="group" aria-label="${u.lang}">${other}</span></nav>
</header>

${main(film)}

<footer>
${foot}
</footer>
<script type="application/json" id="page">${JSON.stringify({ order: u.order("{}"), ids: IDS, names: NAMES[l], ...data }).replaceAll("<", "\\u003c")}</script>
<script src="${site}content.js"></script>
<script type="module" src="${film}${script}"></script>
</body>
</html>
`;
  const to = `${OUT}/${html(file)}`; fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, doc); written.push(file);
}
const written = [], links = (rows) => `  <div class="links">\n${rows.map((r) => `    ${r}`).join("\n")}\n  </div>`, out = (href, t) => `<a href="${href}" target="_blank" rel="noopener">${t}</a>`;
const contact = [out(LINE, "LINE @chachan.tea"), ...SHOP.sameAs.map((h) => out(h, h.includes("instagram") ? "Instagram" : "Facebook")), `<a href="tel:${SHOP.telephone}">095-957-6293</a>`, `<a href="mailto:${SHOP.email}">${SHOP.email}</a>`];
// the mixing game is in Thai, so only the Thai home page invites people to it
const PLAY = `
  <section class="play" aria-labelledby="play">
    <a href="diy/" tabindex="-1" aria-hidden="true"><img src="img/diy-1500.webp" srcset="img/diy-800.webp 800w, img/diy-1500.webp 1500w" sizes="(min-aspect-ratio:118/100) 52vw, 92vw" width="1500" height="1000" loading="lazy" decoding="async" alt=""></a>
    <div><h2 id="play">ผสมชาเองได้<wbr>ในเกม</h2><p>เลือกชา นม และท็อปปิ้งเอง แล้วดูว่าแก้วของคุณจะกลายเป็นอะไร ชงแล้วส่งสูตรเข้าประกวดได้ด้วย</p><a class="more" href="diy/">เล่นเกม ชาฉัน DIY</a></div>
  </section>
`;
const branches = (l) => `<div class="branches" id="branches">${branchesHTML(C[l].branches, UI[l].order("{}"))}</div>`;
const beat = (f, h, p, { step = "", cls = "" } = {}) => `      <div class="beat${cls && ` ${cls}`}" data-f="${f}"${step && ` data-step="${esc(step)}"`}><h2>${h}</h2>${p}</div>`;
const pic = (d, alt, lazy) => `<picture class="poster"><source media="(min-aspect-ratio:118/100)" type="image/avif" srcset="${d}/L-2560/0000.avif"><source media="(min-aspect-ratio:68/100)" type="image/avif" srcset="${d}/S-1200/0000.avif"><source type="image/avif" srcset="${d}/P-1080/0000.avif"><source media="(min-aspect-ratio:118/100)" srcset="${d}/L-old/0000.webp"><source media="(min-aspect-ratio:68/100)" srcset="${d}/S-old/0000.webp"><img src="${d}/P-old/0000.webp" alt="${esc(alt)}"${lazy ? ' loading="lazy"' : ' fetchpriority="high"'}></picture>`;

for (const l of Object.keys(LANGS)) {
  const u = UI[l], T = C[l], H = HOME[l], M = MENU[l], name = NAMES[l];
  /* ── the film ── */
  shell(l, "", { title: H.title, desc: H.desc, image: "img/og-chachan.jpg", script: "page.js", data: { three: u.reel, price: u.price }, nav: { logo: "#top", menu: `<a href="#menu">${u.menu}</a>${l === "th" ? `<a href="diy/">เกม</a>` : ""}` },
    head: LIVE ? `<script type="application/ld+json">\n${JSON.stringify({ "@context": "https://schema.org", "@type": "CafeOrCoffeeShop", name: "ChaChan ชาฉัน", alternateName: "ChaChan Thai Tea", url: SITE + LANGS[l].dir, description: H.desc, image: SITE + "img/og-chachan.jpg", ...SHOP, aggregateRating: { "@type": "AggregateRating", ratingValue: String(T.stats[2].value), reviewCount: String(T.stats[3].value) } }, null, 1).replaceAll("<", "\\u003c")}\n</script>\n` : "",
    main: () => `<main>
  <!-- the film: one sticky picture, driven by scroll. data-f is the frame where each line of copy rests -->
  <section id="top" class="film">
    <div class="stage">
      <canvas id="reel" role="img" aria-label="${u.reel}"></canvas>
${H.beats.map(([f, h, p, cls]) => cls === "hero" ? `      <div class="beat hero" data-f="${f}"><h1>${text(h, l)}</h1><p>${text(p, l)}</p></div>` : beat(f, text(h, l), `<p>${text(p, l)}</p>`, { cls })).join("\n")}
      <div class="menu" id="shelf">
        <div class="shots" id="shots"></div>
        <a class="cup" id="dCup" href="drinks/thai-tea.html" tabindex="-1" aria-hidden="true"></a>
        <div class="card"><div aria-live="polite"><h2 id="dName"></h2><p id="dDesc"></p><p class="price"><b id="dPrice"></b> ${u.price}</p></div><p class="go"><a class="more" id="dMore" href="drinks/thai-tea.html">${u.more}</a><a class="whole" href="menu.html">${u.all}</a></p></div>
        <div class="picker" id="picker" role="group" aria-label="${u.pick}"></div>
      </div>
      <div class="three" id="three"></div>
    </div>
    <div id="menu" class="mark"></div>
  </section>

  <section id="order" class="order" aria-label="${u.where}">
    ${branches(l)}
  </section>
${l === "th" ? PLAY : ""}</main>`,
    foot: `  <p class="next">${text(H.next, l)}</p>\n${links([...contact, `<a href="menu.html">${u.all}</a>`])}` });

  /* ── six drinks ── */
  IDS.forEach((id, i) => { const d = DRINKS[l][i], m = T.menu[i], k = (i + 1) % IDS.length, two = ([h, p], f, o) => beat(f, whole(h), `<p>${whole(p)}</p>`, o);
    shell(l, `drinks/${id}.html`, { title: `${name[i]} | ${l === "th" ? "ชาฉัน ChaChan" : "ChaChan"}`, desc: m.desc, image: `img/og-${id}.jpg`, cls: "drink", script: "drink.js", data: { drink: i }, nav: { logo: "../", menu: `<a href="../#menu">${u.menu}</a>` },
      main: (film) => `<main>
  <!-- one sticky picture, driven by scroll. data-f is the frame where each line of copy rests -->
  <section id="top" class="film">
    <div class="stage">
      ${pic(`${film}d/${id}`, u.cup(name[i]))}
      <canvas id="reel" aria-hidden="true"></canvas>
      <div class="beat hero" data-f="0"><h1>${whole(name[i])}</h1><p>${whole(m.desc)}</p></div>
${two(d.all, 20, { cls: "all" })}
${two(d.a, 40, { step: d.a[0] })}
${two(d.b, 52, { step: d.b[0] })}
${two(d.c, 65, { step: d.step || d.c[0], cls: STEP_HIGH.includes(id) ? "high" : "" })}
      <div class="beat" data-f="79"><h2 data-price>${m.price}</h2><p>${u.price}</p><p>${whole(d.end)}</p></div>
      <div class="steps" id="steps" role="group" aria-label="${u.inside}"></div>
    </div>
  </section>

  <section id="order" class="buy" aria-label="${u.where}">
    ${branches(l)}
  </section>

  <a class="nextcup" href="${IDS[k]}.html">
    ${pic(`${film}d/${IDS[k]}`, "", true)}
    <div><p>${u.next}</p><h2>${whole(name[k])}</h2></div>
  </a>
</main>`,
      foot: links([...IDS.map((x, n) => `<a href="${x}.html"${n === i ? ' aria-current="page"' : ""}>${name[n]}</a>`), `<a href="../menu.html">${u.all}</a>`]) }); });

  /* ── the full menu ── */
  const pages = Object.fromEntries(C.th.menu.map((m, i) => [m.img, `drinks/${IDS[i]}.html`])), coffee = F.flatMap((g) => g.items).find((x) => x.img === "coffee-thaitea");
  shell(l, "menu.html", { title: M.title, desc: M.desc, image: "img/og-chachan.jpg", cls: "full", script: "menu.js", data: { show: MENU.show, names: [...name, coffee[l]], shown: u.shown }, nav: { logo: "./", menu: `<a href="#top" aria-current="page">${u.menu}</a>` },
    main: (film) => `<main id="top">
  <div class="board">
    <div class="plate">
      <div class="shots" id="shots"><img class="on" src="${film}s/L/menu1.avif" alt="" onerror="this.onerror=null;this.src='${film}s/L/menu1.webp'"></div>
      <p class="shown" id="shown">${u.shown} <a href="drinks/${IDS[0]}.html">${name[0]}</a></p>
      <nav class="groups" id="groups" aria-label="${u.groups}">${F.map((g, i) => `<a href="#g${i + 1}">${esc(g.cat[l])}</a>`).join("")}</nav>
    </div>
    <div class="list">
      <div class="intro"><h1>${text(M.h, l)}</h1><p>${whole(M.p)}</p></div>
      <div id="list">${listHTML(F, l, pages)}</div>
      <p class="note">${whole(M.note)}</p>
    </div>
  </div>

  <section id="order" class="buy" aria-label="${u.where}">
    ${branches(l)}
  </section>
</main>`,
    foot: links(contact) });
}
if (LIVE) { fs.writeFileSync(`${WEB}/404.html`, `<!doctype html>
<html lang="th">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>ไม่พบหน้านี้ | ชาฉัน ChaChan</title>
<meta name="robots" content="noindex">
<meta name="theme-color" content="#4A443C">
<link rel="icon" type="image/png" sizes="32x32" href="/img/favicon-32.png">
<link href="https://fonts.googleapis.com/css2?family=Fahkwang:wght@600&family=Anuphan:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/film/style.css">
<script>document.documentElement.className = innerWidth / innerHeight > 1.18 ? "js" : "js tall";</script>
</head>
<body>
<header><a class="logo" href="/" aria-label="ชาฉัน หน้าแรก"></a></header>
<main class="stage">
  <picture class="poster"><source media="(min-aspect-ratio:118/100)" srcset="/film/s/L/menu1.webp"><source media="(min-aspect-ratio:68/100)" srcset="/film/s/S/menu1.webp"><img src="/film/s/P/menu1.webp" alt=""></picture>
  <div class="card" style="--t:1;pointer-events:auto"><h1>ไม่พบหน้านี้</h1><p>ลิงก์อาจเก่าแล้ว หรือพิมพ์ผิดไปนิดเดียว</p><p lang="en">This page doesn’t exist.</p><p lang="zh">找不到这个页面。</p><p class="go"><a class="more" href="/">หน้าแรก</a><a class="whole" href="/menu.html">เมนูทั้งหมด</a></p></div>
</main>
</body>
</html>
`);
  const page = [...new Set(written.map((f) => f.replace(/^(en|zh)\//, "")))], alt = (p) => [...Object.keys(LANGS).map((k) => [k, k]), ["x-default", "th"]].map(([h, k]) => `    <xhtml:link rel="alternate" hreflang="${h}" href="${SITE}${LANGS[k].dir}${p}"/>`).join("\n");
  fs.writeFileSync(`${WEB}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n        xmlns:xhtml="http://www.w3.org/1999/xhtml">\n  <url>\n    <loc>${SITE}diy/</loc>\n  </url>\n${page.flatMap((p) => Object.values(LANGS).map((x) => `  <url>\n    <loc>${SITE}${x.dir}${p}</loc>\n${alt(p)}\n  </url>`)).join("\n")}\n</urlset>\n`); }
console.log(mode, "wrote", written.length, "pages to", OUT);
