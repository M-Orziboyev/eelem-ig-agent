// ElevenLabs (Eleven v4) ovozlari -> public/ovoz/*.mp3. Kalit .env faylidan olinadi.
//   npm run ovoz                 hammasi
//   npm run ovoz -- 01-hook      faqat bittasi (yoqmagan ovozni qayta yaratish uchun)
import { writeFileSync } from 'node:fs';

const MATN = {
	'01-hook': "[curious] Bilimingiz BOR... Lekin undan daromad-chi?",
	'02-muammo': "O'quvchilar esa yaxshi kurs va kitobni CHATLARDAN qidiradi. Havola yo'qoladi, vaqt ketadi.",
	'03-vada': "[excited] O'ZINGIZNING darsligingizni tayyorlab, oson DAROMAD qiling. Ham ilm ulashib... savob oling!",
	'04-eelem': "Bu EELEM! Original kurslar, kitoblar va amaliy darsliklar... BITTA joyda.",
	'05-kabinet': "Sotib olganingiz shaxsiy kabinetingizda turadi, HECH QACHON yo'qolmaydi.",
	'06-tolov-karta': "Narxlar SO'MDA. To'lov oddiy karta orqali.",
	'06-tolov-click-payme': "To'lov KLIK va PEYMI orqali. Tez... va xavfsiz.",
	'07-muallif': "[curious] Muallifmisiz? Sayt ochish SHART EMAS. To'lov tizimi ulash ham shart emas. [excited] Hammasi TAYYOR!",
	'08-cta': "Profildagi HAVOLAGA kiring... va bugunoq boshlang!",
};

const kalit = process.env.ELEVENLABS_API_KEY;
const ovoz = process.env.ELEVENLABS_VOICE_ID || 'cjVigY5qzO86Huf0OWal'; // Eric
if (!kalit) {
	console.error("ELEVENLABS_API_KEY topilmadi: .env.example faylini .env deb nusxalab, kalitni yozing.");
	process.exit(1);
}
const nomlar = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(MATN);
const yangi = [];
for (const nom of nomlar) {
	if (!MATN[nom]) throw new Error(`Bunday ovoz yo'q: ${nom}`);
	const javob = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${ovoz}?output_format=mp3_44100_128`, {
		method: 'POST',
		headers: { 'xi-api-key': kalit, 'Content-Type': 'application/json' },
		body: JSON.stringify({ text: MATN[nom], model_id: 'eleven_v4' }),
	});
	if (!javob.ok) {
		console.error(`${nom}: ${javob.status} ${(await javob.text()).slice(0, 400)}`);
		process.exit(1);
	}
	yangi.push([nom, Buffer.from(await javob.arrayBuffer())]);
	console.log(`${nom}.mp3 tayyor`);
}
// Fayllar faqat hammasi yaratilgach almashtiriladi.
for (const [nom, mp3] of yangi) writeFileSync(new URL(`./public/ovoz/${nom}.mp3`, import.meta.url), mp3);
