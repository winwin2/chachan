# 🚀 สถานะการ deploy — ChaChan

> อัปเดต 24 ก.ค. 2026

## ✅ ทำเสร็จแล้ว
- **โค้ดขึ้น GitHub** → https://github.com/winwin2/chachan (repo: winwin2/chachan)
- **Deploy บน Vercel** → เชื่อม GitHub อัตโนมัติแล้ว (push ทีไร เว็บอัปเดตเอง)
- **เว็บออนไลน์แล้ว** (URL ชั่วคราวของ Vercel):
  https://chachan-kuimuc78q-winwin2-4225s-projects.vercel.app
- ทดสอบครบทุกหน้า (ไทย/EN/จีน + เมนู + รูป + sitemap) ตอบ 200 ทั้งหมด
- เพิ่มโดเมน `chachan.in.th` + `www.chachan.in.th` เข้าโปรเจกต์ Vercel แล้ว

## ⚠️ เหลืออีกขั้นเดียว: ตั้ง DNS ที่ Z.com (คุณต้องทำเอง)

โดเมน chachan.in.th จดที่ **Z.com** — Claude เข้า console ไม่ได้ ต้องล็อกอินตั้งเอง

### ขั้นตอน (ใช้เวลา ~5 นาที + รอ DNS 5 นาที–2 ชม.)
1. เข้า [console.cloud.z.com](https://console.cloud.z.com) ล็อกอิน
2. ไปที่ **DNS** ของโดเมน chachan.in.th
3. เพิ่ม/แก้ 2 record นี้:

| Type | Host/Name | Value | หมายเหตุ |
|---|---|---|---|
| **A** | `@` (หรือเว้นว่าง = โดเมนหลัก) | `76.76.21.21` | ชี้ chachan.in.th → Vercel |
| **CNAME** | `www` | `cname.vercel-dns.com` | ชี้ www.chachan.in.th → Vercel |

4. เซฟ แล้วรอ DNS อัปเดต (Z.com มักไว ~5–30 นาที)
5. เช็กว่าใช้ได้: เปิด https://chachan.in.th — ควรเห็นเว็บ + มีกุญแจ HTTPS (Vercel ออก SSL ให้ฟรีอัตโนมัติหลัง DNS ชี้ถูก)

> ถ้า Z.com มีช่อง TTL ให้ใส่ 3600 (หรือค่า default) · ถ้ามี A record เก่าชี้ที่อื่นอยู่ ให้ลบทิ้งก่อน

### เสร็จแล้วบอก Claude
พอตั้ง DNS เสร็จ บอกผมว่า "ตั้ง DNS แล้ว" เดี๋ยวผมเช็กให้ว่าชี้ถูกและ SSL ขึ้นเรียบร้อย

## 📋 หลัง chachan.in.th ใช้งานได้ (ทำต่อทันที)
- [ ] Google Search Console → submit `https://chachan.in.th/sitemap.xml`
- [ ] Google Business Profile 3 สาขา → ใส่ลิงก์เว็บ
- [ ] อัปเดตลิงก์เว็บใน IG/FB/TikTok bio
- (รายละเอียดใน LAUNCH-CHECKLIST.md + MARKETING-SEO.md)

## 🔄 วิธีอัปเดตเว็บหลังจากนี้
แก้ไฟล์ในเครื่อง → บอก Claude ว่า "push ขึ้นเว็บ" (หรือรัน `git add -A && git commit -m "..." && git push`)
Vercel จะ build + deploy ให้อัตโนมัติภายใน ~30 วินาที ไม่ต้องทำอะไรเพิ่ม
