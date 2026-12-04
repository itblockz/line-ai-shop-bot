# LINE AI Shop Bot

บอทตอบลูกค้าร้านค้าบน LINE ตลอด 24 ชม. จากข้อมูลใน Google Sheets (เดโม: ItBlockz Café Demo)

[English](README.md) · [คลิปเดโม](docs/demo.mp4)

## ความคืบหน้า
- [x] ขั้น 1: รับข้อความจาก LINE (webhook) และตอบกลับ (echo)
- [x] ขั้น 2: deploy (Vercel แล้วย้ายไป Cloudflare Workers)
- [x] ขั้น 3: ตอบจากข้อมูลร้านด้วย LLM (Gemini)
- [ ] ขั้น 4: ส่งต่อให้แอดมิน
- [x] ขั้น 5: ทำพอร์ต (Rich Menu, คลิปเดโม)
- [ ] ขั้น 6: Production checklist

## Stack
TypeScript · @line/bot-sdk · Gemini API · Google Sheets · Vercel หรือ Cloudflare Workers · Vitest

## โครงสร้าง
```
src/handler.ts   หัวใจของบอท ใช้ร่วมกันทุกโฮสต์
api/webhook.ts   ทางเข้าบน Vercel (POST /api/webhook)
src/worker.ts    ทางเข้าบน Cloudflare Workers (POST /api/webhook)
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

## Deploy บน Cloudflare Workers (ฟรี ใช้เชิงพาณิชย์ได้)
1. Cloudflare dashboard > Workers & Pages > Create > Import a repository > เลือก repo นี้
2. Deploy command: `npx wrangler deploy` (ค่าเริ่มต้น)
3. แก้ `SHOP_NAME` และ `SHEET_ID` ใน `wrangler.jsonc`
4. ตั้ง Secrets: `LINE_CHANNEL_SECRET`, `LINE_CHANNEL_ACCESS_TOKEN`, `GEMINI_API_KEY`
5. ใส่ Webhook URL ใน LINE: `https://<ชื่อ worker>.<subdomain>.workers.dev/api/webhook`
