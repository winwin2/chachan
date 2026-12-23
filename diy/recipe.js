// What can go in the cup, what it costs, what it is called, and what it does.
export const ITEMS = {
  base: [["red", "ชาแดง", 0], ["green", "ชาเขียว", 0], ["assam", "ชาอัสสัม", 0], ["cocoa", "โกโก้", 0], ["jasmine", "ชามะลิ", 0], ["camellia", "ชาคามิเลีย", 0], ["mum", "ชาเก๊กฮวย", 0]],
  milk: [["none", "ไม่ใส่นม", 0], ["fresh", "นมสด", 5], ["evap", "นมข้นจืด", 5], ["almond", "นมอัลมอนด์", 20], ["oat", "นมโอ๊ต", 10]],
  sweet: [["syrup", "น้ำเชื่อม", 5], ["condensed", "นมข้นหวาน", 5], ["honey", "น้ำผึ้ง", 10]],
  bottom: [["none", "ไม่ใส่", 0], ["pearl", "มุกบุก", 10], ["honeykonjac", "บุกน้ำผึ้ง", 10], ["basil", "แมงลัก", 5], ["grass", "เฉาก๊วย", 15], ["fishegg", "บุกไข่ปลา", 10]],
  top: [["none", "ไม่ใส่", 0], ["foam", "ฟองนม", 0], ["whip", "วิปครีม", 20], ["cheese", "ครีมชีส", 20]],          // the sign shows no price for foam
  method: [["stir", "คนผสม", 0], ["latte", "ลาเต้", 0], ["blend", "ปั่น", 10]],
};
export const START = 40, SECOND = 10, LEVELS = [0, 25, 50, 100, 120];
export const GRIND = [[25, "หยาบ"], [50, "กลาง"], [100, "ละเอียด"]];                          // how far the blender goes; the sign has one price for all three
const ids = (k) => ITEMS[k].map((x) => x[0]), B = ids("base");
// milk and the bottom of the cup take any number of things: "none", "oat", "fresh-oat"... always in the menu's order, so it does not matter which went in first
const sets = (k) => { const all = ids(k).filter((x) => x !== "none"), out = []; for (let m = 0; m < 1 << all.length; m++) out.push(all.filter((_, i) => m >> i & 1)); return out.sort((a, b) => a.length - b.length || all.indexOf(a[0]) - all.indexOf(b[0])).map((x) => x.join("-") || "none"); };
export const SETS = { milk: sets("milk"), bottom: sets("bottom") }, M = SETS.milk;
export const parts = (v) => (!v || v === "none" ? [] : v.split("-"));
export const join = (k, list) => ids(k).filter((x) => x !== "none" && list.includes(x)).join("-") || "none";
const costs = (k, v) => parts(v).reduce((a, id) => a + cost(k, id), 0);
export const label = (k, id) => ITEMS[k].find((x) => x[0] === id)?.[1] ?? "";
export const cost = (k, id) => ITEMS[k].find((x) => x[0] === id)?.[2] ?? 0;

// a recipe: {base, base2|null, milk, sweet|null, level, bottom, top, method, grind}. grind is 25, 50 or 100 when it is blended, 0 when it is not
const MIX = ["stir", "latte", "blend25", "blend50", "blend"], mixOf = (r) => (r.method === "blend" && r.grind && r.grind !== 100 ? "blend" + r.grind : r.method);
export const mixName = (r) => (r.method === "blend" && r.grind ? label("method", "blend") + GRIND.find((x) => x[0] === r.grind)[1] : label("method", r.method));
export function tidy(r) {
  const s = r.level > 0 ? r.sweet || "syrup" : null, two = r.base2 ? [r.base, r.base2].sort((a, b) => B.indexOf(a) - B.indexOf(b)) : [r.base, null];
  return { base: two[0], base2: two[1], milk: join("milk", parts(r.milk)), sweet: s, level: s ? r.level : 0, bottom: join("bottom", parts(r.bottom)), top: r.top || "none", method: r.method || "stir", grind: r.method === "blend" ? r.grind || 100 : 0 };
}
export const keyOf = (r) => { const t = tidy(r); return [t.base, t.base2 || "-", t.milk, t.sweet || "-", t.level, t.bottom, t.top, mixOf(t)].join("."); };
export function fromKey(k) { const [base, b2, milk, s, l, bottom, top, mix] = String(k).split("."), at = /^blend(25|50)?$/.exec(mix || ""); const r = { base, base2: b2 === "-" ? null : b2, milk, sweet: s === "-" ? null : s, level: +l, bottom, top, method: at ? "blend" : mix, grind: at ? +(at[1] || 100) : 0 }; return valid(r) ? r : null; }
// every recipe has a number of its own, 1 to 4,659,200
export const TOTAL = 35 * M.length * 13 * SETS.bottom.length * 4 * MIX.length;
export function numberOf(k) { const r = tidy(fromKey(k)), a = B.indexOf(r.base), b = r.base2 ? B.indexOf(r.base2) - a + 1 : 0; let pair = b; for (let i = 0; i < a; i++) pair += 8 - i; const sw = r.level ? 1 + ids("sweet").indexOf(r.sweet) * 4 + LEVELS.indexOf(r.level) - 1 : 0; return ((((pair * M.length + M.indexOf(r.milk)) * 13 + sw) * SETS.bottom.length + SETS.bottom.indexOf(r.bottom)) * 4 + ids("top").indexOf(r.top)) * MIX.length + MIX.indexOf(mixOf(r)) + 1; }
export const valid = (r) => B.includes(r.base) && (!r.base2 || B.includes(r.base2)) && M.includes(r.milk) && LEVELS.includes(r.level) && (r.level ? ids("sweet").includes(r.sweet) : !r.sweet) && SETS.bottom.includes(r.bottom) && ids("top").includes(r.top) && ids("method").includes(r.method) && (r.method === "blend" ? GRIND.some((x) => x[0] === r.grind) : !r.grind);
export const price = (r) => START + (r.base2 ? SECOND : 0) + costs("milk", r.milk) + (r.level ? cost("sweet", r.sweet) : 0) + costs("bottom", r.bottom) + cost("top", r.top) + cost("method", r.method);
export function lines(r) {
  const each = (k, v) => parts(v).map((id) => [label(k, id), cost(k, id)]);
  return [[label("base", r.base), START], r.base2 && [r.base2 === r.base ? `${label("base", r.base2)} (เบิ้ล)` : label("base", r.base2), SECOND], ...(r.milk === "none" ? [[label("milk", "none"), 0]] : each("milk", r.milk)), r.level ? [`${label("sweet", r.sweet)} ${r.level}%`, cost("sweet", r.sweet)] : ["หวาน 0%", 0], ...each("bottom", r.bottom), r.top !== "none" && [label("top", r.top), cost("top", r.top)], [mixName(r), cost("method", r.method)]].filter(Boolean);
}

/* ---------- names: teas × milk give the title, in the order none · fresh · evap · almond · oat ---------- */
const TITLE = {
  red: ["แดงแก้ผ้า", "แดงนมสดไม่ผ่านหมอ", "แดงนมข้น คนมองค้าง", "แดงนมแพง จับเบา ๆ", "แดงแอบดูดนมพี่โอ๊ต"],
  green: ["เขียวล่อนจ้อนกลางไร่", "เขียวเสียวนม", "เขียวนมข้น คนแก่ใจสั่น", "เขียวนมผู้ดี มีเสียว", "ใครบีบนมพี่โอ๊ตจนเขียว"],
  assam: ["อัสสัมผัสเนื้อแท้", "อัสสัมผัสนมสด", "อัสสัมลักนมข้น", "อัสสัมผัสนมแพง", "อัสสัมพันธ์ลับกับพี่โอ๊ต"],
  cocoa: ["อะโกโก้ไม่นุ่งผ้า", "อะโกโก้นมเด้ง", "อะโกโก้รุ่นใหญ่ นมยังข้น", "อะโกโก้นมไฮโซ", "พี่โอ๊ตขึ้นเวทีอะโกโก้"],
  jasmine: ["มะลิลาไม่ใส่บรา", "มะลิอาบนมสด", "มะลิเลื้อยเปื้อนนมข้น", "มะลินมคุณนาย", "มะลิซ้อนท้ายพี่โอ๊ต"],
  camellia: ["คามิเลียเนื้อล้วน ๆ", "คามิเลียนมสด", "คามิเลียนมข้นติดปาก", "คามิเลียจนถั่วเกลี้ยง", "คามิเลียนมพี่โอ๊ต"],
  mum: ["เก๊กหล่อแต่ลืมใส่กางเกง", "เก๊กทำไม อยากดูดนมก็บอก", "เก๊กจนนมข้นแข็ง", "เก๊กอกอวดนมแพง", "เก๊กแตกเพราะนมพี่โอ๊ต"],
  "red+red": ["แดงเบิ้ลสองยกไม่พัก", "แดงเบิ้ลสองเต้า", "แดงเบิ้ล ข้นจนไหลย้อย", "แดงเบิ้ลนม หมอคิดแพง", "แดงสองคนหารพี่โอ๊ต"],
  "green+green": ["เขียวคูณสอง เสียวคูณสี่", "เขียวทั้งเต้า ใครกัดมา", "เขียวปี๋ บี้นมข้น", "เขียวสองที นมผู้ดียังสั่น", "พี่โอ๊ตโดนบีบเขียวสองข้าง"],
  "assam+assam": ["อัสสัมผัสสองมือ", "อัสสัมผัสเต็มสองเต้า", "อัสสัมลักข้น ๆ สองอึก", "อัสสัมผัสถั่วสองเม็ด", "อัสสัมพันธ์ซ้อนซ่อนพี่โอ๊ต"],
  "cocoa+cocoa": ["ดำเบิ้ล ไม่ต้องเปิดไฟ", "อะโกโก้คู่ ดูไม่ทันสองเต้า", "ดำข้นจนช้อนตั้ง", "อะโกโก้คู่ นมแพงทิปหนัก", "อะโกโก้สองเสา พี่โอ๊ตโหนกลาง"],
  "jasmine+jasmine": ["มะลิซ้อน ไม่ใส่อะไรเลย", "มะลิซ้อนสองเต้า", "มะลิซ้อน ข้นทั้งคืน", "มะลิซ้อนในห้องวีไอพี", "พี่โอ๊ตโดนมะลิซ้อน"],
  "camellia+camellia": ["คามิเลียซ้ายเลียขวา", "คามิเลียสองเต้า", "คามิเลียข้นจนลิ้นชา", "คามิเลียแพง คิดเป็นแผล็บ", "คามิเลียพี่โอ๊ตทั้งตัว"],
  "mum+mum": ["เก๊กสองชั้น ข้างในไม่ใส่", "เก๊กจนนมตั้งสองข้าง", "เก๊กข้น ๆ ทนได้สองน้ำ", "เก๊กรวย อวดนมสองเต้า", "เก๊กใส่พี่โอ๊ต โดนโอ๊ตเก๊กกลับ"],
  "red+green": ["ไฟเขียวแล้วเลี้ยวเข้าม่านรูด", "แดงกับเขียวเบียดนมกัน", "แดงนำเขียวตาม น้ำข้นมาก", "แดงกับเขียวเคี้ยวถั่วกัน", "แดงกับเขียวแย่งนมพี่โอ๊ต"],
  "red+assam": ["แดงไม่ใส่ซับใน อัสสัมผัสได้", "แดงชวนอัสสัมผัสนม", "แดงยั่วจนอัสสัมลัก", "แดงนมแพง อัสสัมผัสต้องจอง", "แดงนัดพี่โอ๊ต อัสสัมมาเจอ"],
  "red+cocoa": ["แดงลงอ่าง โกโก้ขัดหลัง", "แดงโชว์นมในอะโกโก้", "แดงดำขยำนมข้น", "แดงดำตำถั่ว", "แดงดำแบ่งนมพี่โอ๊ตคนละข้าง"],
  "red+jasmine": ["แดงแอบแซ่บกับมะลิ", "แดงซบอกมะลิ", "แดงคนมะลิจนข้น", "แดงเปย์มะลิจนหมดตัว", "แดงกับมะลิ ใครได้นมพี่โอ๊ต"],
  "red+camellia": ["แดงยั่ว คามิเลียปาก", "แดงนมสด คามิเลียรอ", "แดงข้น ๆ คามิเลียเกลี้ยง", "แดงนมแพง คามิเลียไม่ทอน", "แดงจับ คามิเลีย พี่โอ๊ตร้อง"],
  "red+mum": ["แดงยั่ว เก๊กไม่อยู่", "แดงนมใหญ่ เก๊กมองเพดาน", "แดงทำข้น เก๊กขาสั่น", "แดงนมแพง เก๊กว่ามีตังค์", "แดงจีบพี่โอ๊ต เก๊กหึง"],
  "green+assam": ["เขียวขี้เสียว อัสสัมผัสนิดเดียว", "เขียวให้อัสสัมผัสนม", "เขียวป้อนข้น อัสสัมลัก", "เขียวกับอัสสัมผัสถั่วกัน", "พี่โอ๊ตโดนอัสสัมผัสจนเขียว"],
  "green+cocoa": ["เขียวดูอะโกโก้ ตาไม่กะพริบ", "เขียวเหล่นมอะโกโก้", "เขียวดำข้นคลั่ก", "เขียวทิปอะโกโก้เป็นถั่ว", "เขียวเงิบ อะโกโก้คือพี่โอ๊ต"],
  "green+jasmine": ["เขียวกับมะลิ หลบหลังพุ่ม", "มะลินมหก เขียวตาโต", "เขียวกับมะลิ ลิ้มของข้น", "เขียวพามะลิไปแกะถั่ว", "พี่โอ๊ตโดนมะลิดูดจนเขียว"],
  "green+camellia": ["เขียวโดนคามิเลียคอ", "คามิเลียนม เขียวทั้งแถบ", "เขียวข้น คามิเลียวน ๆ", "คามิเลียถั่วจนหน้าเขียว", "พี่โอ๊ตโดนคามิเลียจนเขียว"],
  "green+mum": ["เขียวเสียว เก๊กเฉย", "เขียวนมโต เก๊กโอเค", "เขียวข้น เก๊กทนไม่ไหว", "เขียวชวนเก๊กไปเคี้ยวถั่ว", "เก๊กให้เขียวถือนมพี่โอ๊ต"],
  "assam+cocoa": ["อัสสัมผัสเสาอะโกโก้", "อัสสัมผัสนมอะโกโก้", "อะโกโก้ข้น คนดูอัสสัมลัก", "อัสสัมผัสอะโกโก้ ต้องทิป", "พี่โอ๊ตเลี้ยง อัสสัมมะเลเทเมา"],
  "assam+jasmine": ["อัสสัมผัสมะลิเบา ๆ", "อัสสัมผัสอกมะลิ", "มะลิจูบข้น ๆ จนอัสสัมลัก", "อัสสัมผัสมะลิ ต้องมีสินสอด", "มะลิไปหาพี่โอ๊ต อัสสัมพันธ์ร้าว"],
  "assam+camellia": ["อัสสัมผัสแล้วคามิเลียต่อ", "อัสสัมผัสนม คามิเลียนิ้ว", "คามิเลียเร็วจนอัสสัมลัก", "อัสสัมผัสถั่ว คามิเลียเปลือก", "อัสสัมพันธ์สามเส้า คามิเลียโอ๊ต"],
  "assam+mum": ["อัสสัมผัสแรก เก๊กแตก", "อัสสัมผัสนม เก๊กเป็นลม", "เก๊กซดข้น จนอัสสัมลัก", "เก๊กจ่ายแพง ได้แค่อัสสัมผัส", "เก๊กจับได้ อัสสัมพันธ์กับโอ๊ต"],
  "cocoa+jasmine": ["มะลิแอบเต้นอะโกโก้", "มะลินมหกกลางอะโกโก้", "โกโก้ป้อนมะลิ ข้นติดปาก", "โกโก้เปย์มะลิเป็นถั่ว", "พี่โอ๊ตพามะลิไปอะโกโก้"],
  "cocoa+camellia": ["คามิเลียเสาอะโกโก้", "คามิเลียนมอะโกโก้", "โกโก้ข้น ๆ คามิเลียช้อน", "อะโกโก้คิดแพง คามิเลียได้แค่จอ", "อะโกโก้พี่โอ๊ต คามิเลียขอบเวที"],
  "cocoa+mum": ["เก๊กว่าไม่เคยเข้าอะโกโก้", "เก๊กตาค้างหน้านมอะโกโก้", "เก๊กว่าไหว อะโกโก้ข้นไป", "เก๊กรวยในอะโกโก้", "เก๊กเจอพี่โอ๊ตในอะโกโก้"],
  "jasmine+camellia": ["มะลิซ้อน คามิเลียข้างบน", "มะลิเปิดนม คามิเลียฝา", "มะลิข้น คามิเลียเพลิน", "มะลิแพง คามิเลียได้แค่รูป", "มะลิจีบพี่โอ๊ต คามิเลียแผลใจ"],
  "jasmine+mum": ["มะลิยิ้มให้ เก๊กเข่าอ่อน", "มะลินมแน่น เก๊กแน่นกว่า", "มะลิชวนข้น เก๊กทนสามวิ", "มะลิเรียกแพง เก๊กทุบกระปุก", "มะลิควงพี่โอ๊ต เก๊กยืนงง"],
  "camellia+mum": ["เก๊กอยู่ดี ๆ โดนคามิเลียหู", "คามิเลียนม เก๊กสะดุ้ง", "เก๊กทำข้นหก คามิเลียโต๊ะ", "เก๊กเลี้ยงแพง คามิเลียจาน", "คามิเลียพี่โอ๊ต เก๊กขอคิว"],
};
// more than one milk: who it is about + what happens to them
const WHO = {
  red: "แดง", green: "เขียว", assam: "อัสสัม", cocoa: "อะโกโก้", jasmine: "มะลิ", camellia: "คามิเลีย", mum: "เก๊ก",
  "red+red": "แดงเบิ้ล", "green+green": "เขียวคูณสอง", "assam+assam": "อัสสัมสองมือ", "cocoa+cocoa": "อะโกโก้คู่", "jasmine+jasmine": "มะลิซ้อน", "camellia+camellia": "คามิเลียซ้ายขวา", "mum+mum": "เก๊กสองชั้น",
  "red+green": "แดงกับเขียว", "red+assam": "แดงชวนอัสสัม", "red+cocoa": "แดงในอะโกโก้", "red+jasmine": "แดงกับมะลิ", "red+camellia": "แดงยั่วคามิเลีย", "red+mum": "แดงแหย่เก๊ก", "green+assam": "เขียวกับอัสสัม", "green+cocoa": "เขียวในอะโกโก้", "green+jasmine": "เขียวพามะลิ", "green+camellia": "เขียวกับคามิเลีย", "green+mum": "เขียวชวนเก๊ก",
  "assam+cocoa": "อัสสัมในอะโกโก้", "assam+jasmine": "อัสสัมกับมะลิ", "assam+camellia": "อัสสัมควงคามิเลีย", "assam+mum": "อัสสัมกับเก๊ก", "cocoa+jasmine": "มะลิในอะโกโก้", "cocoa+camellia": "คามิเลียในอะโกโก้", "cocoa+mum": "เก๊กในอะโกโก้", "jasmine+camellia": "มะลิกับคามิเลีย", "jasmine+mum": "มะลิอ้อนเก๊ก", "camellia+mum": "คามิเลียแกล้งเก๊ก",
};
const DEED = {
  "fresh-evap": ["นมสดข้าง ข้นข้าง", "บีบสดใส่ข้น", "สองเต้าไม่เท่ากัน"], "fresh-almond": ["มือซ้ายนม มือขวาถั่ว", "นมหก ถั่วกระเด็น", "นมก็เอา ถั่วก็แกะ"], "fresh-oat": ["อวดนมพี่โอ๊ต", "แลกนมกับพี่โอ๊ต", "ทำนมหกใส่พี่โอ๊ต"],
  "evap-almond": ["นมข้นคลุกถั่ว", "ข้นจนถั่วติดฟัน", "ของข้นแกล้มถั่ว"], "evap-oat": ["ทำพี่โอ๊ตข้น", "ป้อนข้นให้พี่โอ๊ต", "ข้นคาปากพี่โอ๊ต"], "almond-oat": ["แกะถั่วป้อนพี่โอ๊ต", "ให้พี่โอ๊ตชิมถั่ว", "ลืมถั่วไว้ห้องพี่โอ๊ต"],
  "fresh-evap-almond": ["สามเต้าเขย่าถั่ว", "นมสอง ถั่วหนึ่ง มือไม่พอ", "สด ข้น ถั่ว มั่วทั้งคืน"], "fresh-evap-oat": ["สามเต้า พี่โอ๊ตเหมา", "สดก็ดูด ข้นก็ดูด พี่โอ๊ตก็ไม่เว้น", "สามนมรุมพี่โอ๊ต"], "fresh-almond-oat": ["นมหก ถั่วร่วง พี่โอ๊ตเก็บ", "สามเต้าเคล้าถั่วโอ๊ต", "แลกถั่วพี่โอ๊ตด้วยนม"],
  "evap-almond-oat": ["ข้นสามน้ำไม่พัก", "ของข้น ถั่วแข็ง พี่โอ๊ตยังไหว", "ข้นจนถั่วพี่โอ๊ตแตก"], "fresh-evap-almond-oat": ["สี่เต้า จับไม่ทัน", "นมครบสี่ ไม่มีมือว่าง", "สี่นมรุมหลอดเดียว"],
};
// more than one thing at the bottom
const STUFF = {
  "pearl-honeykonjac": "ฝังมุกก่อนบุก", "pearl-basil": "แมงลักแอบฝังมุก", "pearl-grass": "ฝังมุกแล้วยังเฉา", "pearl-fishegg": "ฝังมุกคู่ไข่", "honeykonjac-basil": "บุกไปลักถึงเตียง", "honeykonjac-grass": "บุกไม่ไหว เฉาก่อน", "honeykonjac-fishegg": "บุกจนไข่สั่น", "basil-grass": "แมงลักของเฉา ๆ", "basil-fishegg": "แมงลักไข่", "grass-fishegg": "เฉาคาไข่",
  "pearl-honeykonjac-basil": "ฝังมุก บุกไปลัก", "pearl-honeykonjac-grass": "ฝังมุก บุกสองที แล้วเฉา", "pearl-honeykonjac-fishegg": "ฝังมุก บุกยันไข่", "pearl-basil-grass": "แมงลักมุกไปฝังของเฉา", "pearl-basil-fishegg": "แมงลักทั้งมุกทั้งไข่", "pearl-grass-fishegg": "มุกแน่น ไข่เต็ม แต่เฉา", "honeykonjac-basil-grass": "บุกไปลัก ได้แต่ของเฉา", "honeykonjac-basil-fishegg": "บุกไปลักไข่กลางดึก", "honeykonjac-grass-fishegg": "บุกแทบตาย ไข่ยังเฉา", "basil-grass-fishegg": "แมงลักไข่ เฉาคามือ",
  "honeykonjac-basil-grass-fishegg": "บุกไปลักไข่จนเฉา", "pearl-basil-grass-fishegg": "มุกไข่โดนลัก นอนเฉา", "pearl-honeykonjac-grass-fishegg": "ฝังมุก บุกจนไข่เฉา", "pearl-honeykonjac-basil-fishegg": "ฝังมุก บุกไปลักไข่", "pearl-honeykonjac-basil-grass": "ฝังมุก บุกลัก แล้วก็เฉา", "pearl-honeykonjac-basil-grass-fishegg": "ก้นแน่นจนดูดไม่ขึ้น",
};
const LID = { none: "", foam: " ฟองท่วม", whip: " บีบครีมทับ", cheese: " ชีสเยิ้มอีก" };
const titleOf = (pair, milk) => (DEED[milk] ? `${WHO[pair]} ${DEED[milk][(Object.keys(WHO).indexOf(pair) + M.indexOf(milk)) % 3]}` : TITLE[pair][ids("milk").indexOf(milk)]);
const partOf = (bottom, top) => (STUFF[bottom] ? STUFF[bottom] + LID[top] : PART[bottom][ids("top").indexOf(top)]);
// bottom topping × top topping, in the order none · foam · whip · cheese
const PART = {
  none: ["ตัวเปล่าเล่าเปลือย", "มีแค่ฟองปิดไว้", "บีบครีมโปะทั้งตัว", "ชีสเยิ้มถึงขอบ"], pearl: ["ฝังมุกมาด้วย", "ฝังมุกใต้ฟอง", "ฝังมุกแล้วบีบครีมปิด", "ฝังมุกราดเยิ้ม"],
  honeykonjac: ["บุกถึงเตียงแล้วหลับ", "บุกตอนอาบน้ำฟองท่วม", "บุกไปโดนบีบครีมใส่", "บุกเข้าไปเยิ้ม ๆ"], basil: ["แมงลักกินขโมยกิน", "แมงลักกินในอ่างฟอง", "แมงลักครีมไปทาตัว", "แมงลักชีสมาเยิ้ม"],
  grass: ["เฉาแต่ยังสู้", "เฉาก๊วยแช่อ่างฟอง", "เฉาก๊วยโดนครีมแล้วตื่น", "เฉาก๊วยหน้าเยิ้ม"], fishegg: ["ไข่เต็มกำมือ", "ไข่ลอยในอ่างฟอง", "ไข่ทาครีม", "ไข่เยิ้ม ๆ"],
};
const HOW = { stir: "คนวน ๆ จนน้ำเดิน", latte: "ซ้อนกันอยู่ไม่ยอมลุก", blend25: "ปั่นหยาบ ๆ สองทีเสร็จ", blend50: "ปั่นไปครึ่งทางแล้วค้าง", blend: "ปั่นจนขาสั่น" };
const TASTE = { 0: "ไม่หวานแต่เสียวอยู่", syrup: { 25: "หวานแค่ปลายลิ้น", 50: "หวานครึ่ง เสียวครึ่ง", 100: "หวานจนครางชื่อร้าน", 120: "หวานจนมดขึ้นเตียง" }, condensed: { 25: "บีบมานิดเดียว", 50: "บีบครึ่งหลอด", 100: "บีบหมดหลอด", 120: "บีบจนหลอดอ่อน" }, honey: { 25: "ผึ้งแค่แตะ", 50: "ผึ้งดูดไปครึ่งทาง", 100: "ผึ้งดูดจนเยิ้ม", 120: "ผึ้งดูดจนสลบ" } };
// a few exact recipes have a name of their own
const LEGEND = {
  "red.-.evap.condensed.100.none.none.stir": "ท่าบ้าน ๆ แต่ถึงใจ", "red.-.fresh.condensed.120.pearl.cheese.blend": "จัดหนักจนเดินขาถ่าง", "red.red.none.-.0.none.none.stir": "แดงดิบ ไม่มีเล้าโลม", "cocoa.cocoa.none.-.0.grass.none.stir": "มืดตึ๊ดตื๋อ คลำเอาเอง",
  "mum.mum.none.honey.120.honeykonjac.cheese.stir": "เก๊กจนเยิ้ม เสี่ยขอเบอร์", "jasmine.camellia.none.honey.100.none.none.latte": "สองดอกนัวน้ำผึ้ง", "assam.assam.none.-.0.none.none.stir": "อัสสัมผัสทั้งคืนไม่ได้นอน", "green.green.oat.honey.50.pearl.cheese.latte": "พี่โอ๊ตฝังมุก เขียวกันทั้งซอย",
  "red.mum.evap.honey.100.pearl.whip.blend": "เก๊กหลุด ปั่นกับแดงยันเช้า", "green.-.none.-.0.none.none.stir": "เขียวแก้ผ้าอาบน้ำเย็น", "jasmine.-.none.-.0.none.none.stir": "น้ำเปล่าที่เคยนอนกับมะลิ", "camellia.-.fresh.syrup.50.fishegg.foam.latte": "เป็ดขอดูไข่ในอ่าง",
  "cocoa.-.fresh.syrup.100.pearl.whip.blend": "อะโกโก้วันเกิดเจ้าของร้าน", "red.green.fresh.condensed.100.none.foam.latte": "สามชั้นสามคน ใครอยู่บน", "assam.cocoa.oat.syrup.25.grass.none.stir": "พี่โอ๊ตเฉา อัสสัมผัสก็ยังเฉา", "red.assam.evap.condensed.120.pearl.whip.blend": "แรงขนาดนี้ เตียงหักไหม",
  "red.-.fresh-evap.condensed.100.pearl.none.stir": "แดงโดนสามนมรุม", "red.-.evap.condensed.100.pearl-grass.none.stir": "มุกก็ฝัง เฉาก็เฉา แดงยังไหว", "cocoa.cocoa.fresh-evap-almond-oat.condensed.120.pearl.whip.blend": "อะโกโก้เหมาร้าน ปิดม่านปั่น", "jasmine.camellia.fresh-oat.honey.50.basil-fishegg.foam.latte": "สองดอกในอ่างพี่โอ๊ต",
};

/* ---------- how well things go together. too well, and it turns ---------- */
const LIKE = { "red-evap": 2, "red-fresh": 1.5, "red-condensed": 2, "red-pearl": 1.6, "red-cheese": 1.6, "red-assam": 1, "red-foam": .6, "red-blend": .6, "green-fresh": 1.3, "green-oat": 1.7, "green-almond": 1.2, "green-cheese": 2, "green-condensed": .9, "green-jasmine": 1.5, "green-honey": .8, "assam-fresh": 1.8, "assam-pearl": 2, "assam-syrup": 1.1, "assam-foam": 1, "assam-jasmine": .7, "assam-condensed": 1, "assam-evap": 1,
  "cocoa-fresh": 1.6, "cocoa-whip": 2, "cocoa-blend": 1.6, "cocoa-pearl": .8, "cocoa-oat": 1.2, "cocoa-syrup": .7, "cocoa-almond": 1.4, "cocoa-condensed": 1.1, "jasmine-none": 1.3, "jasmine-honey": 1.6, "jasmine-camellia": 1.2, "jasmine-mum": 1, "jasmine-basil": 1.4, "jasmine-latte": .8, "jasmine-cheese": 1.2, "jasmine-fishegg": 1, "camellia-honey": 1.2, "camellia-oat": 1.4, "camellia-foam": 1.2, "camellia-fishegg": 1.2, "camellia-latte": 1, "camellia-almond": 1.1,
  "mum-honey": 2.2, "mum-none": 1.5, "mum-honeykonjac": 2, "mum-basil": 1.3, "mum-grass": 1.6, "mum-stir": .5, "condensed-pearl": 1, "condensed-grass": 1.4, "evap-grass": 1.3, "honey-honeykonjac": 1.5, "honey-basil": 1.4, "syrup-basil": .8, "whip-blend": 1.4, "cheese-latte": 1.4, "foam-latte": 1.4, "pearl-whip": .8, "pearl-cheese": .8, "oat-honey": .8, "almond-honey": .9,
  "red-mum": -.6, "red-green": -1, "green-cocoa": -.8, "cocoa-mum": -1, "cocoa-jasmine": -.8, "mum-condensed": -.8, "mum-cheese": -.6, "cocoa-basil": -.8, "assam-mum": -.5, "red-fishegg": -.4, "mum-evap": -.7, "cheese-none": -.5, "grass-cheese": -.8, "fresh-evap": 1, "almond-oat": .9, "fresh-oat": .4, "evap-oat": .3, "evap-almond": -.4, "pearl-honeykonjac": 1, "basil-fishegg": .8, "basil-grass": .8, "honeykonjac-basil": .7, "pearl-grass": .6, "pearl-fishegg": .4, "grass-fishegg": -.5, "basil-whip": -.7, "fishegg-blend": -.8, "basil-blend": -.6 };
export function harmony(r) {
  const share = (l) => l.map((id) => [id, l.length ** -.7]), all = [[r.base, 1], r.base2 && r.base2 !== r.base && [r.base2, 1], ...(r.milk === "none" ? [["none", 1]] : share(parts(r.milk))), r.sweet && [r.sweet, { 25: .6, 50: .9, 100: 1.1, 120: 1 }[r.level]], ...share(parts(r.bottom)), r.top !== "none" && [r.top, 1], [r.method, 1]].filter(Boolean); let s = 0;
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) s += (LIKE[`${all[i][0]}-${all[j][0]}`] ?? LIKE[`${all[j][0]}-${all[i][0]}`] ?? 0) * all[i][1] * all[j][1];
  if (r.grind === 25) s += r.bottom === "none" ? -.3 : .4; else if (r.grind === 50) s += .15;     // a rough blend suits a cup with things to chew
  if (r.base2) s *= r.base2 === r.base ? 1.06 : 0.80; return s;
}
const FATAL = 7.6;
const has = (r, b) => (r.base === b ? 1 : 0) + (r.base2 === b ? 1 : 0), mk = (r, id) => parts(r.milk).includes(id), bt = (r, id) => parts(r.bottom).includes(id);
const everything = (r) => r.milk === M.at(-1) && r.bottom === SETS.bottom.at(-1);
const SCORE = {
  galaxy: (r) => (bt(r, "basil")) * 3.7 + has(r, "cocoa") * .5 + (r.method === "blend") * .4 + (mk(r, "oat")) * .5,
  blackhole: (r) => has(r, "cocoa") * 1.5 + (bt(r, "grass")) * 3.1 + (r.milk === "none") * .6 + (r.top === "none") * .4 + (bt(r, "pearl")) * .3,
  volcano: (r) => has(r, "red") * 1.7 + (r.level === 120) * 2.2 + (r.top === "whip") * .6 + (r.sweet === "condensed") * .5 + (mk(r, "evap")) * .5,
  gold: (r) => has(r, "mum") * 1.6 + (r.sweet === "honey") * 1.7 + (bt(r, "honeykonjac")) * 1.5 + (r.top === "cheese") * .4,
  bloom: (r) => has(r, "jasmine") * 1.9 + has(r, "camellia") * 1.9 + (r.method === "latte") * .5 + (r.sweet === "syrup") * .4 + (mk(r, "fresh")) * .4,
  storm: (r) => has(r, "assam") * 2.0 + has(r, "green") * 1.1 + (r.method === "stir") * .9 + (mk(r, "evap")) * .5,
  frost: (r) => (r.method === "blend") * 2.6 + (r.grind === 25) * .5 + (r.level === 25) * .8 + (mk(r, "almond")) * 1.2 + (r.top === "whip") * .8 + has(r, "green") * .3,
  zerog: (r) => (r.level === 0) * 2.8 + (bt(r, "fishegg")) * 1.0 + (bt(r, "honeykonjac")) * .8 + (r.method === "latte") * .5 + (mk(r, "almond")) * .4,
  duck: (r) => (bt(r, "fishegg")) * 2.7 + (r.top === "foam") * 2.3 + (mk(r, "fresh")) * .3,
  ghost: (r) => (r.level === 0) * 1.5 + (r.milk === "none") * 1.5 + (r.milk === "none" && r.level === 0) * ((r.bottom === "none") * 1.4 + (r.top === "none") * .7),
  disco: (r) => (bt(r, "pearl")) * 3.0 + (r.sweet === "condensed") * .6 + (r.top === "whip") * .7 + (mk(r, "oat")) * .8 + (r.method === "blend") * .2 + (r.level === 100) * .3,
};
const NEEDS = { galaxy: (r) => bt(r, "basil"), blackhole: (r) => has(r, "cocoa") || bt(r, "grass"), volcano: (r) => has(r, "red") || r.level === 120, gold: (r) => has(r, "mum") || r.sweet === "honey" || bt(r, "honeykonjac"), bloom: (r) => has(r, "jasmine") || has(r, "camellia"), storm: (r) => has(r, "assam") || has(r, "green"), frost: (r) => r.method === "blend", zerog: (r) => r.level === 0, duck: (r) => bt(r, "fishegg") || r.top === "foam", ghost: (r) => r.level === 0 && r.milk === "none", disco: () => true };
// three endings nobody is told about: found by solving the riddle in the book
const FLOWER = ["jasmine", "camellia", "mum"], SECRET = {
  fireworks: (r) => r.base === "red" && !r.base2 && r.milk === "evap" && r.sweet === "condensed" && r.level === 100 && r.bottom === "none" && r.top === "none",
  whale: everything,
  ufo: (r) => r.base2 && r.base2 !== r.base && FLOWER.includes(r.base) && FLOWER.includes(r.base2) && ["almond", "oat", "almond-oat"].includes(r.milk) && r.bottom === "fishegg",
};
export function reactionOf(r) { for (const k in SECRET) if (SECRET[k](r)) return k; if (harmony(r) >= FATAL) return "poison"; let best = "disco", v = -1; for (const k in SCORE) { if (!NEEDS[k](r)) continue; const s = SCORE[k](r); if (s > v) { v = s; best = k; } } return best; }

export const REACTIONS = {
  poison: { name: "ยาพิษ", why: () => "อร่อยเกินขนาด", quips: ["เข้ากันเกินไป แฟนเก่ายังอิจฉา", "อร่อยตายไปเลย ตายจริงด้วย", "ดูดหมดแก้ว หมดลมพอดี"] },
  galaxy: { name: "กาแล็กซีในแก้ว", why: () => "แมงลักกลายเป็นดาว", quips: ["ดูดทีเดียวเห็นดาว", "เห็นดาวโดยไม่ต้องขึ้นเตียง", "แมงลักพาขึ้นสวรรค์ชั้นเจ็ด"] },
  blackhole: { name: "หลุมดำ", why: (r) => has(r, "cocoa") ? bt(r, "grass") ? "โกโก้เจอเฉาก๊วย แสงหนีไม่ออก" : "โกโก้เข้มจนแสงหนีไม่ออก" : "เฉาก๊วยดำสนิทจนแสงหนีไม่ออก", quips: ["ดูดแรงกว่าคุณอีก", "หลอดเข้าไปแล้วไม่ออกมาเลย", "มืดขนาดนี้ ทำอะไรก็ได้"] },
  volcano: { name: "ภูเขาไฟ", why: (r) => has(r, "red") ? r.level === 120 ? "ชาแดงเดือดเพราะหวานจัด" : "ชาแดงเดือดขึ้นมาเอง" : "หวาน 120% จนแก้วรับแรงดันไม่ไหว", quips: ["แตกแล้ว เช็ดโต๊ะด้วย", "อั้นไม่ไหวก็ปล่อยมา", "ร้อนแรงแต่เสร็จไว"] },
  gold: { name: "แก้วทองคำ", why: (r) => has(r, "mum") ? r.sweet === "honey" ? "เก๊กฮวยเจอน้ำผึ้ง" : "เก๊กฮวยเหลืองอร่ามเกินไป" : r.sweet === "honey" ? "น้ำผึ้งเหลืองจนกลายเป็นทอง" : "บุกน้ำผึ้งสะสมทองไว้ก้นแก้ว", quips: ["เหลืองอร่ามขนาดนี้ เสี่ยทักแน่", "ของแท้ต้องกัดดู", "รวยแล้ว ไม่ต้องเก๊กแล้ว"] },
  bloom: { name: "สวนดอกไม้", why: () => "ดอกไม้จำได้ว่าเคยบาน", quips: ["บานแล้วหุบไม่ลง", "หอมขนาดนี้ ขอซุกหน่อย", "ผึ้งต่อคิวขอดูดแล้ว"] },
  storm: { name: "พายุคาเฟอีน", why: (r) => has(r, "assam") ? has(r, "green") ? "ชาสองไร่ชนกันจนฟ้าผ่า" : "ชาเข้มจนฟ้าผ่า" : "ใบชาทะเลาะกันจนฟ้าร้อง", quips: ["เปียกหมดแล้วเนี่ย", "ฟ้าผ่าลงแก้ว ใครสาบานอะไรไว้", "ตาค้างยันเช้า ไม่ได้ทำอะไรเลยด้วย"] },
  frost: { name: "ยุคน้ำแข็ง", why: (r) => ({ 25: "ปั่นหยาบไป น้ำแข็งเลยลามออกมา", 50: "ปั่นค้างไว้จนอากาศแข็ง" })[r.grind] || "ปั่นแรงจนอากาศแข็ง", quips: ["แข็งแล้วไม่ยอมอ่อน", "เลียแล้วลิ้นติด ไม่รับผิดชอบ", "หนาวจนหดหมดแล้ว"] },
  zerog: { name: "ไร้น้ำหนัก", why: () => "ไม่หวานเลย เลยไม่มีอะไรถ่วง", quips: ["ลอยแล้วลงไม่เป็น", "เบาหวิวเหมือนลืมใส่กางเกงใน", "ลอยหมดเลย ใครก็ได้จับไว้ที"] },
  duck: { name: "อ่างอาบน้ำเป็ด", why: (r) => bt(r, "fishegg") ? r.top === "foam" ? "ฟองกับไข่ปลากลายเป็นอ่าง" : "ไข่ปลาฟักออกมาเป็นเป็ด" : "ฟองเยอะจนเป็ดย้ายมาอยู่", quips: ["เป็ดไม่ได้ใส่อะไรเลยนะ", "ก๊าบ แปลว่าปิดประตูด้วย", "อาบด้วยกันไหม น้ำกำลังอุ่น"] },
  ghost: { name: "ผีหลอก", why: () => "แทบไม่ใส่อะไรเลย เลยไม่มีตัวตน", quips: ["โดนผีผ้าห่มเข้าแล้ว", "จืดจนวิญญาณออกจากร่าง", "ผีตัวนี้ไม่ได้นุ่งอะไรใต้ผ้า"] },
  disco: { name: "ดิสโก้", why: (r) => bt(r, "pearl") ? "ไข่มุกได้ยินเพลง" : "แก้วนี้มีเพลงติดหัว", quips: ["ส่ายจนหลอดหลุด", "แก้วนี้ปิดตีสอง กลับห้องใครดี", "เมาน้ำตาล ไม่ต้องเป่า"] },
  fireworks: { name: "พลุชาฉัน", secret: "ชาแดงแก้วเดียว กับนมข้นสองกระป๋องที่ไม่เหมือนกัน เทให้พอดีร้อย", why: () => "ชาแดงเจอนมข้นครบสองกระป๋อง", quips: ["จุดปุ๊บ แตกปั๊บ", "แตกเต็มฟ้า เช็ดไม่ทัน", "ท่าเดิม ๆ นี่แหละ ฟินสุด"] },
  whale: { name: "วาฬเกยแก้ว", secret: "ทุกนมที่มี ทุกอย่างที่ลงก้นแก้วได้ ยัดให้หมดในแก้วเดียว", why: () => "ยัดทั้งร้านจนวาฬนึกว่าทะเล", quips: ["ใหญ่ขนาดนี้ เข้าไปได้ยังไง", "ตัวใหญ่ แถมพ่นเก่ง", "แน่นจนวาฬยังร้อง"] },
  ufo: { name: "เอเลี่ยนขอดูด", secret: "ดอกไม้สองชนิด นมที่ไม่ได้มาจากวัว กับไข่ที่ไม่ใช่ไข่", why: () => "ไม่มีอะไรในแก้วนี้เป็นอย่างที่ชื่อบอก", quips: ["มาไกลล้านปีแสง ขอดูดทีเดียว", "ดูดเสร็จก็บินหนี ไม่ทักมาอีกเลย", "พกหลอดมาเองด้วย มืออาชีพ"] },
};
/* ---------- points: the three readings added up, plus what the cup turned into ---------- */
const PRIZE = { disco: 100, duck: 100, galaxy: 100, blackhole: 120, frost: 150, gold: 150, volcano: 180, bloom: 180, storm: 220, zerog: 220, poison: 300, ghost: 400, fireworks: 1000, whale: 1000, ufo: 1000 }, NAMED = 300;
export const RANKS = [[0, "เด็กล้างแก้ว"], [600, "มือชงหัดจับ"], [1800, "มือไวใจเร็ว"], [4000, "เซียนเขย่า"], [8000, "ตัวตึงหน้าบาร์"], [15000, "บาร์เถื่อนเรียกพี่"], [30000, "เทพเจ้าแก้วแตก"]];
export function rankOf(total) { const i = RANKS.findLastIndex ? RANKS.findLastIndex((x) => total >= x[0]) : RANKS.filter((x) => total >= x[0]).length - 1; return { name: RANKS[i][1], next: RANKS[i + 1] || null }; }
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ h >>> 15) >>> 0; };
export function describe(raw) {
  const r = tidy(raw), key = keyOf(r), h = hash(key), pair = r.base2 ? `${r.base}+${r.base2}` : r.base, fx = reactionOf(r), hm = harmony(r), R = REACTIONS[fx];
  const legend = LEGEND[key], title = legend || titleOf(pair, r.milk), part = partOf(r.bottom, r.top), how = HOW[mixOf(r)], taste = r.level ? TASTE[r.sweet][r.level] : TASTE[0];
  const fit = fx === "poison" ? Math.min(199, Math.round(101 + Math.max(0, hm - FATAL) * 22)) : Math.max(3, Math.min(99, Math.round(16 + hm * 10.9)));
  const odd = (r.base2 ? 14 : 0) + (r.level === 120 ? 22 : r.level === 0 ? 14 : 0) + (r.bottom !== "none" ? 10 : 0) + Math.max(0, parts(r.milk).length + parts(r.bottom).length - 2) * 7 + (r.top !== "none" ? 8 : 0) + (r.method === "blend" ? 8 : 0) + Math.max(0, 4 - hm) * 6;
  const brave = Math.min(99, Math.round(12 + odd + h % 13)), sip = 20 + (h >>> 8) % 79, extra = [[`โบนัส${R.name}`, PRIZE[fx]], legend && ["โบนัสชื่อในตำนาน", NAMED]].filter(Boolean);
  return { r, key, title, part, how, taste, secret: !!R.secret, extra, points: fit + brave + sip + extra.reduce((a, x) => a + x[1], 0), legend: !!legend, full: `${title} ${part} ${how} ${taste}`, fx, reaction: R.name, why: R.why(r), quip: R.quips[h % R.quips.length], fit, brave, sip, price: price(r), lines: lines(r) };
}
export function* every() { const S = [[null, 0], ...ids("sweet").flatMap((s) => LEVELS.slice(1).map((l) => [s, l]))]; for (let i = 0; i < 7; i++) for (let j = -1; j < 7; j++) { if (j >= 0 && j < i) continue; for (const milk of M) for (const [sweet, level] of S) for (const bottom of SETS.bottom) for (const top of ids("top")) for (const m of MIX) yield { base: B[i], base2: j < 0 ? null : B[j], milk, sweet, level, bottom, top, method: m.replace(/\d+/, ""), grind: m[0] === "b" ? +m.slice(5) || 100 : 0 }; } }
