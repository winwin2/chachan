// POST: a player sends a recipe. GET and DELETE: the shop reads the list, with its passcode.
import { createHash, timingSafeEqual } from "node:crypto";
import { describe, fromKey, keyOf, numberOf, valid } from "../diy/recipe.js";
import { store } from "./_store.js";

const say = (status, body) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } }), no = (status, why) => say(status, { ok: false, why });
const sha = (s) => createHash("sha256").update(s).digest(), text = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const seen = new Map();   // slows one address down; each running copy of this function counts on its own
function tooMany(ip, max) { const t = Date.now(), a = (seen.get(ip) || []).filter((x) => t - x < 60e3); a.push(t); seen.set(ip, a); if (seen.size > 5000) seen.clear(); return a.length > max; }

async function add(req) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local"; if (tooMany(ip, 12)) return no(429, "ส่งบ่อยเกินไป รอสักครู่แล้วลองใหม่");
  const raw = await req.text(); if (raw.length > 4000) return no(413, "ข้อมูลยาวเกินไป"); let b; try { b = JSON.parse(raw); } catch { return no(400, "ข้อมูลไม่ครบ ลองส่งใหม่อีกครั้ง"); }
  if (b.site) return say(200, { ok: true, no: 0, same: 1 });                                  // a field people never see: only robots fill it
  const r = typeof b.key === "string" ? fromKey(b.key) : null; if (!r || !valid(r) || keyOf(r) !== b.key) return no(400, "ไม่พบสูตรนี้ในเมนู DIY");
  const nick = text(b.nick, 40), contact = text(b.contact, 60), own = text(b.own, 60), bare = contact.toLowerCase().replace(/[\s\-()@]/g, "").replace(/^\+?66(?=\d{9}$)/, "0"); if (!nick || bare.length < 4) return no(400, "ใส่ชื่อเล่นและช่องทางติดต่อให้ครบ"); if (b.ok !== true) return no(400, "ต้องกดยินยอมก่อนส่ง");
  const s = store(); if (!s) return no(503, "ร้านยังไม่เปิดรับสูตร ลองใหม่ภายหลัง");
  const id = sha(bare).toString("hex").slice(0, 20), at = `diy/${b.key}/${id}.json`, before = await s.list(`diy/${b.key}/`), again = before.includes(at);
  if (!again) await s.put(at, { key: b.key, nick, contact, own, at: new Date().toISOString() }); return say(200, { ok: true, no: numberOf(b.key), same: before.length + (again ? 0 : 1), again });
}

// the page sends the passcode percent-encoded, because a header cannot carry Thai letters. spaces around it, easy to paste by accident, do not count
const clean = (s) => String(s || "").normalize("NFC").trim(), wanted = () => clean(process.env.DIY_PASS);
function allowed(req) { let got = req.headers.get("x-pass") || ""; try { got = decodeURIComponent(got); } catch {} return !!wanted() && timingSafeEqual(sha(wanted()), sha(clean(got))); }
const about = (key) => { const d = describe(fromKey(key)); return { key, no: numberOf(key), title: d.title, part: `${d.part} ${d.how} ${d.taste}`, reaction: d.reaction, price: d.price, points: d.points, lines: d.lines.map((x) => x[0]) }; };
async function read(s, paths) { const out = []; for (let i = 0; i < paths.length; i += 40) out.push(...(await Promise.all(paths.slice(i, i + 40).map(async (p) => { const e = await s.get(p); return e && { ...e, id: p.split("/")[2].slice(0, -5) }; })))); return out.filter(Boolean).sort((a, b) => a.at.localeCompare(b.at)); }
async function list(req) {
  const s = store(); if (!s) return no(503, "ยังไม่ได้ต่อที่เก็บข้อมูล"); const q = new URL(req.url, "http://x").searchParams, key = q.get("key");
  if (key && key !== "all") { const r = fromKey(key); if (!r || !valid(r) || keyOf(r) !== key) return no(400, "ไม่พบสูตรนี้"); return say(200, { ok: true, ...about(key), people: await read(s, await s.list(`diy/${key}/`)) }); }
  const paths = await s.list("diy/"); if (key === "all") return say(200, { ok: true, people: (await read(s, paths)).map((e) => ({ ...about(e.key), ...e })) });
  const n = new Map(); for (const p of paths) { const k = p.split("/")[1]; n.set(k, (n.get(k) || 0) + 1); } return say(200, { ok: true, total: paths.length, recipes: [...n].map(([k, count]) => ({ ...about(k), count })).sort((a, b) => b.count - a.count || a.no - b.no) });
}
async function remove(req) { const s = store(), q = new URL(req.url, "http://x").searchParams, key = q.get("key") || "", id = q.get("id") || "", r = fromKey(key); if (!s || !r || !valid(r) || keyOf(r) !== key || !/^[0-9a-f]{20}$/.test(id)) return no(400, "ไม่พบรายการนี้"); await s.del(`diy/${key}/${id}.json`); return say(200, { ok: true }); }

export default {
  async fetch(req) {
    try {
      if (req.method === "POST") return await add(req); if (req.method !== "GET" && req.method !== "DELETE") return no(405, "ใช้วิธีนี้ไม่ได้");
      const ip = "shop " + (req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local"); if (!wanted()) return no(503, "ร้านยังไม่ได้ตั้งรหัส DIY_PASS ใน Vercel หรือยังไม่ได้ Redeploy"); if (!allowed(req)) { await new Promise((f) => setTimeout(f, 500)); return tooMany(ip, 8) ? no(429, "ลองรหัสหลายครั้งเกินไป รอหนึ่งนาที") : no(401, "รหัสไม่ถูกต้อง"); }
      return await (req.method === "GET" ? list(req) : remove(req));
    } catch (e) { console.error(e); return no(500, "ระบบขัดข้อง ลองใหม่อีกครั้ง"); }
  },
};
