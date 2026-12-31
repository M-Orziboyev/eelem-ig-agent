# Eelem Reels (Remotion)

Kerak: Node.js 22 yoki yangiroq.

    npm install
    npm run studio        # ko'rish va sozlash
    npm run karta         # out/eelem-reels-karta.mp4
    npm run click-payme   # out/eelem-reels-click-payme.mp4
    npm run muqova        # out/eelem-reels-muqova.png

## ElevenLabs ovozi

1. `.env.example` faylini `.env` deb nusxalang va `ELEVENLABS_API_KEY` ga kalitingizni yozing.
2. `npm run yakuniy`: 9 ta ovozni yaratadi, sahna vaqtlarini moslaydi, `out/eelem-reels-karta.mp4` ni chiqaradi.

Bitta ovozni qayta yaratish: `npm run ovoz -- 01-hook`, keyin `npm run vaqt` va `npm run karta`.
Ovozlarni saytda qo'lda yaratsangiz, mp3 larni `public/ovoz/` ga shu nomlar bilan qo'ying va oxirgi ikki buyruqni ishga tushiring.

## Ekran yozuvini qo'yish

`public/ekran/` ga vertikal .mp4 qo'ying va `src/Sahnalar.tsx` da nomini almashtiring:
`<Telefon fayl='kurslar.png' .../>` o'rniga `<Telefon fayl='kurslar.mp4' .../>`.
Telefon ichidagi oyna 628×1398 piksel, eng muhim narsa yuqori yarmida bo'lsin.

Matn `ssenariy.json` da, rang va shriftlar `src/uslub.ts` da. `ovoz.py` faqat qoralama ovoz uchun (pip install edge-tts).
