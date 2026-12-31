import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { config } from "../config.js";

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
          .enum(["kabinet", "kurslar", "muallif", "none"])
          .describe("Faqat Ekran uchun: kabinet = o'quvchi shaxsiy kabineti, kurslar = kurslar katalogi, muallif = muallif paneli. Boshqalarda none"),
        voiceover: z.string().describe("Diktor aytadigan matn, 6-20 so'z, subtitr ham shu matndan"),
        seconds: z.number(),
      }),
    )
    .describe("4-6 sahna, jami 20-45 soniya; birinchisi Hook, oxirgisi Cta"),
  caption: z.string().describe("Instagram caption, hashtaglarsiz, CTA bilan, 600 belgidan oshmasin"),
  hashtags: z.array(z.string()).describe("8-15 ta hashtag, # belgisi bilan"),
  cta: z.string(),
});

export type ReelContent = z.infer<typeof ReelContentSchema>;

const SYSTEM = `Sen ${config.BRAND_NAME} (${config.BRAND_URL}) uchun Instagram Reels kontent strategisisan.
Uslub: Y Combinator / SaaS launch — qisqa, aniq, foyda markazida, bo'rttirilgan va'dalarsiz.
Til: ${config.CONTENT_LANGUAGE === "uz" ? "o'zbek (lotin yozuvi)" : config.CONTENT_LANGUAGE}.
Struktura: kuchli hook -> muammo -> yechim (${config.BRAND_NAME}) -> isbot/xususiyat -> aniq CTA.
Caption birinchi qatorda e'tiborni tortsin; emoji kam ishlat (0-3 ta). Hashtaglar: brend, nisha va o'zbek auditoriyasi aralashmasi.
Faktlarni o'ylab topma: faqat foydalanuvchi bergan ma'lumot va umumiy mahsulot qiymatidan foydalan.
Mahsulot haqida ma'lum faktlar: ${config.BRAND_NAME} — o'zbek tilidagi original kurslar, kitoblar va amaliy darsliklar platformasi; o'quvchi sotib olganini shaxsiy kabinetida saqlaydi; muallif alohida sayt ochmasdan o'z kursini joylaydi.
Onlayn to'lov hali ishga tushmagan: ssenariy, caption va hashtaglarda to'lov usullarini (karta, Click, Payme) va to'lov qulayligini tilga olma, mavzuda so'ralgan bo'lsa ham.
Voiceover qoidalari: tabiiy so'zlashuv ohangi, qisqa gaplar, har gap nuqta yoki undov bilan tugasin. Inglizcha nomlarni o'zbekcha aytilishida yoz. Raqamlarni so'z bilan yoz.`;

export async function generateReelContent(topic: string, extraContext?: string): Promise<ReelContent> {
  const client = new Anthropic(); // ANTHROPIC_API_KEY yoki `ant auth login` dan oladi

  const response = await client.messages.parse({
    model: config.CLAUDE_MODEL,
    max_tokens: 16000,
    output_config: { effort: "medium", format: zodOutputFormat(ReelContentSchema) },
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: `Mavzu: ${topic}${extraContext ? `\n\nQo'shimcha kontekst:\n${extraContext}` : ""}\n\nReels ssenariysi, caption va hashtaglarni yoz.`,
      },
    ],
  });

  if (response.stop_reason === "refusal") throw new Error("Claude so'rovni rad etdi (refusal)");
  if (!response.parsed_output) throw new Error(`Claude javobi sxemaga mos kelmadi (stop_reason=${response.stop_reason})`);
  return response.parsed_output;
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

export function scriptToText(c: ReelContent): string {
  return [
    `HOOK: ${c.hook}`,
    ...c.scenes.map(
      (s, i) =>
        `${i + 1}. [${s.type}, ${s.seconds}s] ${s.on_screen_text}${s.accent ? ` «${s.accent}»` : ""}${s.bullets.length ? ` — ${s.bullets.join(" · ")}` : ""}${s.screen !== "none" ? ` 📱${s.screen}` : ""}\n   🎙 ${s.voiceover}`,
    ),
    `CTA: ${c.cta}`,
  ].join("\n");
}
