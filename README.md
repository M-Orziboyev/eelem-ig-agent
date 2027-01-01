# eelem-ig-agent

Eelem uchun Instagram Reels auto-post agenti:
**Claude (ssenariy/caption/hashtag) → Remotion yoki tayyor `.mp4` + FFmpeg → Telegram tasdiqlash → Cloudflare R2 → Instagram Graph API**.

```
src/
  config.ts              .env validatsiyasi (zod)
  db.ts                  SQLite (node:sqlite) + data/events.jsonl log
  agent.ts               createDraft / approveAndPublish / reject
  content/generator.ts   ssenariy: qoralama → kod tekshiruvi → muharrir (Claude structured output)
  content/imkoniyatlar.ts Eelem imkoniyatlari ro'yxati: faktlar, yondashuvlar, ekranlar
  content/facts.ts       saytdan haqiqiy faktlar: ochiq kurslar, kitoblar, yoqilgan to'lovlar
  video/tts.ts           ElevenLabs ovozi + so'z vaqtlari
  video/speech.ts        nutq matni (teg, talaffuz) va uni subtitrga moslash
  video/pipeline.ts      Remotion render | out/*.mp4 → ffprobe tekshiruv → ffmpeg 1080x1920 normallashtirish
  storage/r2.ts          R2 upload, public yoki presigned URL
  instagram/graph.ts     Graph API klient: retry, backoff, rate-limit
  instagram/publisher.ts /media (REELS) → status polling → /media_publish → permalink
  instagram/token.ts     long-lived token almashish, debug_token
  telegram/bot.ts        preview + [Tasdiqlash & Post qilish] / [Bekor qilish], /draft, /status
  scheduler.ts           node-cron: har kuni navbatdagi imkoniyat haqida yangi video
  cli.ts                 draft, dry-run, publish, probe, status, token-check, token-exchange
```

## Ishga tushirish

```bash
npm install
cp .env.example .env      # qiymatlarni to'ldiring
npm run dev               # bot + scheduler (watch rejimi)
# yoki production:
npm run build && npm start
```

Test:
```bash
npm run cli -- probe --video out/eelem-launch-reel-42s.mp4
npm run cli -- dry-run --video out/eelem-launch-reel-42s.mp4 --topic "Eelem launch"   # Telegram preview, IG ga post qilmaydi
npm run cli -- status
```

`DRY_RUN=true` bo'lsa tasdiqlash tugmasi R2/Instagram'ni chaqirmaydi. Haqiqiy post uchun `DRY_RUN=false`.

## Meta / Instagram sozlash (bir martalik)

1. Instagram akkauntni **Professional (Business/Creator)** ga o'tkazing va Facebook Page'ga ulang
   (Instagram → Settings → Account type / Meta Accounts Center, yoki Page → Settings → Linked accounts).
2. https://developers.facebook.com/apps → **Create app** → use case: *Other* → type **Business**.
3. App'ga **Instagram** (Instagram API with Facebook Login) va **Facebook Login for Business** mahsulotlarini qo'shing.
4. App settings → Basic dan `META_APP_ID`, `META_APP_SECRET` ni oling.
5. **Graph API Explorer**: app'ni tanlang → User token → ruxsatlar:
   `instagram_basic, instagram_content_publish, pages_show_list, pages_read_engagement` (+ `business_management`) → Generate.
6. Qisqa muddatli tokenni almashtiring:
   ```bash
   npm run token:exchange -- --token <SHORT_LIVED_TOKEN>
   ```
   Natijadagi `pageId → FB_PAGE_ID`, `igUserId → IG_USER_ID`, `pageToken → IG_ACCESS_TOKEN` (muddatsiz).
7. `npm run token:check` — `valid: true` va scope'larni tekshiring.

App *Development* rejimida ham o'z akkauntingizga (app admini) post qilish ishlaydi; App Review shart emas.

## Cloudflare R2

Bucket yarating (`eelem-reels`), **R2 → Manage API tokens** dan *Object Read & Write* token oling:
`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`. Public domen ixtiyoriy — bo'lmasa 6 soatlik presigned URL ishlatiladi.

## Telegram

@BotFather → `/newbot` → `TELEGRAM_BOT_TOKEN`. Agentni ishga tushirib botga `/start` yozing — chat ID ni ko'rsatadi → `TELEGRAM_ADMIN_CHAT_ID`.

## Remotion

`REMOTION_PROJECT_DIR` berilsa har draft uchun yangi video render qilinadi. Berilmasa `VIDEO_INPUT_DIR` (`./out`) dagi navbatdagi ishlatilmagan `.mp4` olinadi.

## Har kuni boshqa video

Jadval har kuni (`CRON_SCHEDULE`, standart `0 10 * * *`) `src/content/imkoniyatlar.ts` ro'yxatidan navbatdagi imkoniyatni oladi. Hammasi chiqmaguncha hech biri takrorlanmaydi, qayta kelganda boshqa tomondan yoritiladi.

- Saytda hozir yo'q narsa (masalan bepul kitob olib tashlansa) navbatdan tushib qoladi.
- Rang, hook, ekran va o'tish turi post raqamiga qarab almashadi (`remotion/reels/src/AiReels.tsx`).
- Claude oxirgi 12 videoning hookini ko'radi va ularni takrorlamaydi.
- Botda: `/mavzular` ro'yxat va nima chiqqani, `/draft` navbatdagisi, `/draft sertifikat` aynan o'shanisi, `/draft <istalgan mavzu>`.

Yangi imkoniyat qo'shish: `imkoniyatlar.ts` ga yozuv, kerak bo'lsa `remotion/reels/public/ekran/` ga 390px enli telefon skrinshoti (2x, `.jpg`) va `AiReels.tsx` dagi `EKRAN` ga nomi.

## Ovoz

Har sahnada ikki matn bor: `voiceover` subtitrda ko'rinadi, `speech` ni diktor o'qiydi (`[curious]` kabi teglar, KATTA urg'u, `...` pauza).
"Eelem" → "Elem", "Click" → "Klik", "Payme" → "Peymi" almashtirish faqat ovozga ta'sir qiladi (`src/video/speech.ts`).

- **Ovozni tanlash:** botga `/ovoz <voice_id>` yozing, bir xil namuna matn o'sha ovozda keladi. Yoqqanini `ELEVENLABS_VOICE_ID` ga yozing.
- **Ohang:** `ELEVENLABS_STABILITY` past bo'lsa jonliroq, baland bo'lsa bir xilroq (standart 0.35).

Ssenariyda kamchilik qolsa, Telegram preview boshida `⚠️ Tekshiring` ro'yxati chiqadi.

## 24/7: Railway

Loyiha `Dockerfile` + `railway.json` bilan tayyor (Node 24, ffmpeg-static, restart: ALWAYS).

```bash
railway login                      # brauzer orqali
railway init                       # yangi loyiha: eelem-ig-agent
railway volume add --mount-path /data   # SQLite, loglar, videolar uchun doimiy disk
railway variables --set KEY=VALUE ...    # .env dagi qiymatlar (DATA_DIR/VIDEO_INPUT_DIR Dockerfile'da)
railway up --detach                # deploy
railway logs                       # loglar
```

**Muhim:** bir vaqtda faqat bitta bot nusxasi ishlashi kerak (Telegram polling). Railway'ga o'tgach lokal `npm start` ni to'xtating.

Videolar serverga Telegram orqali keladi: botga `.mp4` yuboring (20 MB gacha). Caption'ga mavzu yozilsa — darhol draft, bo'lmasa navbatda turadi (`/videos`), uni `/navbat <mavzu>` bilan ishlatasiz.
