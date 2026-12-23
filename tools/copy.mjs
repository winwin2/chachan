// Words of the site in three languages. Prices, menu descriptions, the full menu and the branches live in ../content.js; everything else is here.
// After a change run:  node tools/pages.mjs preview   (writes film/…)   or   node tools/pages.mjs live   (writes the real pages)
export const LANGS = { th: { dir: "", code: "TH", locale: "th_TH" }, en: { dir: "en/", code: "EN", locale: "en_US" }, zh: { dir: "zh/", code: "中文", locale: "zh_CN" } };
export const IDS = ["thai-tea", "cocoa", "oat-milk", "jasmine", "matcha", "oreo"]; // same order as CONTENT_ALL.*.menu

export const UI = {
  th: { menu: "เมนู", branches: "สาขา", more: "ดูส่วนผสมในแก้ว", price: "ราคาเดลิเวอรี", order: (x) => `สั่ง ${x}`, next: "แก้วต่อไป", all: "เมนูทั้งหมด", pick: "เลือกเครื่องดื่ม", inside: "ส่วนผสมในแก้ว", where: "สาขาและช่องทางสั่ง", home: "ชาฉัน หน้าแรก", nav: "เมนูหลัก", lang: "ภาษา", groups: "หมวดเมนู", shown: "ในภาพ", cup: (n) => `${n} กับส่วนผสมบนเคาน์เตอร์`, reel: "เคาน์เตอร์ชงชาไทย ใบชา แก้วชิม และแก้วชาฉัน" },
  en: { menu: "Menu", branches: "Branches", more: "See what’s inside", price: "delivery price", order: (x) => `Order on ${x}`, next: "Next cup", all: "Full menu", pick: "Choose a drink", inside: "What’s in the cup", where: "Branches and ordering", home: "ChaChan home", nav: "Main", lang: "Language", groups: "Menu sections", shown: "Pictured", cup: (n) => `${n} with its ingredients on the counter`, reel: "Thai tea counter with tea leaves, tasting glasses and a ChaChan cup" },
  zh: { menu: "菜单", branches: "门店", more: "看看杯里有什么", price: "外卖价", order: (x) => `${x} 下单`, next: "下一杯", all: "完整菜单", pick: "选择饮品", inside: "杯中原料", where: "门店与下单", home: "ChaChan 首页", nav: "主导航", lang: "语言", groups: "菜单分类", shown: "图中", cup: (n) => `${n}与吧台上的原料`, reel: "泰茶吧台、茶叶、试喝杯和一杯 ChaChan" },
};

export const NAMES = {
  th: ["ชาไทยเข้มข้น", "ชาไทยโกโก้", "ชาไทยนมโอ๊ต", "ชานมมะลิ", "มัทฉะลาเต้", "ชาไทยโอรีโอ้ปั่น"],
  en: ["Signature Thai Tea", "Thai Tea Cocoa", "Oat Milk Thai Tea", "Jasmine Milk Tea", "Matcha Latte", "Thai Tea Oreo Frappe"],
  zh: ["招牌泰式奶茶", "泰茶可可", "燕麦奶泰茶", "茉莉奶茶", "抹茶拿铁", "泰茶奥利奥冰沙"],
};

/* the film: [frame, heading, text, css class]. {n} and {score} are the review count and rating from content.js; | marks a line break */
export const HOME = {
  th: { title: "ชาฉัน ChaChan | ร้านชาไทยเข้มข้น หอการค้า พญาไท เซ็นทรัลลาดพร้าว", desc: "ชาฉัน ChaChan ร้านชาไทยเข้มข้นจากห้องคอนโดที่รัชดา 6 วันนี้มี 3 สาขาในกรุงเทพฯ หอการค้า เพชรบุรี 5 และเซ็นทรัลลาดพร้าว สั่งผ่าน LINE MAN และ Grab ได้",
    beats: [[0, "ชาไทยที่ลอง|จนใช่", "ร้านชาไทยเข้มข้นที่เริ่มจากห้องคอนโดในรัชดา 6 วันนี้มี 3 สาขาในกรุงเทพฯ", "hero"], [32, "ห้องคอนโดเล็ก ๆ ปี 2023", "เจ้าของร้านอายุ 19 เริ่มหัดชงชาไทยที่รัชดา 6 ตอนนั้นยังไม่ได้ขายใคร"], [56, "จางไป", "ชงเอง ชิมเอง แล้วลองใหม่"], [76, "เข้มไป", "แบ่งให้เพื่อนกับคนใกล้ตัวช่วยชิม แล้วกลับมาปรับสูตรอีกรอบ"], [98, "ใช่เลย", "เพื่อนที่ได้ชิมเริ่มบอกต่อ ออเดอร์แรก ๆ มาจากคนรู้จัก"], [140, "น้ำแข็ง", "เย็นถึงก้นแก้ว ในเมืองที่ร้อนทั้งปี", "warm"], [162, "นม", "เปลี่ยนเป็นนมโอ๊ตหรือนมอัลมอนด์ได้ สูตรนมโอ๊ตไม่มีนมข้นและไม่มีครีมเทียม", "warm"], [184, "ชา", "รสเข้มแต่ไม่หวานแหลม เลือกระดับความหวานได้ ลงไปถึงน้ำตาล 0%", "warm"], [216, "ฟองนม", "ชั้นบนสุดที่จิบแรกเจอ", "high"], [246, "{n} รีวิว", "คะแนนเฉลี่ย {score} ดาวจากลูกค้า ร้านโตมาด้วยการบอกต่อกัน"]],
    next: "เป้าหมายต่อไปคือทำให้ทุกแก้วรสนิ่งเหมือนกันก่อน แล้วค่อยคิดเรื่องแฟรนไชส์" },
  en: { title: "ChaChan | Strong Thai tea in Bangkok: UTCC, Phaya Thai, Central Ladprao", desc: "ChaChan is a Thai tea shop that began in a condo room on Ratchada 6 and now has 3 branches in Bangkok: UTCC, Phetchaburi 5 and Central Ladprao. Order on LINE MAN or Grab.",
    beats: [[0, "Tasted until|it was right", "A strong Thai tea shop that began in a condo room on Ratchada 6, now with 3 branches in Bangkok.", "hero"], [32, "A small condo room, 2023", "The owner was 19 and learning to brew Thai tea on Ratchada 6. Nothing was for sale yet."], [56, "Too weak", "Brewed it, tasted it, tried again."], [76, "Too strong", "Friends and people close by had a taste. Then back to the recipe."], [98, "That’s it", "Friends who had tasted it told others. The first orders came from people we knew."], [140, "Ice", "Cold to the bottom of the cup, in a city that is hot all year.", "warm"], [162, "Milk", "Swap in oat or almond milk. The oat version has no condensed milk and no creamer.", "warm"], [184, "Tea", "Strong, without a sharp sweetness. Choose your sugar level, down to 0%.", "warm"], [216, "Foam", "The first thing you meet when you sip.", "high"], [246, "{n} reviews", "{score} stars on average from customers. The shop grew by word of mouth."]],
    next: "Next, every cup has to taste the same, every time. Franchising can wait until then." },
  zh: { title: "ChaChan 泰式奶茶 | 曼谷浓泰茶：UTCC、Phaya Thai、尚泰拉抛", desc: "ChaChan 是一家浓泰茶店，从 Ratchada 6 的一间公寓起步，如今在曼谷有 3 家门店：泰国商会大学 (UTCC)、碧武里5巷和尚泰拉抛。可用 LINE MAN 或 Grab 下单。",
    beats: [[0, "一杯一杯|试出来的泰茶", "从 Ratchada 6 的一间公寓开始的浓泰茶店，如今在曼谷有 3 家门店。", "hero"], [32, "2023年，|一间小公寓", "19 岁的店主在 Ratchada 6 开始学泡泰茶，那时还没开始卖。"], [56, "太淡", "自己泡，自己尝，再来一次。"], [76, "太浓", "请朋友和身边的人试喝，再回头改配方。"], [98, "就是它", "喝过的朋友开始介绍给别人，最早的订单都来自熟人。"], [140, "冰", "在全年都热的城市里，一直冰到杯底。", "warm"], [162, "奶", "可以换成燕麦奶或杏仁奶。燕麦奶款不加炼乳，也不加植脂末。", "warm"], [184, "茶", "茶味浓，但不会甜得发腻。甜度可选，最低 0% 糖。", "warm"], [216, "奶泡", "第一口最先碰到的一层。", "high"], [246, "{n} 条评价", "顾客平均给出 {score} 星。这家店是靠口口相传做起来的。"]],
    next: "接下来先让每一杯味道都稳定，之后再考虑加盟。" },
};

/* drink pages, one line per stop: all = everything in the air, a = first close-up, b = the ribbon, c = third stop, step = its name in the strip, end = beside the price */
export const DRINKS = {
  th: [
    { all: ["ใบชา นม น้ำแข็ง", "ของสามอย่างที่ต้องเข้ากันให้พอดีในแก้วเดียว"], a: ["ใบชาไทย", "รสเข้มแต่ไม่หวานแหลม สูตรที่ชงซ้ำแล้วซ้ำอีกจนใช่"], b: ["นม", "ทำให้ชาเข้มนุ่มลง เปลี่ยนเป็นนมโอ๊ตหรือนมอัลมอนด์ได้"], c: ["ฟองนม", "ชั้นบนสุดที่จิบแรกเจอ"], end: "เลือกระดับความหวานได้ ลงไปถึงน้ำตาล 0%" },
    { all: ["โกโก้เจอชาไทย", "สองรสเข้มที่ไม่น่าเข้ากัน แต่ลงตัวในแก้วเดียว"], a: ["โกโก้", "หอมขม ช่วยตัดความหวานของชาไทย"], b: ["ชาไทย", "ชาไทยเข้ม ๆ เป็นตัวยืน ให้โกโก้ลอยอยู่ข้างบน"], c: ["สองชั้น", "จิบทีละชั้นก็ได้ หรือคนให้เข้ากันก่อนดื่ม"], end: "เมนูลับที่แฟนคลับบอกต่อ" },
    { all: ["ข้าวโอ๊ตกับชาไทย", "ไม่มีนมข้น ไม่มีครีมเทียม"], a: ["ข้าวโอ๊ต", "หวานอ่อน ๆ หอมธัญพืช เข้ากับกลิ่นชาไทยพอดี"], b: ["นมโอ๊ต", "ใช้นมโอ๊ตล้วน กลิ่นชาจึงมาเต็ม ๆ"], c: ["หวาน 0%", "เลือกน้ำตาล 0% ได้ หรือจะเปลี่ยนเป็นนมอัลมอนด์ก็ได้"], step: "ความหวาน", end: "ทางเลือกของคนที่ไม่ดื่มนมข้น" },
    { all: ["ดอกมะลิ ใบชา นม", "แก้วที่กลิ่นมาถึงก่อนรส"], a: ["ดอกมะลิ", "กลิ่นมะลิชัดเจนตั้งแต่ยังไม่ทันจิบ"], b: ["นม", "เนียนนุ่ม ทำให้ชามะลิละมุนขึ้นอีก"], c: ["สายซอฟต์", "เบากว่าชาไทย สำหรับวันที่อยากได้ชานมหอม ๆ"], end: "สายซอฟต์ต้องลอง" },
    { all: ["มัทฉะ นม น้ำแข็ง", "แก้วของสายเขียวโดยเฉพาะ"], a: ["ผงมัทฉะ", "สีเขียวเข้ม รสอูมามิชัด"], b: ["นม", "นมอยู่ล่าง มัทฉะอยู่บน แล้วค่อย ๆ ไหลเข้าหากัน"], c: ["ไม่หวานก็มี", "อยากได้มัทฉะล้วน มีเพียวมัทฉะ น้ำตาล 0%"], step: "น้ำตาล 0%", end: "รสอูมามิชัด สำหรับสายเขียว" },
    { all: ["โอรีโอ้ปั่นกับชาไทย", "ชาไทยเข้มข้นกับคุกกี้กรุบ ๆ"], a: ["โอรีโอ้", "ปั่นรวมกับชา แต่ยังเหลือความกรุบให้เคี้ยว"], b: ["ชาไทย", "เข้มพอให้รสชายังชัด ไม่จมหายไปกับคุกกี้"], c: ["ปั่นเนียน", "เนื้อแน่น หวานมันเต็มคำ"], end: "แก้วโปรดของสายของหวาน" },
  ],
  en: [
    { all: ["Tea, milk, ice", "Three things that have to meet in the right amounts."], a: ["Tea leaves", "Strong, without a sharp sweetness. Brewed over and over until the recipe was right."], b: ["Milk", "Softens the strong tea. Swap in oat or almond milk if you like."], c: ["Foam", "The first thing you meet when you sip."], end: "Choose your sugar level, down to 0%." },
    { all: ["Cocoa meets Thai tea", "Two strong flavors that should not get along, and do."], a: ["Cocoa", "Fragrant and bitter. It cuts through the sweetness of the tea."], b: ["Thai tea", "Strong tea holds the bottom, and the cocoa floats on top."], c: ["Two layers", "Sip them one at a time, or stir before you drink."], end: "The secret menu item fans tell each other about." },
    { all: ["Oats and Thai tea", "No condensed milk, no creamer."], a: ["Oats", "Lightly sweet, with a grain aroma that suits Thai tea."], b: ["Oat milk", "Only oat milk goes in, so the tea comes through in full."], c: ["0% sugar", "Choose 0% sugar, or swap to almond milk."], step: "Sweetness", end: "For people who skip condensed milk." },
    { all: ["Jasmine, tea, milk", "The scent reaches you before the taste."], a: ["Jasmine", "A clear jasmine aroma, even before the first sip."], b: ["Milk", "Smooth, and it makes the jasmine tea softer still."], c: ["Soft", "Lighter than Thai tea, for days you want a fragrant milk tea."], end: "For those who like it soft and fragrant." },
    { all: ["Matcha, milk, ice", "Made for the green tea crowd."], a: ["Matcha", "Deep green powder with a clear umami note."], b: ["Milk", "Milk below, matcha on top, then they slowly run together."], c: ["No sugar", "For matcha on its own, there is Pure Matcha with 0% sugar."], step: "0% sugar", end: "Clear umami, for green tea people." },
    { all: ["Oreo and Thai tea", "Strong Thai tea with crunchy cookies."], a: ["Oreo", "Blended into the tea, with some crunch left to chew."], b: ["Thai tea", "Strong enough that the tea is not lost under the cookies."], c: ["Blended", "Thick, sweet and creamy."], end: "The dessert lover’s favorite." },
  ],
  zh: [
    { all: ["茶、奶、冰", "三样东西，比例要刚刚好。"], a: ["泰茶茶叶", "茶味浓，但不会甜得发腻。配方反复泡了很多次才定下来。"], b: ["奶", "让浓茶变得柔和，可换成燕麦奶或杏仁奶。"], c: ["奶泡", "第一口最先碰到的一层。"], end: "甜度可选，最低 0% 糖。" },
    { all: ["可可遇上泰茶", "两种浓味，没想到这么合。"], a: ["可可", "香里带苦，中和泰茶的甜。"], b: ["泰茶", "浓泰茶打底，可可浮在上面。"], c: ["两层", "可以一层一层喝，也可以搅匀再喝。"], end: "粉丝口口相传的隐藏菜单。" },
    { all: ["燕麦与泰茶", "不加炼乳，不加植脂末。"], a: ["燕麦", "淡淡的甜和谷物香，和泰茶很合。"], b: ["燕麦奶", "只用燕麦奶，茶香更完整。"], c: ["0% 糖", "可选 0% 糖，也可换成杏仁奶。"], step: "甜度", end: "适合不喝炼乳的人。" },
    { all: ["茉莉、茶、奶", "香气比味道先到。"], a: ["茉莉花", "还没喝，就闻到清晰的茉莉香。"], b: ["奶", "细滑，让茉莉茶更柔和。"], c: ["清爽", "比泰茶清淡，适合想喝香奶茶的日子。"], end: "喜欢清爽口味的可以试试。" },
    { all: ["抹茶、奶、冰", "专为抹茶控准备。"], a: ["抹茶粉", "颜色浓绿，鲜味清晰。"], b: ["奶", "奶在下，抹茶在上，慢慢融在一起。"], c: ["也有无糖", "想喝纯抹茶，可以点 0% 糖的纯抹茶。"], step: "0% 糖", end: "鲜味清晰，抹茶控会喜欢。" },
    { all: ["奥利奥与泰茶", "浓泰茶加上脆脆的饼干。"], a: ["奥利奥", "和茶一起打，还留着一点脆。"], b: ["泰茶", "够浓，茶味不会被饼干盖住。"], c: ["绵密", "口感扎实，又甜又香。"], end: "甜品控的最爱。" },
  ],
};
export const STEP_HIGH = ["oreo"]; // third stop: words go to the top, because cookies hang in the middle

/* full menu page. show = which picture (0–5 = the recommended drinks, 6 = iced Thai coffee) stands behind each section of FULL_MENU */
export const MENU = {
  show: [0, 3, 4, 6, 5],
  th: { title: "เมนูทั้งหมด | ชาฉัน ChaChan", desc: "เมนูเครื่องดื่มทั้งหมดของชาฉัน ChaChan พร้อมราคาเดลิเวอรี ชาไทย ชานมโอ๊ต มัทฉะ กาแฟ และเมนูปั่น", h: "ทุกแก้วของชาฉัน", p: "ปรับความหวานได้ และเปลี่ยนเป็นนมโอ๊ตหรือนมอัลมอนด์ได้ทุกเมนู", note: "ราคาเดลิเวอรี อาจเปลี่ยนได้ เช็กที่ร้านหรือในแอปอีกครั้ง" },
  en: { title: "Full menu | ChaChan Thai Tea", desc: "Every drink at ChaChan with delivery prices: Thai tea, oat milk Thai tea, matcha, coffee and frappes.", h: "Every cup at ChaChan", p: "Sweetness is adjustable, and any drink can be made with oat or almond milk.", note: "Delivery prices. They may change, so check in store or in the app." },
  zh: { title: "完整菜单 | ChaChan 泰式奶茶", desc: "ChaChan 全部饮品与外卖价：泰茶、燕麦奶泰茶、抹茶、咖啡与冰沙。", h: "ChaChan 的每一杯", p: "甜度可调，任何饮品都能换成燕麦奶或杏仁奶。", note: "以上为外卖价，可能调整，请以门店或外卖平台为准。" },
};

/* facts for search engines (Google business card in search results) */
const at = (streetAddress, extra = {}) => ({ "@type": "PostalAddress", streetAddress, addressLocality: "กรุงเทพมหานคร", ...extra, addressCountry: "TH" }), cafe = { "@type": "CafeOrCoffeeShop" };
export const SHOP = {
  servesCuisine: "Thai tea, ชาไทย", priceRange: "฿55-฿85", email: "Chachanthaitea@gmail.com", telephone: "+66959576293",
  sameAs: ["https://www.instagram.com/chachan.tea/", "https://www.facebook.com/p/ChaChan-%E0%B8%8A%E0%B8%B2%E0%B8%89%E0%B8%B1%E0%B8%99-61570382739635/"],
  department: [
    { ...cafe, name: "ChaChan ชาฉัน สาขาหอการค้า", address: at("22/1 ซอยวิภาวดีรังสิต 2 แขวงรัชดาภิเษก เขตดินแดง", { postalCode: "10400" }), openingHours: "Mo-Su 09:00-23:59" },
    { ...cafe, name: "ChaChan ชาฉัน สาขาเพชรบุรี 5", address: at("296/22 ซอยเพชรบุรี 5") },
    { ...cafe, name: "ChaChan ชาฉัน สาขาเซ็นทรัลลาดพร้าว", address: at("เซ็นทรัลลาดพร้าว ชั้น 4 โซนพลาซ่า, 1693 ถนนพหลโยธิน จตุจักร"), openingHours: "Mo-Su 10:00-21:00" },
  ],
};
