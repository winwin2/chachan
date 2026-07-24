# ✅ เช็กลิสต์วันเปิดเว็บ ChaChan

> ทำตามลำดับนี้ในวัน deploy — ข้อ 1-4 คือวันแรก, ข้อ 5-7 ภายในสัปดาห์แรก

## ⚠️ ก่อนอื่น: เรื่องโดเมน
ทุกไฟล์ตอนนี้ใช้โดเมนตัวอย่าง `chachan.in.th` (ใน index.html, en/, zh/, sitemap.xml, robots.txt)
**ถ้าโดเมนจริงเป็นชื่ออื่น** → บอก Claude ว่า "เปลี่ยนโดเมนเป็น xxx" เดี๋ยวแก้ให้ครบทุกไฟล์ทีเดียว

## วันเปิดตัว
1. **ซื้อโดเมน** (Namecheap / GoDaddy / z.com — ~350-600 บาท/ปี)
2. **Deploy**
   - ง่ายสุด: [app.netlify.com/drop](https://app.netlify.com/drop) ลากทั้งโฟลเดอร์นี้ไปวาง (ยกเว้นไม่จำเป็นต้องลาก: versions/, ไฟล์ .md)
   - ยั่งยืนกว่า (แนะนำ): push ขึ้น GitHub → เชื่อม Netlify/Vercel → แก้เว็บแล้ว push = อัปเดตอัตโนมัติ (ให้ Claude ช่วย setup ได้)
3. **เชื่อมโดเมน** — ใน Netlify: Site settings → Domain management → เพิ่มโดเมน แล้วตั้ง DNS ตามที่บอก (รอ 5 นาที - 1 ชม.)
4. **ทดสอบ 3 ภาษา** — เปิด `/`, `/en/`, `/zh/` บนมือถือ + คอม กดปุ่มสลับภาษา TH/EN/中文 ที่มุมขวาบน

## สัปดาห์แรก (สำคัญต่อ SEO มาก)
5. **Google Search Console** — [search.google.com/search-console](https://search.google.com/search-console)
   - ยืนยันความเป็นเจ้าของโดเมน → Submit sitemap: `https://โดเมนจริง/sitemap.xml`
6. **Google Business Profile ทั้ง 3 สาขา** — [business.google.com](https://business.google.com)
   - ใส่ลิงก์เว็บใหม่ในทุกโปรไฟล์ (ช่วยทั้ง SEO เว็บและอันดับใน Maps)
7. **อัปเดตลิงก์ในโซเชียล** — Instagram bio, Facebook page, TikTok bio → ใส่ลิงก์เว็บ

## สิ่งที่เตรียมไว้ให้แล้วในโค้ด
- ✅ 3 ภาษา: ไทย `/` · อังกฤษ `/en/` · จีน `/zh/` (แยก URL = Google index แยกภาษาได้)
- ✅ ปุ่มสลับภาษาที่ nav ทุกหน้า
- ✅ hreflang tags — บอก Google ว่าหน้าไหนภาษาอะไร ป้องกันถูกมองว่าเนื้อหาซ้ำ
- ✅ sitemap.xml + robots.txt
- ✅ Meta description + keywords แยกภาษา (ไทยเน้น "ชาไทย+ย่าน", EN เน้น "Thai tea Bangkok", จีนเน้น "泰式奶茶 曼谷")
- ✅ Structured Data (Schema.org) — ข้อมูลร้าน 3 สาขาให้ Google แสดงการ์ดร้าน
- ✅ Open Graph — แชร์ลิงก์สวยทุกแพลตฟอร์ม
- ✅ คอนเทนต์ (เมนู/สาขา/ไทม์ไลน์) แก้ที่ `content.js` ไฟล์เดียว อัปเดตทั้ง 3 ภาษา

## หลังจากนั้น (ดู MARKETING-SEO.md ประกอบ)
- ตั้ง QR รีวิว Google Maps ที่ร้าน
- เริ่มลง TikTok + Xiaohongshu ตามแผน 30 วัน
- เดือนที่ 2-3: เพิ่มหน้าบทความ (บล็อก) + Decap CMS ถ้าอยากมีหน้า admin เขียนบทความเอง
