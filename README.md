# LINE AI Shop Bot

An AI assistant that answers a shop's customers on LINE, 24/7, using only the shop's own data from a Google Sheet. The owner edits the sheet; the bot picks up the change within a minute. No code changes, no monthly server bill.

[ภาษาไทย](README.th.md)

<p align="center">
  <img src="docs/demo.gif" alt="Demo: customer taps the rich menu, asks prices, owner edits the sheet, bot answers with the new price" width="300">
  <br>
  <a href="docs/demo.mp4">Watch the full demo video (50s)</a>
</p>

Demo shop: **ItBlockz Café Demo** (a fictional café).

## What it does

- **Answers from the shop's data only.** Menu, prices, opening hours, location, promotions. If the answer isn't in the sheet, the bot says an admin will follow up instead of making something up.
- **Gets the details right.** Adds up extras ("oat milk latte: 90 baht, 75 + 15"), knows that cappuccino is hot only, and that the shop is closed on Wednesdays.
- **Owner-editable.** All shop data lives in one Google Sheet. Change a price and the bot uses it within a minute.
- **Rich menu.** Six buttons for the most common questions.
- **Feels responsive.** Shows LINE's typing indicator while the answer is being prepared.
- **Resilient.** Retries once when the AI provider is busy, and falls back to a polite hand-off message if it still can't answer, so a customer never gets silence.

<p align="center"><img src="docs/richmenu.jpg" alt="Rich menu with six buttons" width="420"></p>

## How it works

```mermaid
sequenceDiagram
    participant C as Customer (LINE)
    participant L as LINE Platform
    participant W as Bot (Cloudflare Worker)
    participant S as Google Sheet
    participant G as Gemini

    C->>L: "How much is an oat milk latte?"
    L->>W: Webhook (signed)
    W->>W: Verify signature
    W-->>L: 200 OK (immediately)
    W->>L: Show typing indicator
    W->>S: Load shop data (cached 1 min)
    W->>G: Rules + shop data + question
    G-->>W: "90 baht (75 + 15)"
    W->>L: Reply
    L->>C: Answer
```

Design notes:

- **Acknowledge first, work second.** LINE gives a webhook 2 seconds to respond, and an AI answer often takes longer. The Worker returns `200` right away and finishes the reply in the background with `ctx.waitUntil()`. Without this, slow answers were silently dropped.
- **Signature check on the raw body.** Every request is verified with HMAC-SHA256 before anything else runs.
- **Whole sheet in the prompt.** A small shop's data fits easily, so there's no vector search to maintain. The fixed rules and shop data sit at the start of the prompt and the question at the end, which lets the provider's prompt caching kick in as the data grows.
- **Grounded prompt.** The system prompt limits answers to the sheet, gives one exact hand-off sentence, and tells the model to ignore customers who try to change its rules.
- **Retries only when they can help.** `429`, `500`, `503` and timeouts are retried once. `400`/`403` (bad request, bad key) are not, since retrying can't fix them.
- **Host-independent core.** All logic lives in `src/handler.ts`. Cloudflare and Vercel each get a three-line entry point.

## Cost

| Part | Cost for a typical small shop |
|---|---|
| Hosting (Cloudflare Workers free plan) | Free, commercial use allowed. 100,000 requests/day. Measured CPU time: ~0.3 ms per message (limit 10 ms). |
| AI (Gemini 3.5 Flash-Lite) | Free tier for testing. Use the paid tier for real customers (free-tier data may be used by Google). |
| LINE Messaging API | Replies don't count against the message quota. |
| Google Sheets | Free. |

## Stack

TypeScript · LINE Messaging API (`@line/bot-sdk`) · Gemini API · Google Sheets · Cloudflare Workers (or Vercel) · Vitest

## Project structure

```
src/handler.ts   Core: verify, acknowledge, answer, reply (shared by all hosts)
src/worker.ts    Cloudflare Workers entry point
api/webhook.ts   Vercel entry point
src/line.ts      Signature check, extracting questions, building replies
src/sheet.ts     Load and parse the Google Sheet (CSV), 1-minute cache
src/prompt.ts    System prompt and hand-off message
src/gemini.ts    Gemini API call with timeout
src/retry.ts     Retry only on temporary errors
test/            Unit tests
```

## Setup

### 1. Shop data

Create a Google Sheet with these columns and share it as **Anyone with the link: Viewer**:

| หมวด (category) | ชื่อ (name) | ราคา (price) | รายละเอียด (details) |
|---|---|---|---|
| กาแฟ | ลาเต้ | 75 | ร้อน/เย็น, oat milk +15 |
| ข้อมูลร้าน | เวลาเปิด-ปิด | | 07:30–18:00, closed Wednesdays |

The sheet ID is the part of the URL between `/d/` and `/edit`.

### 2. LINE

In the LINE Developers console, create a Messaging API channel. Note the **Channel secret** (Basic settings) and issue a **Channel access token** (Messaging API tab). In LINE Official Account Manager, turn off auto-reply and turn on webhooks.

### 3. Gemini

Create an API key at [Google AI Studio](https://aistudio.google.com).

### 4. Deploy to Cloudflare Workers

1. Cloudflare dashboard → Workers & Pages → Create → Import a repository → this repo.
2. Edit `SHOP_NAME` and `SHEET_ID` in `wrangler.jsonc`.
3. Add these as **Secrets**: `LINE_CHANNEL_SECRET`, `LINE_CHANNEL_ACCESS_TOKEN`, `GEMINI_API_KEY`.
4. In the LINE console, set the webhook URL to `https://<worker>.<subdomain>.workers.dev/api/webhook` and press **Verify**.

Deploying to Vercel instead works too (`api/webhook.ts`), but Vercel's free Hobby plan is for non-commercial use only.

### Configuration

| Variable | Required | Description |
|---|---|---|
| `LINE_CHANNEL_SECRET` | yes | Verifies that requests come from LINE |
| `LINE_CHANNEL_ACCESS_TOKEN` | yes | Sends replies |
| `GEMINI_API_KEY` | yes | AI answers |
| `SHEET_ID` | yes | Google Sheet with the shop data |
| `SHOP_NAME` | no | Name the bot uses for the shop |
| `GEMINI_MODEL` | no | Defaults to `gemini-3.5-flash-lite` |

## Development

```bash
npm install
npm test            # unit tests
npm run typecheck
npx wrangler dev    # run the Worker locally (put secrets in .dev.vars)
```

## Roadmap

- [ ] Notify the shop owner on LINE when the bot hands off a question, and log unanswered questions to the sheet
- [ ] Alert the developer when a key is invalid or expired
- [ ] Ignore duplicate webhook deliveries and rate-limit per user
- [ ] Automated test set of tricky questions, run on every prompt or model change
