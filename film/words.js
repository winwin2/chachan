/* Text → HTML. Used by the pages in the browser and by tools/pages.mjs when it writes them, so both always say the same thing. */
export const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
// Thai has no spaces between words: keep these together when a line breaks
const KEEP = /อีกครั้ง|ห้องคอนโด|คอนโด|รัชดา 6|ปี 2023|วันนี้มี|ตอนนั้น|นมโอ๊ต|นมอัลมอนด์|อัลมอนด์|โอรีโอ้|มัทฉะ|อูมามิ|น้ำตาล 0%|ครีมเทียม|นมข้น|เล็ก ๆ|แรก ๆ|สุด ๆ|เข้ม ๆ|เต็ม ๆ|กรุบ ๆ|อ่อน ๆ|หอม ๆ|ค่อย ๆ|เต็มคำ|แฟนคลับ|สมดุล|หวาน-มัน|กลับมา|กำลังดี|ละมุน|ชาไทย|ใบชา|ดอกมะลิ|น้ำแข็ง|ข้าวโอ๊ต|โกโก้|ความหวาน|ธัญพืช|ลงตัว|พอดี|เข้ากัน|บอกต่อ|คุกกี้|สายซอฟต์|เนียนนุ่ม|ชัดเจน|เนื้อแน่น|หวานแหลม|จนใช่|ทุกแก้ว|รสนิ่ง|แฟรนไชส์|เซ็ต 4 แก้ว|ชาฉัน|Ratchada 6|Phetchaburi 5|3 branches|0% sugar|0% Sugar|UTCC|LINE MAN|0% 糖|燕麦奶|杏仁奶|植脂末|泰茶|奶茶|配方|口口相传/g;
export const whole = (t) => esc(t).replace(KEEP, (w) => `<span class="nb">${w}</span>`).replaceAll("</span><span", "</span><wbr><span");

const short = (name) => name.replace(/^สาขา/, "").split("—")[0].trim();
export const branchesHTML = (branches, order) => branches.map((b) => `<article><h2>${esc(short(b.name))}</h2><p>${whole(b.place)}</p><p>${esc(b.hours)}</p><div>${b.links.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(order.replace("{}", l.label))}</a>`).join("")}</div></article>`).join("");

// pages: { photo name in content.js: address of that drink's own page }
export const listHTML = (full, lang, pages) => full.map((g, i) => `<section id="g${i + 1}"><h2>${whole(g.cat[lang])}</h2><ul>${g.items.map((m) => { const k = Object.keys(pages).indexOf(m.img), n = whole(m[lang]); return `<li>${k < 0 || !m.img ? `<span>${n}</span>` : `<a href="${pages[m.img]}" data-shot="${k}">${n}</a>`}<b>${esc(m.price)}</b></li>`; }).join("")}</ul></section>`).join("");
