// Sending a recipe to the shop. Nothing is kept in the page except what the player has discovered.
const API = "/api/diy/";
export async function send(entry) {
  let r; try { r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(entry) }); } catch { return { ok: false, why: "ส่งไม่ออก ลองเช็กอินเทอร์เน็ตแล้วกดส่งอีกครั้ง" }; }
  let d = null; try { d = await r.json(); } catch {} if (r.ok && d?.ok) return d;
  return { ok: false, why: d?.why || (r.status === 429 ? "ส่งบ่อยเกินไป รอสักครู่แล้วลองใหม่" : "ตอนนี้ร้านยังรับสูตรไม่ได้ ลองใหม่อีกครั้งภายหลัง") };
}
// the book, kept on this device: which reactions have been seen, and the points of every different cup made here
const KEY = "chachan-diy-book", MAX = 600;
export const book = {
  get() { let b = {}; try { b = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch {} const cups = b.cups && typeof b.cups === "object" ? b.cups : {}; return { fx: Array.isArray(b.fx) ? b.fx : [], n: b.n || 0, cups, old: b.old || 0, total: Object.values(cups).reduce((a, x) => a + (+x || 0), b.old || 0) }; },
  // the same recipe counts once. past MAX cups the smallest ones are folded into one number, so the book never outgrows the browser's storage
  add(d) { const b = this.get(), fresh = !b.fx.includes(d.fx), again = d.key in b.cups; if (fresh) b.fx.push(d.fx); b.n++; if (!again) { b.cups[d.key] = d.points; b.total += d.points; } const all = Object.entries(b.cups); if (all.length > MAX) for (const [k, p] of all.sort((x, y) => x[1] - y[1]).slice(0, 100)) if (k !== d.key) { b.old += p; delete b.cups[k]; } try { localStorage.setItem(KEY, JSON.stringify({ fx: b.fx, n: b.n, cups: b.cups, old: b.old })); } catch {} return { ...b, fresh, again }; },
};
