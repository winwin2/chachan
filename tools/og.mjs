// node tools/og.mjs <folder of the 2560x1440 stills> <first frame of the film> — pictures shown when a link is shared (1200x630)
import { createRequire } from "node:module"; import path from "node:path";
const require = createRequire(import.meta.url), WEB = path.resolve(import.meta.dirname, ".."), sharp = require(path.join(WEB, "../chachan-app/node_modules/sharp"));
const [stills, hero] = process.argv.slice(2);
const make = async (from, to) => { const { width: w, height: h } = await sharp(from).metadata(), H = Math.round(w * 630 / 1200); await sharp(from).extract({ left: 0, top: Math.round((h - H) * 0.5), width: w, height: Math.min(H, h) }).resize(1200, 630, { fit: "cover" }).jpeg({ quality: 88, mozjpeg: true, chromaSubsampling: "4:4:4" }).toFile(`${WEB}/img/${to}`); };
await Promise.all([make(hero, "og-chachan.jpg"), ...["thai-tea", "cocoa", "oat-milk", "jasmine", "matcha", "oreo"].map((id, i) => make(`${stills}/menu${i + 1}.png`, `og-${id}.jpg`))]);
