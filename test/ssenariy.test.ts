import assert from "node:assert/strict";
import { test } from "node:test";
import { kamchiliklar, type ReelContent } from "../src/content/generator.js";
import { alignmentSozlari, nutqMatni, subtitrgaOtkaz } from "../src/video/speech.js";

const harflar = (t: string) => ({
  characters: [...t],
  character_start_times_seconds: [...t].map((_, i) => i / 10),
  character_end_times_seconds: [...t].map((_, i) => (i + 1) / 10),
});

test("nutq: brend va to'lov nomlari aytilishicha, qo'shimcha va KATTA harf saqlanadi", () => {
  assert.equal(nutqMatni("Bu Eelem'da.", "[warm] Bu EELEM… Eelemʻda"), "[warm] Bu ELEM... Elem'da");
  assert.equal(nutqMatni("Click va Payme orqali"), "Klik va Peymi orqali");
});

test("nutq: boshqa gap kelsa subtitr matni o'qiladi, raqam yoyilgani esa qoladi", () => {
  assert.equal(nutqMatni("Bu qisqa gap.", "[excited] Bu esa umuman boshqa va ancha uzun gap bo'lib qolgan."), "Bu qisqa gap.");
  assert.equal(nutqMatni("249 000 so'm", "ikki yuz qirq to'qqiz ming so'm"), "ikki yuz qirq to'qqiz ming so'm");
});

test("vaqtlar: teglar subtitrga tushmaydi, so'zlar birma-bir mos keladi", () => {
  const a = alignmentSozlari(harflar("[curious] Bu ELEM... keldi [sighs] zo'r!"))!;
  assert.deepEqual(a.map((s) => s.matn), ["Bu", "ELEM...", "keldi", "zo'r!"]);
  const s = subtitrgaOtkaz(a, "Bu Eelem keldi — zo'r!");
  assert.deepEqual(s.map((x) => x.matn), ["Bu", "Eelem", "keldi —", "zo'r!"]);
  assert.equal(s[0].b, 1);
});

test("vaqtlar: so'zlar soni har xil bo'lsa ham tartibli va chegarada", () => {
  const a = alignmentSozlari(harflar("ikki yuz qirq to'qqiz ming so'm xolos"))!;
  const s = subtitrgaOtkaz(a, "249 000 so'm xolos");
  assert.equal(s.length, 4);
  s.forEach((x, i) => assert.ok(x.o >= x.b && (i === 0 || x.b >= s[i - 1].b)));
  assert.equal(s.at(-1)!.o, a.at(-1)!.o);
});

test("vaqtlar: yaroqsiz alignment null qaytaradi", () => {
  assert.equal(alignmentSozlari(null), null);
  assert.equal(alignmentSozlari({ characters: ["a"], character_start_times_seconds: [], character_end_times_seconds: [] }), null);
});

const sahna = (type: "Hook" | "Fikr" | "Cta", voiceover: string, speech = voiceover) =>
  ({ type, on_screen_text: "x", accent: null, bullets: [], screen: "none", voiceover, speech, seconds: 4 }) as const;
const yaxshi: ReelContent = {
  hook: "Yana tashlab qo'ydingizmi?",
  scenes: [
    { ...sahna("Hook", "Yana tashlab qo'ydingizmi?", "[curious] Yana TASHLAB qo'ydingizmi?") },
    { ...sahna("Fikr", "Hech kim sizni shoshirmaydi.") },
    { ...sahna("Fikr", "Kursda 12 dars bor.", "Kursda o'n ikki dars bor.") },
    { ...sahna("Cta", "Havola profilda turibdi.") },
  ],
  caption: "Bosib ko'ring",
  hashtags: ["#eelem"],
  cta: "Havola profilda",
};

test("tekshiruv: yaxshi ssenariy toza, yomonida har xato topiladi", () => {
  const yoq = { click: false, payme: false };
  assert.deepEqual(kamchiliklar(yaxshi, yoq), []);
  const yomon = { ...yaxshi, caption: "Click va Payme orqali. Telegram'ga yozing. Innovatsion!" };
  assert.equal(kamchiliklar(yomon, yoq).length, 4);
  assert.equal(kamchiliklar(yomon, { click: true, payme: true }).length, 2);
});
