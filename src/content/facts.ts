import { config } from "../config.js";
import { log } from "../db.js";

/** Ssenariyda aytish mumkin bo'lgan, saytda tekshirilgan doimiy faktlar. */
const DOIMIY = [
  `${config.BRAND_NAME} — o'zbek tilidagi kurslar, kitoblar va amaliy darsliklar platformasi`,
  "Saytning o'zi 4 tilda ochiladi: o'zbek, ingliz, rus, turk",
  "Kursga yozilgan o'quvchi uni shaxsiy kabinetida ko'radi; boshlash va tugatish muddati yo'q",
  "Dars sahifasida video, matn va yuklab olinadigan fayllar bo'ladi; o'quvchi dars yonida o'z eslatmasini yozadi va bilimini test bilan tekshiradi",
  `Hamma darsni tugatib, testlardan o'tgan o'quvchi ${config.BRAND_NAME} sertifikatini oladi, haqiqiyligi QR-kod orqali tekshiriladi`,
  "Muallif alohida sayt ochmaydi: kursini, kitobini, materialini o'z kabinetidan joylaydi",
];

export interface Faktlar {
  matn: string;
  /** Saytda hozir yoqilgan onlayn to'lovlar. Yoqilmagani haqida gapirish mumkin emas. */
  click: boolean;
  payme: boolean;
  /** Saytda hozir bor-yo'qligi: bo'lmasa shu haqdagi video navbatga kirmaydi. */
  aiVideoKurs: boolean;
  tezKunda: boolean;
  bepulKitob: boolean;
  shpargalkalar: boolean;
}

async function olish(yol: string): Promise<any> {
  // Server uxlab qolgan bo'lsa birinchi javob bir daqiqagacha cho'zilishi mumkin
  const res = await fetch(`${config.EELEM_API_URL}${yol}`, { signal: AbortSignal.timeout(75_000) });
  if (!res.ok) throw new Error(`${yol}: HTTP ${res.status}`);
  return res.json();
}

const royxat = (d: any): any[] => (Array.isArray(d) ? d : (Object.values(d ?? {}).find(Array.isArray) as any[]) ?? []);

/** Doimiy faktlar + saytning hozirgi holati. Sayt javob bermasa faqat doimiylari qoladi, ssenariy baribir yoziladi. */
export async function getFaktlar(): Promise<Faktlar> {
  const [tolov, kurs, kitob, material] = await Promise.allSettled([
    olish("/api/payment/uzs/providers"),
    olish("/api/course/all?limit=30"),
    olish("/api/books/find-all"),
    olish("/api/material/public"),
  ]);
  for (const r of [tolov, kurs, kitob, material]) if (r.status === "rejected") log("warn", "Sayt ma'lumoti olinmadi", String(r.reason));

  const click = tolov.status === "fulfilled" && tolov.value?.click === true;
  const payme = tolov.status === "fulfilled" && tolov.value?.payme === true;
  const qatorlar = [...DOIMIY];
  // To'lov yoqilmaguncha qaytarish sharti ham aytilmaydi
  if (click || payme) qatorlar.push("Pulni qaytarish: to'lovdan keyin 14 kun ichida, darslarning 20 foizidan ko'pi ko'rilmagan bo'lsa");
  const usullar = [click && "Click", payme && "Payme"].filter(Boolean).join(" va ");
  qatorlar.push(usullar ? `To'lov so'mda, ${usullar} orqali` : "To'lov haqida gapirma: onlayn to'lov usullari hali yoqilmagan");

  const kurslar = kurs.status === "fulfilled" ? royxat(kurs.value) : [];
  const kitobRoyxati = kitob.status === "fulfilled" ? royxat(kitob.value) : [];
  const materiallar = material.status === "fulfilled" ? royxat(material.value) : [];
  if (kurs.status === "fulfilled") {
    const ochiq = kurslar.filter((k) => k.status === "PUBLISHED").map((k) => `"${k.title}"${k.lessonCount ? ` (${k.lessonCount} dars)` : ""}`);
    const kutilayotgan = kurslar.filter((k) => k.status === "COMING_SOON").map((k) => `"${k.title}"`);
    if (ochiq.length) qatorlar.push(`Hozir ochiq kurslar (to'liq ro'yxat): ${ochiq.join(", ")}`);
    if (kutilayotgan.length) qatorlar.push(`Tez kunda chiqadi, hali sotilmaydi (kutish ro'yxatiga yozilsa bo'ladi): ${kutilayotgan.join(", ")}`);
  }
  if (kitob.status === "fulfilled") {
    const kitoblar = kitobRoyxati.map((k) => `"${k.title}"${k.isFree ? " (bepul)" : ""}`);
    if (kitoblar.length) qatorlar.push(`Hozirgi kitoblar (to'liq ro'yxat): ${kitoblar.join(", ")}`);
  }
  return {
    matn: qatorlar.map((q) => `- ${q}`).join("\n"),
    click,
    payme,
    aiVideoKurs: kurslar.some((k) => k.status === "PUBLISHED" && String(k.slug).startsWith("ai-bilan-sifatli-video")),
    tezKunda: kurslar.some((k) => k.status === "COMING_SOON"),
    bepulKitob: kitobRoyxati.some((k) => k.isFree && /python/i.test(k.title)),
    shpargalkalar: ["sql", "git"].every((n) => materiallar.some((m) => String(m.title).toLowerCase().includes(n))),
  };
}
