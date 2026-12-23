/* ═══════════════════════════════════════════════════════════════
   🧡 CONTENT.JS — ไฟล์คอนเทนต์ของเว็บ ChaChan (3 ภาษา)
   แก้ไฟล์นี้ไฟล์เดียว ทุกหน้า (ไทย/EN/中文) อัปเดตเอง

   โครงสร้าง: th = ไทย, en = อังกฤษ, zh = จีน
   เพิ่มเมนูใหม่ = copy บล็อก { ... }, วางต่อท้ายทั้ง 3 ภาษา
   (ถ้ายังไม่มีคำแปล ใส่ภาษาไทยไปก่อนได้ เว็บไม่พัง)

   กติกา: ห้ามลบเครื่องหมายคำพูด '...' และจุลภาค , ท้ายบล็อก
   ═══════════════════════════════════════════════════════════════ */

const CONTENT_ALL = {

/* ═══════════════ 🇹🇭 ภาษาไทย ═══════════════ */
th: {
  stats: [
    { value: 2023, label: 'SINCE' },
    { value: 3,   label: 'สาขาทั่วกรุงเทพฯ' },
    { value: 4.9, label: 'คะแนนรีวิวเฉลี่ย', decimal: 1 },
    { value: 898, label: 'รีวิวจากลูกค้าจริง', suffix: '+' },
  ],
  timeline: [
    { tag: 'Chapter 01', title: 'จุดเริ่มต้นในห้องคอนโด รัชดา 6',
      text: 'เจ้าของวัย 19 เริ่มทดลองชงชาไทยในห้องคอนโดย่านรัชดา 6 ชิมเอง แบ่งให้เพื่อนและคนใกล้ชิดลองชิม ปรับสูตรจนได้รสที่ "ใช่"' },
    { tag: 'Chapter 02', title: 'ปากต่อปาก',
      text: 'เพื่อนที่ได้ชิมเริ่มบอกต่อ ออเดอร์แรก ๆ มาจากคนรู้จัก แล้วขยายวงไปเรื่อย ๆ ไม่ต้องยิงแอดสักบาท ยอดขายโตเร็วกว่าที่คิดไว้มาก' },
    { tag: 'Chapter 03', title: 'สาขาแรก — จากรัชดา 6 สู่หอการค้า',
      text: 'จากห้องคอนโดสู่หน้าร้านจริงที่รัชดา 6 จุดกำเนิดของ ChaChan วันนี้ร้านย้ายมาอยู่หน้ามหาวิทยาลัยหอการค้าไทยแล้ว' },
    { tag: 'Chapter 04', title: 'สาขาสอง — เพชรบุรี 5',
      text: 'ขยายมาใกล้ BTS พญาไท ตกแต่งโทนส้ม-ขาว อบอุ่น นั่งชิลได้ เปิดยาวถึงดึก' },
    { tag: 'Chapter 05', title: 'สาขาสาม — เซ็นทรัลลาดพร้าว',
      text: 'ก้าวเข้าห้างใหญ่ครั้งแรกที่เซ็นทรัลลาดพร้าว ชั้น 4 โซนพลาซ่า พาชาไทยแก้วโปรดไปหาคนเมืองมากขึ้น' },
    { tag: 'Next Chapter', title: 'คุณภาพก่อนแฟรนไชส์',
      text: 'เป้าหมายต่อไปคือพัฒนาแบรนด์และความนิ่งของรสชาติให้แข็งแรง ก่อนเปิดโอกาสแฟรนไชส์ในอนาคต' },
  ],
  menu: [
    { tag: 'Signature', name: 'ชาไทยซิกเนเจอร์ (เข้มข้น)', price: '฿70', img: 'thaitea-signature',
      desc: 'ตัวชูโรงของร้าน ชาไทยรสเข้มหอมละมุน สมดุลหวาน-มันกำลังดี แก้วที่ทำให้คนกลับมาซ้ำทุกวัน' },
    { tag: 'Must Try', name: 'ชาไทยโกโก้ (เข้มข้น)', price: '฿75', img: 'thaitea-cocoa',
      desc: 'ส่วนผสมที่ไม่น่าเข้ากันแต่ลงตัวสุด ๆ ชาไทยเข้ม ๆ เจอโกโก้หอมขม กลายเป็นเมนูลับที่แฟนคลับบอกต่อ' },
    { tag: 'Healthy', name: 'ชาไทยนมโอ๊ต', price: '฿75', img: 'promo-plantmilk',
      desc: 'ไม่มีนมข้น ไม่มีครีมเทียม ใช้นมโอ๊ตล้วน หอมชาเต็ม ๆ เลือกน้ำตาล 0% หรือเปลี่ยนเป็นนมอัลมอนด์ได้' },
    { tag: 'Classic', name: 'ชานมมะลิ', price: '฿65', img: 'jasmine-milktea',
      desc: 'ชามะลิหอมละมุนผสมนมเนียนนุ่ม กลิ่นดอกมะลิชัดเจน สายซอฟต์ต้องลอง' },
    { tag: 'Matcha', name: 'มัทฉะลาเต้', price: '฿80', img: 'matcha-latte',
      desc: 'มัทฉะเข้มสีสวย รสอูมามิชัด สำหรับสายเขียวโดยเฉพาะ มีแบบเพียวมัทฉะ น้ำตาล 0% ด้วย' },
    { tag: 'Frappe', name: 'ชาไทยโอรีโอ้ปั่น', price: '฿85', img: 'thaitea-oreo',
      desc: 'ชาไทยเข้มข้นปั่นเนียนกับโอรีโอ้กรุบ ๆ หวานมันเต็มคำ แก้วโปรดของสายของหวาน' },
  ],
  menuNote: 'มีอีกกว่า 20 เมนู — ชาดำ ชาอัสสัม ชามะนาว กาแฟไทย เอสเพรสโซ่ สมูทตี้ และชาไทยขวด ฿60 · เซ็ต 4 แก้ว ฿265',
  branches: [
    { name: 'สาขาหอการค้า — หน้า UTCC', place: 'หน้า ม.หอการค้าไทย ซ.วิภาวดีรังสิต 2',
      desc: 'สาขาแรกของเรา ย้ายจากรัชดา 6 มาอยู่หน้ามหาวิทยาลัยหอการค้าไทย 22/1 ซอยวิภาวดีรังสิต 2 ดินแดง แวะรับที่ร้านหรือสั่งเดลิเวอรีได้เลย',
      hours: 'เปิดทุกวัน 09:00 – 24:00 น.',
      links: [ { label: 'LINE MAN', brand: 'lineman', url: 'https://www.wongnai.com/delivery/businesses/2600063AD/order' }, { label: 'Grab', brand: 'grab', url: 'https://r.grab.com/g/6-20260724_232906_8B93ACCA579849F88D0DA56E757FCD6C_MEXMPS-3-C6CVT3LZRUW3C2' } ] },
    { name: 'สาขาเพชรบุรี 5 — พญาไท', place: 'ใกล้ BTS พญาไท',
      desc: '296/22 ซอยเพชรบุรี 5 เดินจาก BTS พญาไทไม่กี่นาที ร้านโทนส้ม-ขาวอบอุ่น มีที่นั่งชิล เปิดยาวถึงดึก',
      hours: 'คาเฟ่ชาไทย เปิดถึงดึก',
      links: [ { label: 'LINE MAN', brand: 'lineman', url: 'https://www.wongnai.com/delivery/businesses/2769423Tj/order' }, { label: 'Grab', brand: 'grab', url: 'https://r.grab.com/g/6-20260724_232840_8B93ACCA579849F88D0DA56E757FCD6C_MEXMPS-3-C6MADE62JYUKFA' }, { label: 'Shopee', brand: 'shopee', url: 'https://shopee.co.th/universal-link/now-food/shop/10230606?deep_and_deferred=1&shareChannel=copy_link' } ] },
    { name: 'สาขาเซ็นทรัลลาดพร้าว — ชั้น 4', place: 'ชั้น 4 โซนพลาซ่า',
      desc: 'ก้าวสำคัญสู่ห้างใหญ่ ชั้น 4 โซนพลาซ่า (ตรงข้ามร้านกับข้าวกับปลา) เดินห้างเสร็จแวะชนแก้วได้เลย',
      hours: 'เปิดทุกวัน 10:00 – 21:00 น.',
      links: [ { label: 'LINE MAN', brand: 'lineman', url: 'https://www.wongnai.com/delivery/businesses/3394672Bz/order' }, { label: 'Grab', brand: 'grab', url: 'https://r.grab.com/g/6-20260724_232720_8B93ACCA579849F88D0DA56E757FCD6C_MEXMPS-3-C7MVGN6YLFX3AX' } ] },
  ],
},

/* ═══════════════ 🇬🇧 English ═══════════════ */
en: {
  stats: [
    { value: 2023, label: 'SINCE' },
    { value: 3,   label: 'Branches in Bangkok' },
    { value: 4.9, label: 'Average rating', decimal: 1 },
    { value: 898, label: 'Real customer reviews', suffix: '+' },
  ],
  timeline: [
    { tag: 'Chapter 01', title: 'It began in a condo on Ratchada 6',
      text: 'A 19-year-old started brewing Thai tea in a condo room on Ratchada 6 — tasting it, sharing it with friends and family, and tweaking the recipe until it was just right.' },
    { tag: 'Chapter 02', title: 'Word of mouth',
      text: 'Friends told friends. The first orders came from people they knew, then the circle kept growing — without a single baht spent on ads.' },
    { tag: 'Chapter 03', title: 'First shop — from Ratchada 6 to UTCC',
      text: "From the condo to a real storefront on Ratchada 6, ChaChan's birthplace. The shop has since moved to the front of UTCC university." },
    { tag: 'Chapter 04', title: 'Second shop — Phetchaburi 5',
      text: 'Steps from BTS Phaya Thai. A warm orange-and-white café with comfy seats, open late into the night.' },
    { tag: 'Chapter 05', title: 'Third shop — Central Ladprao',
      text: 'Our first step into a major mall: 4th floor, Plaza zone — bringing the favorite glass to even more people.' },
    { tag: 'Next Chapter', title: 'Quality before franchise',
      text: 'The goal: strengthen the brand and keep every glass consistent before opening up franchising.' },
  ],
  menu: [
    { tag: 'Signature', name: 'Signature Thai Tea (Strong)', price: '฿70', img: 'thaitea-signature',
      desc: 'Our star. Bold, fragrant Thai tea with the perfect balance of sweet and creamy — the glass people come back for every day.' },
    { tag: 'Must Try', name: 'Thai Tea Cocoa (Strong)', price: '฿75', img: 'thaitea-cocoa',
      desc: 'An unlikely duo that just works: bold Thai tea meets rich cocoa. The secret menu fans keep telling each other about.' },
    { tag: 'Healthy', name: 'Oat Milk Thai Tea', price: '฿75', img: 'promo-plantmilk',
      desc: 'No condensed milk, no creamer — just oat milk and full-bodied tea. Choose 0% sugar or swap to almond milk.' },
    { tag: 'Classic', name: 'Jasmine Milk Tea', price: '฿65', img: 'jasmine-milktea',
      desc: 'Silky milk tea with a clear jasmine aroma. For those who like it soft and fragrant.' },
    { tag: 'Matcha', name: 'Matcha Latte', price: '฿80', img: 'matcha-latte',
      desc: 'Deep-green matcha with a clear umami note. Pure Matcha with 0% sugar is also available.' },
    { tag: 'Frappe', name: 'Thai Tea Oreo Frappe', price: '฿85', img: 'thaitea-oreo',
      desc: "Bold Thai tea blended smooth with crunchy Oreo. The dessert lover's favorite." },
  ],
  menuNote: '20+ more drinks — black tea, Assam, lemon tea, Thai coffee, espresso, smoothies, and bottled Thai tea ฿60 · set of 4 ฿265',
  branches: [
    { name: 'UTCC — Din Daeng', place: 'In front of UTCC, Soi Vibhavadi Rangsit 2',
      desc: 'Our first branch, moved from Ratchada 6 to the front of the University of the Thai Chamber of Commerce: 22/1 Soi Vibhavadi Rangsit 2, Din Daeng. Pick up or order delivery.',
      hours: 'Daily 09:00 – 24:00',
      links: [ { label: 'LINE MAN', brand: 'lineman', url: 'https://www.wongnai.com/delivery/businesses/2600063AD/order' }, { label: 'Grab', brand: 'grab', url: 'https://r.grab.com/g/6-20260724_232906_8B93ACCA579849F88D0DA56E757FCD6C_MEXMPS-3-C6CVT3LZRUW3C2' } ] },
    { name: 'Phetchaburi 5 — Phaya Thai', place: 'Near BTS Phaya Thai',
      desc: '296/22 Soi Phetchaburi 5, minutes from BTS Phaya Thai. A warm orange-and-white café with comfy seats, open late.',
      hours: 'Thai tea café · open late',
      links: [ { label: 'LINE MAN', brand: 'lineman', url: 'https://www.wongnai.com/delivery/businesses/2769423Tj/order' }, { label: 'Grab', brand: 'grab', url: 'https://r.grab.com/g/6-20260724_232840_8B93ACCA579849F88D0DA56E757FCD6C_MEXMPS-3-C6MADE62JYUKFA' }, { label: 'Shopee', brand: 'shopee', url: 'https://shopee.co.th/universal-link/now-food/shop/10230606?deep_and_deferred=1&shareChannel=copy_link' } ] },
    { name: 'Central Ladprao — 4th Floor', place: '4th floor, Plaza zone',
      desc: 'Our big step into the mall: 4th floor, Plaza zone (opposite Gup Khao Gup Pla). Drop by after shopping.',
      hours: 'Daily 10:00 – 21:00',
      links: [ { label: 'LINE MAN', brand: 'lineman', url: 'https://www.wongnai.com/delivery/businesses/3394672Bz/order' }, { label: 'Grab', brand: 'grab', url: 'https://r.grab.com/g/6-20260724_232720_8B93ACCA579849F88D0DA56E757FCD6C_MEXMPS-3-C7MVGN6YLFX3AX' } ] },
  ],
},

/* ═══════════════ 🇨🇳 中文 ═══════════════ */
zh: {
  stats: [
    { value: 2023, label: 'SINCE' },
    { value: 3,   label: '曼谷门店' },
    { value: 4.9, label: '平均评分', decimal: 1 },
    { value: 898, label: '真实顾客评价', suffix: '+' },
  ],
  timeline: [
    { tag: 'Chapter 01', title: '一切从拉差达6巷的公寓开始',
      text: '19岁的店主在拉差达6巷 (Ratchada 6) 的公寓里开始试做泰式奶茶，自己喝、分给朋友尝，一次次调整配方，直到味道"对了"。' },
    { tag: 'Chapter 02', title: '口口相传',
      text: '喝过的朋友开始转介绍，最早的订单都来自熟人，然后圈子越滚越大 — 一分钱广告都没投过。' },
    { tag: 'Chapter 03', title: '第一家店 — 从拉差达6到泰国商会大学',
      text: '从公寓走进拉差达6巷的真正店面，这里是 ChaChan 的起点。如今店铺已搬到泰国商会大学 (UTCC) 门前。' },
    { tag: 'Chapter 04', title: '第二家店 — 碧武里5巷',
      text: '距 BTS Phaya Thai 站步行几分钟，橙白色调的温馨小店，可以久坐，营业到深夜。' },
    { tag: 'Chapter 05', title: '第三家店 — 尚泰拉抛',
      text: '首次进驻大商场：尚泰拉抛 (Central Ladprao) 4楼 Plaza 区，让更多人喝到这杯最爱。' },
    { tag: 'Next Chapter', title: '先品质，后加盟',
      text: '下一步：先把品牌和每一杯口味的稳定性做扎实，再考虑开放加盟。' },
  ],
  menu: [
    { tag: 'Signature', name: '招牌泰式奶茶（浓）', price: '฿70', img: 'thaitea-signature',
      desc: '本店招牌。茶味浓郁香醇，甜度与奶香恰到好处 — 让人天天回购的那一杯。' },
    { tag: 'Must Try', name: '泰茶可可（浓）', price: '฿75', img: 'thaitea-cocoa',
      desc: '意想不到的组合：浓泰茶遇上香醇可可，粉丝口口相传的隐藏菜单。' },
    { tag: 'Healthy', name: '燕麦奶泰茶', price: '฿75', img: 'promo-plantmilk',
      desc: '不加炼乳、不加植脂末，只用燕麦奶，茶香十足。可选 0% 糖，也可换成杏仁奶。' },
    { tag: 'Classic', name: '茉莉奶茶', price: '฿65', img: 'jasmine-milktea',
      desc: '茉莉花香清晰，奶香柔滑，喜欢清爽口味的必点。' },
    { tag: 'Matcha', name: '抹茶拿铁', price: '฿80', img: 'matcha-latte',
      desc: '色泽浓绿、鲜味十足，另有 0% 糖纯抹茶可选。' },
    { tag: 'Frappe', name: '泰茶奥利奥冰沙', price: '฿85', img: 'thaitea-oreo',
      desc: '浓泰茶与奥利奥碎完美融合，绵密香甜，甜品控的最爱。' },
  ],
  menuNote: '还有 20 多款饮品 — 红茶、阿萨姆、柠檬茶、泰式咖啡、意式咖啡、冰沙，瓶装泰茶 ฿60 · 4杯套装 ฿265',
  branches: [
    { name: '泰国商会大学店 — UTCC', place: '泰国商会大学 (UTCC) 门前',
      desc: '第一家店，已从拉差达6搬到泰国商会大学 (UTCC) 门前：22/1 Soi Vibhavadi Rangsit 2, Din Daeng。可到店自取或叫外卖。',
      hours: '每天 09:00 – 24:00',
      links: [ { label: 'LINE MAN', brand: 'lineman', url: 'https://www.wongnai.com/delivery/businesses/2600063AD/order' }, { label: 'Grab', brand: 'grab', url: 'https://r.grab.com/g/6-20260724_232906_8B93ACCA579849F88D0DA56E757FCD6C_MEXMPS-3-C6CVT3LZRUW3C2' } ] },
    { name: '碧武里5巷店 — 近 BTS Phaya Thai', place: '近 BTS Phaya Thai',
      desc: '296/22 碧武里5巷，从 BTS Phaya Thai 步行几分钟，橙白色温馨小店，营业到深夜。',
      hours: '泰茶咖啡厅 · 营业到深夜',
      links: [ { label: 'LINE MAN', brand: 'lineman', url: 'https://www.wongnai.com/delivery/businesses/2769423Tj/order' }, { label: 'Grab', brand: 'grab', url: 'https://r.grab.com/g/6-20260724_232840_8B93ACCA579849F88D0DA56E757FCD6C_MEXMPS-3-C6MADE62JYUKFA' }, { label: 'Shopee', brand: 'shopee', url: 'https://shopee.co.th/universal-link/now-food/shop/10230606?deep_and_deferred=1&shareChannel=copy_link' } ] },
    { name: '尚泰拉抛店 — 4楼', place: '4楼 Plaza 区',
      desc: '进驻大商场的重要一步：4楼 Plaza 区（Gup Khao Gup Pla 餐厅对面），逛街累了来一杯。',
      hours: '每天 10:00 – 21:00',
      links: [ { label: 'LINE MAN', brand: 'lineman', url: 'https://www.wongnai.com/delivery/businesses/3394672Bz/order' }, { label: 'Grab', brand: 'grab', url: 'https://r.grab.com/g/6-20260724_232720_8B93ACCA579849F88D0DA56E757FCD6C_MEXMPS-3-C7MVGN6YLFX3AX' } ] },
  ],
},

};


/* ═══════════════════════════════════════════════════════════════
   📋 FULL_MENU — เมนูทั้งหมด (ใช้ในหน้า menu.html)
   ราคาและรูปใช้ร่วมกันทุกภาษา · ชื่อแยก th / en / zh
   img: ชื่อไฟล์ในโฟลเดอร์ img/drinks/ (ไม่ต้องใส่ .jpg) — เว้นว่างได้ถ้ายังไม่มีรูป
   ราคาตรวจสอบกับหน้าสั่ง LINE MAN แล้วเมื่อ 20 ก.ค. 2026
   ═══════════════════════════════════════════════════════════════ */
const FULL_MENU = [
  { cat: { th: 'ชาไทยซิกเนเจอร์', en: 'Signature Thai Tea', zh: '招牌泰式奶茶' }, items: [
    { img:'thaitea-signature', price:'฿70', th:'ชาไทยซิกเนเจอร์ (เข้มข้น)', en:'Signature Thai Tea (Strong)', zh:'招牌泰式奶茶（浓）' },
    { img:'thaitea-latte', price:'฿70', th:'ชาไทยลาเต้ (เข้มข้น)',      en:'Thai Tea Latte (Strong)',     zh:'泰茶拿铁（浓）' },
    { img:'thaitea-cocoa', price:'฿75', th:'ชาไทยโกโก้ (เข้มข้น)',      en:'Thai Tea Cocoa (Strong)',     zh:'泰茶可可（浓）' },
    { img:'promo-plantmilk', price:'฿75', th:'ชาไทยนมโอ๊ต',               en:'Oat Milk Thai Tea',           zh:'燕麦奶泰茶' },
    { img:'bottle', price:'฿60', th:'ชาไทยซิกเนเจอร์ แบบขวด',    en:'Bottled Signature Thai Tea',  zh:'瓶装招牌泰茶' },
    { img:'', price:'฿265', th:'ชาไทยซิกเนเจอร์ เซ็ต 4 แก้ว', en:'Signature Thai Tea — Set of 4', zh:'招牌泰茶 4杯套装' },
  ]},
  { cat: { th: 'ชา', en: 'Tea', zh: '茶饮' }, items: [
    { img:'jasmine-milktea', price:'฿65', th:'ชานมมะลิ',  en:'Jasmine Milk Tea', zh:'茉莉奶茶' },
    { img:'jasmine-cleartea', price:'฿60', th:'ชามะลิใส',   en:'Clear Jasmine Tea', zh:'茉莉清茶' },
    { img:'assam-milktea', price:'฿70', th:'ชานมอัสสัม', en:'Assam Milk Tea',    zh:'阿萨姆奶茶' },
    { img:'green-tea', price:'฿70', th:'ชาเขียวนม',  en:'Green Milk Tea',    zh:'绿茶拿铁' },
    { img:'black-tea', price:'฿55', th:'ชาดำ',       en:'Black Tea',         zh:'红茶' },
    { img:'lemon-tea', price:'฿65', th:'ชามะนาว',    en:'Lemon Tea',         zh:'柠檬茶' },
  ]},
  { cat: { th: 'มัทฉะ', en: 'Matcha', zh: '抹茶' }, items: [
    { img:'matcha-latte', price:'฿80', th:'มัทฉะลาเต้',              en:'Matcha Latte',            zh:'抹茶拿铁' },
    { img:'',     price:'฿75', th:'เพียวมัทฉะ น้ำตาล 0%',    en:'Pure Matcha, 0% Sugar',   zh:'纯抹茶 0% 糖' },
  ]},
  { cat: { th: 'กาแฟ', en: 'Coffee', zh: '咖啡' }, items: [
    { img:'coffee-thaitea', price:'฿85', th:'กาแฟไทยเย็น',   en:'Iced Thai Coffee', zh:'泰式冰咖啡' },
    { img:'mocha', price:'฿80', th:'ม็อคค่าเย็น',    en:'Iced Mocha',       zh:'冰摩卡' },
    { img:'espresso', price:'฿75', th:'เอสเพรสโซ่เย็น', en:'Iced Espresso',    zh:'冰意式浓缩' },
    { img:'cappuccino', price:'฿75', th:'คาปูชิโน่เย็น',  en:'Iced Cappuccino',  zh:'冰卡布奇诺' },
    { img:'americano', price:'฿70', th:'อเมริกาโน่เย็น', en:'Iced Americano',   zh:'冰美式' },
  ]},
  { cat: { th: 'ปั่น & โกโก้', en: 'Frappe & Cocoa', zh: '冰沙与可可' }, items: [
    { img:'thaitea-oreo', price:'฿85', th:'ชาไทยโอรีโอ้ปั่น',            en:'Thai Tea Oreo Frappe',      zh:'泰茶奥利奥冰沙' },
    { img:'oreo-frappe', price:'฿80', th:'นมสดโอรีโอ้ปั่น',             en:'Fresh Milk Oreo Frappe',    zh:'鲜奶奥利奥冰沙' },
    { img:'strawberry-yogurt', price:'฿80', th:'สมูทตี้สตรอว์เบอร์รีโยเกิร์ต', en:'Strawberry Yogurt Smoothie', zh:'草莓酸奶冰沙' },
    { img:'cocoa', price:'฿75', th:'โกโก้ (เข้มข้น)',             en:'Cocoa (Strong)',            zh:'可可（浓）' },
  ]},
];


/* ═══════════════════════════════════════════════════════════════
   🖼️ GALLERY — แถบรูปเลื่อนอัตโนมัติในหน้าแรก
   ใส่/เอาออกได้ตามใจ ใช้ชื่อไฟล์ในโฟลเดอร์ img/drinks/ (ไม่ต้องใส่ .jpg)
   ═══════════════════════════════════════════════════════════════ */
const GALLERY = [
  'thaitea-latte', 'promo-plantmilk', 'pink-milk', 'honey-lemon-greentea',
  'camellia-cleartea', 'osmanthus-milktea', 'chrysanthemum-milktea', 'dahongpao-milktea',
  'strawberry-yogurt', 'oreo-frappe', 'mocha', 'fresh-milk',
];
