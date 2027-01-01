import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { config } from "../config.js";
import { log } from "../db.js";
import { tegsiz } from "../video/speech.js";
import { getFaktlar, type Faktlar } from "./facts.js";
import { EKRANLAR, type EkranNomi, type Imkoniyat } from "./imkoniyatlar.js";

const EKRAN_NOMLARI = Object.keys(EKRANLAR) as [EkranNomi, ...EkranNomi[]];

export const ReelContentSchema = z.object({
  hook: z.string().describe("Birinchi 1-2 soniyadagi ekran matni, 8 so'zdan oshmasin"),
  scenes: z
    .array(
      z.object({
        type: z
          .enum(["Hook", "Fikr", "Royxat", "Ekran", "Cta"])
          .describe("Hook: birinchi sahna; Fikr: bitta g'oya/raqam; Royxat: 2-4 band; Ekran: telefon ichida platforma skrinshoti; Cta: oxirgi sahna"),
        on_screen_text: z.string().describe("Sahna sarlavhasi, 2-5 so'z"),
        accent: z.string().nullable().describe("Katta urg'u matni (masalan \"0 so'm\", \"5 daqiqa\"), 1-2 so'z, 14 belgidan oshmasin; Cta va Ekran uchun null"),
        bullets: z.array(z.string()).describe("Faqat Royxat uchun: 2-4 ta qisqa band (1-3 so'z). Boshqa turlarda bo'sh"),
        screen: z
          .enum([...EKRAN_NOMLARI, "none"])
          .describe("Faqat Ekran uchun: saytning qaysi sahifasi ko'rsatiladi. Boshqalarda none"),
        voiceover: z.string().describe("Subtitr: ekranda ko'rinadigan gap, 5-18 so'z, oddiy to'g'ri imlo, teglarsiz"),
        speech: z
          .string()
          .describe("Diktor o'qiydigan variant: voiceover'dagi AYNAN o'sha so'zlar o'sha tartibda, faqat [teg], KATTA urg'u, \"...\" pauza qo'shilgan va raqamlar so'z bilan yozilgan"),
        seconds: z.number(),
      }),
    )
    .describe("4-6 sahna, jami 20-45 soniya; birinchisi Hook, oxirgisi Cta"),
  caption: z.string().describe("Instagram caption, hashtaglarsiz, CTA bilan, 600 belgidan oshmasin"),
  hashtags: z.array(z.string()).describe("8-15 ta hashtag, # belgisi bilan"),
  cta: z.string(),
});

export type ReelContent = z.infer<typeof ReelContentSchema>;

const SYSTEM = `Sen ${config.BRAND_NAME} (${config.BRAND_URL}) uchun Instagram Reels ssenariysini yozasan. Videoni telefonda, ko'pincha yo'l-yo'lakay ko'rishadi: birinchi gap to'xtatmasa, qolganini hech kim eshitmaydi.
Til: ${config.CONTENT_LANGUAGE === "uz" ? "o'zbek (lotin yozuvi)" : config.CONTENT_LANGUAGE}.

OHANG
Do'stingga choy ustida gapirib berayotgandek yoz. Tomoshabin bitta odam, unga "siz" deb murojaat qil. Reklama diktori, gazeta yoki hujjat tili emas. Har gapni ovoz chiqarib o'qib ko'r: odam og'zidan shunday chiqmasa, qayta yoz. Inglizchadan so'zma-so'z tarjima qilma.

TUZILISHI (4-6 sahna, jami 20-40 soniya)
1. Hook: tomoshabin o'zini taniydigan aniq holat, savol yoki kutilmagan gap. Brend nomi bilan boshlama.
2. O'rtasi: bitta fikrni oxirigacha olib bor. Har sahna oldingisidan kelib chiqsin ("lekin", "shuning uchun", "mana shu yerda").
3. Cta: bitta aniq harakat. Havola profilda turadi.
Bitta video = bitta fikr. Hamma imkoniyatni sanab chiqma.
Ekran sahnasida saytning haqiqiy sahifasi ko'rinadi: voiceover aynan o'sha ekrandagi narsani aytsin. Ekranda yo'q tugma yoki yozuvni aytma.

SO'Z TANLASH
- Umumiy maqtov o'rniga ko'z oldiga keladigan tafsilot.
- Ishlatma: "innovatsion", "zamonaviy yechim", "keng imkoniyatlar", "sifatli ta'lim", "professional platforma", "orzularingizni ro'yobga chiqaring", "o'z salohiyatingiz", "yangi bosqichga olib chiqing".
- Gaplar qisqa va uzunligi har xil bo'lsin: bir nechta bir xil uzunlikdagi gap ketma-ket kelsa, ovoz robotdek chiqadi.

YOMON va YAXSHI
Yomon: "Eelem platformasi sizga onlayn ta'lim sohasida keng imkoniyatlar taqdim etadi."
Yaxshi: "Kursni oldingiz. Ikkita dars ko'rdingiz. Keyin... esdan chiqdi, to'g'rimi?"
Yomon: "O'z bilimingizni professional kursga aylantirib, daromad oling!"
Yaxshi: "Bir mavzuni o'n marta tushuntirgansiz. O'n birinchisini yozib oling, kurs bo'ladi."
Yomon: "Bugunoq ro'yxatdan o'ting va yangi bilimlarga ega bo'ling!"
Yaxshi: "Havola profilda. Birinchi darsni bugun kechqurun ko'ring."
Bular ohang namunasi: o'zini ko'chirma, mavzuga mosini yoz.

voiceover VA speech
voiceover ekranda subtitr bo'ladi: oddiy imlo, teg va KATTA urg'usiz.
speech ni ElevenLabs aktyordek o'qiydi: voiceover'dagi aynan o'sha so'zlar, o'sha tartibda. Faqat shularni qo'sh:
- [teg], inglizcha, kichik harf bilan, gap boshida: [curious], [excited], [warm], [thoughtful], [confident], [sighs], [laughs softly], [whispers]. Sahnaga ko'pi bilan ikkita va ma'noga mos. Hamma sahnaga [excited] qo'yma: kayfiyat sahnadan sahnaga o'zgarsin.
- KATTA harf: sahnada bir-ikki eng muhim so'z.
- "..." : burilishdan yoki muhim so'zdan oldin pauza.
- Raqam so'z bilan: "12 dars" -> "o'n ikki dars".
Namuna: voiceover "Kursni oldingiz. Ikkita dars ko'rdingiz. Keyin esdan chiqdi, to'g'rimi?" -> speech "[curious] Kursni oldingiz. Ikkita dars ko'rdingiz. Keyin... [sighs] ESDAN chiqdi, to'g'rimi?"

FAKTLAR
Foydalanuvchi xabaridagi faktlar mahsulot haqidagi yagona manba. Unda yo'q raqam, muddat, narx, natija, mijoz fikri yoki imkoniyatni yozma. Mavzuning o'zi ro'yxatga zid bo'lsa, ro'yxatga ergash. "Tez kunda" kurslarni hozir bordek ko'rsatma.
Telegram haqida hech narsa yozma: kontent faqat Instagram uchun.

CAPTION
Birinchi qator videodagi hookni so'zma-so'z takrorlamay e'tiborni tortsin. Qisqa qatorlar, 0-3 emoji, oxirida bitta harakat yoki izoh uchun savol. Hashtaglar: brend, nisha va o'zbek auditoriyasi.`;

const MUHARRIR = `Endi sen qattiqqo'l muharrirsan. Yuqoridagi qoralamani ovoz chiqarib o'qigandek tekshir va to'liq tuzatilgan variantni qaytar.
- Hook begona odamni to'xtatadimi? To'xtatmasa, boshqasini yoz.
- O'zbek odam shunday gapiradimi? Tarjima hidi kelgan, kitobiy yoki shablon gapni qayta yoz.
- Sahnalar bitta fikrni davom ettiradimi, yoki alohida shiorlarmi?
- Har bir da'vo faktlar ro'yxatida bormi? Bo'lmasa, olib tashla.
- Imlo, qo'shimchalar, o' va g' to'g'rimi?
- speech dagi so'zlar voiceover bilan bir xilmi, teglar ma'noga mosmi, kayfiyat o'zgaradimi?
Yaxshi joylarini o'zgartirma.`;

const SHABLON = /innovatsion|zamonaviy yechim|keng imkoniyat|sifatli ta'?lim|professional platforma|ro'yobga|salohiyat|yangi bosqich/i;
const sodda = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const soz = (t: string) => t.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

export interface Vazifa {
  context?: string;
  faktlar?: Faktlar;
  /** Videoda ochib beriladigan bitta imkoniyat va uning bu safargi tomoni. */
  imkoniyat?: Imkoniyat;
  burchak?: string;
  shakl?: string;
  /** Oxirgi videolarning hooklari: takrorlanmasligi kerak. */
  oldingiHooklar?: string[];
}

/** Kod bilan aniq tekshirib bo'ladigan kamchiliklar. Muharrirga beriladi, qolgani Telegram preview'da ko'rinadi. */
export function kamchiliklar(c: ReelContent, f: Pick<Faktlar, "click" | "payme">, v: Vazifa = {}): string[] {
  const x: string[] = [];
  const hammasi = [c.hook, c.caption, c.cta, ...c.hashtags, ...c.scenes.flatMap((s) => [s.on_screen_text, s.accent ?? "", ...s.bullets, s.voiceover, s.speech])]
    .join("\n")
    .replace(/[ʻʼ‘’`]/g, "'");
  if (/telegram|t\.me\//i.test(hammasi)) x.push("Telegram eslatilgan, olib tashlash kerak");
  if (!f.click && /(?<!\p{L})(click|klik)(?!\p{L}*(bait|beyt))/iu.test(hammasi)) x.push("Click saytda yoqilmagan, lekin eslatilgan");
  if (!f.payme && /(?<!\p{L})(payme|peymi)/iu.test(hammasi)) x.push("Payme saytda yoqilmagan, lekin eslatilgan");
  const shablon = SHABLON.exec(hammasi);
  if (shablon) x.push(`Shablon ibora: "${shablon[0]}"`);
  if (c.scenes.length < 4 || c.scenes.length > 6) x.push(`Sahnalar soni ${c.scenes.length}, 4-6 bo'lishi kerak`);
  if (c.scenes[0]?.type !== "Hook") x.push("Birinchi sahna Hook emas");
  if (c.scenes.at(-1)?.type !== "Cta") x.push("Oxirgi sahna Cta emas");
  c.scenes.forEach((s, i) => {
    const n = soz(s.voiceover);
    if (n < 3 || n > 20) x.push(`${i + 1}-sahna: subtitr ${n} so'z, 5-18 bo'lishi kerak`);
    if (/[[\]]/.test(s.voiceover)) x.push(`${i + 1}-sahna: subtitrda [teg] bor`);
    if (/\d/.test(tegsiz(s.speech))) x.push(`${i + 1}-sahna: speech'da raqam so'z bilan yozilmagan`);
    if (!/\d/.test(s.voiceover) && soz(tegsiz(s.speech)) !== n) x.push(`${i + 1}-sahna: speech va voiceover so'zlari soni har xil`);
    if (s.type === "Royxat" && (s.bullets.length < 2 || s.bullets.length > 4)) x.push(`${i + 1}-sahna: bandlar soni ${s.bullets.length}, 2-4 bo'lishi kerak`);
  });
  c.scenes.forEach((s, i) => {
    if (s.type === "Ekran" && s.screen === "none") x.push(`${i + 1}-sahna: Ekran sahnasiga sahifa tanlanmagan`);
    if (s.type === "Ekran" && s.screen !== "none" && v.imkoniyat && !v.imkoniyat.ekranlar.includes(s.screen)) {
      x.push(`${i + 1}-sahna: "${s.screen}" ekrani mavzuga tegishli emas (mumkin: ${v.imkoniyat.ekranlar.join(", ")})`);
    }
  });
  if (v.imkoniyat && !c.scenes.some((s) => s.type === "Ekran")) x.push("Birorta Ekran sahnasi yo'q: imkoniyat ko'rsatilmagan");
  if (v.oldingiHooklar?.some((h) => sodda(h) === sodda(c.hook))) x.push("Hook oldingi videoniki bilan bir xil");
  if (!c.scenes.some((s) => /\[[^\]]+\]/.test(s.speech))) x.push("Birorta sahnada ham ohang tegi yo'q");
  return x;
}

async function sorov(client: Anthropic, messages: Anthropic.MessageParam[]): Promise<ReelContent> {
  const response = await client.messages.parse({
    model: config.CLAUDE_MODEL,
    max_tokens: 16000,
    output_config: { effort: "high", format: zodOutputFormat(ReelContentSchema) },
    system: SYSTEM,
    messages,
  });
  if (response.stop_reason === "refusal") throw new Error("Claude so'rovni rad etdi (refusal)");
  if (response.stop_reason !== "end_turn" || !response.parsed_output) {
    throw new Error(`Claude javobi yaroqsiz (stop_reason=${response.stop_reason})`);
  }
  return response.parsed_output;
}

export interface Ssenariy {
  content: ReelContent;
  /** Muharrirdan keyin ham qolgan kamchiliklar: tasdiqlashdan oldin egasi ko'rsin. */
  ogohlantirishlar: string[];
}

/** Uch qadam: qoralama -> kod tekshiruvi -> muharrir. Muharrir ishlamasa qoralama qoladi. */
export async function generateReelContent(topic: string, v: Vazifa = {}): Promise<Ssenariy> {
  const client = new Anthropic(); // ANTHROPIC_API_KEY yoki `ant auth login` dan oladi
  const faktlar = v.faktlar ?? (await getFaktlar());
  const ekranlar = v.imkoniyat?.ekranlar ?? EKRAN_NOMLARI;
  const qismlar = [
    `Mavzu: ${topic}`,
    v.imkoniyat &&
      `Bugungi video faqat shu imkoniyat haqida: ${v.imkoniyat.nom}\n${v.imkoniyat.faktlar.map((q) => `- ${q}`).join("\n")}\nBu imkoniyat kamida bitta Ekran sahnasida ko'rinsin; ikkita ekran berilgan bo'lsa, ikki sahnada ikkalasini ko'rsatgan yaxshi.`,
    v.burchak && `Bu safar shu tomondan yondash: ${v.burchak}`,
    v.shakl && `Hikoya shakli: ${v.shakl}`,
    `Ekran sahnasi uchun mavjud sahifalar:\n${ekranlar.map((e) => `- ${e}: ${EKRANLAR[e]}`).join("\n")}`,
    v.oldingiHooklar?.length && `Oxirgi videolar shunday boshlangan. Hook ham, misol ham bulardan boshqacha bo'lsin:\n${v.oldingiHooklar.map((h) => `- ${h}`).join("\n")}`,
    v.context && `Qo'shimcha kontekst:\n${v.context}`,
  ];
  const vazifa = `${qismlar.filter(Boolean).join("\n\n")}

Umumiy faktlar ro'yxati:
${faktlar.matn}

Reels ssenariysi, caption va hashtaglarni yoz.`;

  let content = await sorov(client, [{ role: "user", content: vazifa }]);
  let qolgan = kamchiliklar(content, faktlar, v);
  try {
    const topilgan = qolgan.length ? `\n\nDastur topgan xatolar, hammasini tuzat:\n${qolgan.map((k) => `- ${k}`).join("\n")}` : "";
    content = await sorov(client, [
      { role: "user", content: `${vazifa}\n\n<qoralama>\n${JSON.stringify(content, null, 2)}\n</qoralama>\n\n${MUHARRIR}${topilgan}` },
    ]);
    qolgan = kamchiliklar(content, faktlar, v);
  } catch (e) {
    log("warn", "Muharrir qadami bajarilmadi, qoralama ishlatiladi", (e as Error).message);
    qolgan = [...qolgan, "Muharrir qadami bajarilmadi, bu birinchi qoralama"];
  }
  return { content, ogohlantirishlar: qolgan };
}

/** Instagram limiti: 2200 belgi, 30 hashtag. */
export function buildCaption(c: ReelContent): string {
  // Instagram hashtag faqat harf/raqam/_ dan iborat bo'ladi: apostrof (o'qituvchi) va boshqa belgilar uni uzib qo'yadi
  const tags = [
    ...new Set(c.hashtags.map((h) => h.replace(/[^\p{L}\p{N}_]/gu, "")).filter(Boolean).map((h) => `#${h}`)),
  ].slice(0, 30);
  const full = `${c.caption.trim()}\n\n${tags.join(" ")}`;
  return full.length > 2200 ? full.slice(0, 2200) : full;
}

export function scriptToText(c: ReelContent, ogohlantirishlar: string[] = []): string {
  return [
    ...(ogohlantirishlar.length ? [`⚠️ Tekshiring:\n${ogohlantirishlar.map((o) => `• ${o}`).join("\n")}\n`] : []),
    `HOOK: ${c.hook}`,
    ...c.scenes.map(
      (s, i) =>
        `${i + 1}. [${s.type}, ${s.seconds}s] ${s.on_screen_text}${s.accent ? ` «${s.accent}»` : ""}${s.bullets.length ? ` — ${s.bullets.join(" · ")}` : ""}${s.screen !== "none" ? ` 📱${s.screen}` : ""}\n   🎙 ${s.speech}`,
    ),
    `CTA: ${c.cta}`,
  ].join("\n");
}
