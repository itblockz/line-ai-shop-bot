# LINE AI Shop Bot

บอทตอบลูกค้าร้านค้าบน LINE ตลอด 24 ชม. จากข้อมูลใน Google Sheets (เดโม: ItBlockz Café Demo)

## ความคืบหน้า
- [x] ขั้น 1: รับข้อความจาก LINE (webhook) และตอบกลับ (echo)
- [x] ขั้น 2: deploy ขึ้น Vercel
- [x] ขั้น 3: ตอบจากข้อมูลร้านด้วย LLM (Gemini)
- [ ] ขั้น 4: ส่งต่อให้แอดมิน
- [ ] ขั้น 5: ทำพอร์ต (Rich Menu, คลิปเดโม)
- [ ] ขั้น 6: Production checklist

## Stack
TypeScript · @line/bot-sdk · Gemini API · Google Sheets · Vercel Functions · Vitest

## โครงสร้าง
```
api/webhook.ts   จุดที่ LINE ยิงข้อความเข้ามา (POST /api/webhook)
src/line.ts      ตรวจ signature, ดึงคำถาม, ห่อคำตอบ
src/sheet.ts     อ่านข้อมูลร้านจาก Google Sheets
src/prompt.ts    ประกอบคำสั่งให้ AI
src/gemini.ts    เรียก Gemini API
src/retry.ts     ลองใหม่อัตโนมัติเมื่อพังชั่วคราว
test/            unit test
```

## รันบนเครื่อง
```bash
npm install
cp .env.example .env   # ใส่คีย์ LINE
npm test
```
