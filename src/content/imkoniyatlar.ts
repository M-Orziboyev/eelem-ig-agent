import type { Faktlar } from "./facts.js";

/** remotion/reels/public/ekran/ dagi haqiqiy sayt ekranlari. Nomlar AiReels.tsx dagi EKRAN bilan bir xil bo'lishi kerak. */
export const EKRANLAR = {
  bosh: "bosh sahifa, o'zbekcha",
  "bosh-ru": "o'sha bosh sahifa, ruscha",
  "bosh-en": "o'sha bosh sahifa, inglizcha",
  kurslar: "kurslar katalogi",
  kurs: "kurs sahifasi: darslar soni, daraja, sertifikat, tavsif",
  "tez-kunda": "tez kunda chiqadigan kurslar, \"Joy band qilish\" tugmasi",
  kitoblar: "kitoblar sahifasi, bepul Python kitobi tepada",
  materiallar: "materiallar sahifasi: SQL va Git shpargalkalari",
  dars: "dars sahifasi: video va yozma konspekt",
  eslatma: "dars ostidagi qaydlar: vaqti yozilgan uchta eslatma",
  test: "modul testi savollari",
  "test-natija": "test natijasi: \"O'tdingiz! 100%\" va har savolga izoh",
  kabinet: "o'quvchi kabineti: 12 darsdan 5 tasi tugagan, \"O'qishni davom ettirish\" tugmasi",
  "kabinet-yorug": "o'sha kabinet yorug' rejimda",
  sertifikat: "sertifikat sahifasi: PDF va LinkedIn tugmalari",
  tekshirish: "QR ochadigan sahifa: \"Tasdiqlangan sertifikat\"",
  "kurs-yaratish": "muallif uchun kurs yaratish formasi",
  dastur: "muallif kursining modullari va darslari",
} as const;
export type EkranNomi = keyof typeof EKRANLAR;

export interface Imkoniyat {
  id: string;
  nom: string;
  /** Saytda tekshirilgan tafsilotlar: video shulardan tashqariga chiqmaydi. */
  faktlar: string[];
  /** Har safar boshqa tomondan: imkoniyat navbati qayta kelganda keyingisi olinadi. */
  burchaklar: string[];
  ekranlar: EkranNomi[];
  /** Saytda hozir mavjud bo'lsagina navbatga kiradi. */
  shart?: (f: Faktlar) => boolean;
}

/** Tartib muhim: qo'shni kunlar bir-biriga o'xshamasin (o'quvchi, muallif, bepul narsa, qoida almashib keladi). */
export const IMKONIYATLAR: Imkoniyat[] = [
  {
    id: "eslatma",
    nom: "Dars yonidagi qaydlar",
    faktlar: [
      "Dars videosi ostida \"Qaydlar\" bo'limi bor: yozgan qaydingizga videoning o'sha paytdagi vaqti qo'yiladi",
      "Qayddagi vaqtni bossangiz, video aynan o'sha joydan ochiladi",
    ],
    burchaklar: [
      "Daftarga yozib, keyin videoning qayerida ekanini topolmay qolish",
      "Imtihon yoki loyiha oldidan butun darsni qayta ko'rmaslik",
      "Uzun videoda kerakli o'n soniyani topish",
    ],
    ekranlar: ["eslatma", "dars"],
  },
  {
    id: "kurs-joylash",
    nom: "O'z kursingizni joylash",
    faktlar: [
      "Muallif alohida sayt ochmaydi: kurs yaratish formasini o'z kabinetida to'ldiradi",
      "Formada sarlavha, qisqa ma'lumot, daraja, turkum va narx bor; kurs bepul ham bo'lishi mumkin",
      "Yangi kurs avval qoralama bo'lib saqlanadi",
    ],
    burchaklar: [
      "Bir mavzuni har yili qaytadan tushuntiradigan ustoz",
      "\"Avval sayt kerak\" deb bir yildan beri kechiktirilayotgan kurs",
      "Birinchi kurs uchun nima kerak: formadagi maydonlar bo'ylab",
    ],
    ekranlar: ["kurs-yaratish", "dastur"],
  },
  {
    id: "sertifikat",
    nom: "QR-kodli sertifikat",
    faktlar: [
      "Kursning hamma darsini tugatib, testlaridan o'tgan o'quvchi sertifikat oladi",
      "Sertifikatda QR-kod bor: skaner qilgan odam haqiqiyligini sayt sahifasida ko'radi",
      "Sertifikatni PDF qilib yuklab olsa va LinkedIn'ga qo'shsa bo'ladi",
    ],
    burchaklar: [
      "Ish beruvchi \"bu sertifikat rostmi?\" deb so'raganda",
      "Oddiy rasm-sertifikat bilan tekshiriladigan sertifikat farqi",
      "Kursni tugatgandan keyingi besh daqiqa: PDF, LinkedIn, QR",
    ],
    ekranlar: ["sertifikat", "tekshirish"],
  },
  {
    id: "python-kitob",
    nom: "Bepul Python kitobi",
    faktlar: [
      "\"Python: 30 ta mashq\" kitobi bepul, saytning o'zida o'qiladi, kirish uchun hisob kerak",
      "Unda 30 ta qisqa mashq bor, har biriga maslahat va tekshirilgan yechim berilgan; oxirida kichik o'yin yoziladi",
    ],
    burchaklar: [
      "Dasturlash darsini ko'rib, o'zi bir qator ham yozolmaydigan odam",
      "Kuniga bitta mashq: o'ttiz kunlik odat",
      "Birinchi mashq juft sonni topish, oxirgisi o'yin: yo'l qanday ko'rinadi",
    ],
    ekranlar: ["kitoblar"],
    shart: (f) => f.bepulKitob,
  },
  {
    id: "testlar",
    nom: "Har modul oxiridagi test",
    faktlar: [
      "Modul testidan o'tish uchun kamida 70 foiz to'g'ri javob kerak",
      "Javoblar tekshirilgach har savolga izoh chiqadi; testni qayta topshirsa bo'ladi",
    ],
    burchaklar: [
      "Darsni tushundim deb o'ylash bilan haqiqatan tushunish farqi",
      "Xato javob ham foydali: izohi bilan chiqadi",
      "Testdan o'tolmasa nima bo'ladi? Hech narsa, qayta urinadi",
    ],
    ekranlar: ["test", "test-natija"],
  },
  {
    id: "toxtagan-joy",
    nom: "To'xtagan joydan davom etish",
    faktlar: [
      "Kabinetda har kursning nechta darsi tugagani va \"O'qishni davom ettirish\" tugmasi turadi",
      "Boshlash va tugatish muddati yo'q, sotib olingan kurs ochiq qoladi",
    ],
    burchaklar: [
      "Kursni boshlab, ish ko'payib tashlab qo'ygan odam",
      "Kuniga bitta dars: bolalar uxlagandan keyingi yigirma daqiqa",
      "Muddatli kurs bilan muddatsiz kurs farqi",
    ],
    ekranlar: ["kabinet", "dars"],
  },
  {
    id: "ai-video-kurs",
    nom: "AI bilan video yaratish kursi",
    faktlar: [
      "Kurs to'rt modul: ssenariy va ovoz, Remotion bilan kodda video, Claude Code bilan avtomatlashtirish, generativ vizuallar va nashr",
      "Kurs o'zbek tilida, darajasi boshlang'ich",
    ],
    burchaklar: [
      "Montaj dasturida kechasi bilan o'tiradigan odam uchun boshqa yo'l",
      "Ssenariydan tayyor videogacha: to'rt qadam",
      "Videoni kod bilan yasash degani nima?",
    ],
    ekranlar: ["kurs", "dars", "kurslar"],
    shart: (f) => f.aiVideoKurs,
  },
  {
    id: "tillar",
    nom: "Sayt to'rt tilda",
    faktlar: ["Sayt menyusi va tugmalari o'zbek, ingliz, rus va turk tillarida; til tepadagi globus tugmasidan almashadi"],
    burchaklar: [
      "Bir oilada biri o'zbekcha, biri ruscha o'qiydi",
      "Inglizcha saytlarda tugma qidirib charchagan odam",
      "Bitta tugma: til almashishini ekranda ko'rsatish",
    ],
    ekranlar: ["bosh", "bosh-ru", "bosh-en"],
  },
  {
    id: "konspekt",
    nom: "Video, konspekt va fayllar bir joyda",
    faktlar: ["Dars sahifasida video ostida yozma konspekt turadi; darsga biriktirilgan fayllarni yuklab olsa bo'ladi"],
    burchaklar: [
      "Avtobusda ovozsiz: videoni ko'rolmasangiz, konspektni o'qing",
      "Slaydni skrinshot qilib yurgan odam",
      "Bitta dars sahifasida nimalar bor: tepadan pastga",
    ],
    ekranlar: ["dars", "eslatma"],
  },
  {
    id: "tez-kunda",
    nom: "Tez kunda chiqadigan kurslar",
    faktlar: ["Chiqmagan kurs sahifasida \"Joy band qilish\" tugmasi bor: kutish ro'yxatiga yoziladi, hali hech narsa sotilmaydi"],
    burchaklar: [
      "Oilaviy byudjet, mikroiqtisodiyot, AI: qaysi birini kutyapsiz?",
      "Kurs chiqqanini bilmay qolmaslik",
      "Ro'yxatdagi kurslardan bittasini tanlab, u qaysi savolga javob berishini aytish",
    ],
    ekranlar: ["tez-kunda", "kurslar"],
    shart: (f) => f.tezKunda,
  },
  {
    id: "kurs-dasturi",
    nom: "Muallif: kursni modullarga bo'lish",
    faktlar: [
      "Muallif kabinetida kurs modullarga, modul darslarga bo'linadi",
      "Har modulga test savollari, darslarga fayl qo'shsa bo'ladi",
    ],
    burchaklar: [
      "Boshida hammasi bor, lekin qayerdan boshlashni bilmaydigan mutaxassis",
      "Ikki soatlik ma'ruzani qisqa darslarga ajratish",
      "Kurs skeleti: modul, dars, test",
    ],
    ekranlar: ["dastur", "kurs-yaratish"],
  },
  {
    id: "shpargalkalar",
    nom: "SQL va Git shpargalkalari",
    faktlar: ["Materiallar sahifasida SQL va Git shpargalkalari PDF ko'rinishida turadi; saytga kirgan odam yuklab oladi"],
    burchaklar: [
      "Bitta Git buyrug'ini har safar qaytadan qidirish",
      "Ish stolida turadigan ikki varaq",
      "Yangi boshlovchi dasturchi birinchi hafta nimani qidiradi",
    ],
    ekranlar: ["materiallar"],
    shart: (f) => f.shpargalkalar,
  },
  {
    id: "pul-qaytarish",
    nom: "Pulni qaytarish sharti",
    faktlar: ["To'lovdan keyin 14 kun ichida, darslarning 20 foizidan ko'pi ko'rilmagan bo'lsa, pul qaytariladi"],
    burchaklar: [
      "\"Yoqmasa-chi?\" degan savolga ikki raqamli javob",
      "Kurs olishdan oldin tekshiradigan uch narsa, biri qaytarish sharti",
      "Kursni olib, birinchi darsdayoq o'ziniki emasligini tushungan odam",
    ],
    ekranlar: ["kurs", "kurslar"],
    // Onlayn to'lov yoqilmaguncha navbatga kirmaydi
    shart: (f) => f.click || f.payme,
  },
  {
    id: "tungi-rejim",
    nom: "Yorug' va qorong'i rejim",
    faktlar: ["Saytda yorug' va qorong'i ko'rinish bor, tepadagi quyosh tugmasi bilan almashadi; sayt telefonda ham ochiladi"],
    burchaklar: [
      "Kechasi o'qiydiganlar uchun",
      "Siz qaysi birisiz: yorug'mi, qorong'imi?",
      "Telefon bilan yotib dars ko'rish",
    ],
    ekranlar: ["kabinet", "kabinet-yorug"],
  },
];

/** Video qanday hikoya qilinishi ham almashib turadi, aks holda har kuni bir xil "muammo → yechim" chiqadi. */
export const SHAKLLAR = [
  "Kichik voqea: bitta odam, bitta aniq holat, oxirida yechim",
  "Ko'rsatib berish: hookdan keyin darhol ekranga o't, nima bosilsa nima bo'lishini ketma-ket ayt",
  "Savol-javob: odamlar beradigan bitta savol va unga qisqa, halol javob",
  "Oldin va keyin: ishni odatdagi usulda qilish bilan shu imkoniyat bilan qilishni yonma-yon qo'y",
];

/** "sertifikat" yoki "QR-kodli sertifikat" deb yozilsa o'sha imkoniyat. */
export const imkoniyatTop = (matn: string) => {
  const m = matn.trim().toLowerCase();
  return IMKONIYATLAR.find((x) => x.id === m || x.nom.toLowerCase() === m);
};

/**
 * Navbatdagi imkoniyat: hali chiqmagani, hammasi chiqqan bo'lsa eng eskisi.
 * `ishlatilgan`: oldingi postlarning imkoniyat id'lari, eskisidan yangisiga.
 */
export function keyingiImkoniyat(ishlatilgan: string[], f: Faktlar): Imkoniyat {
  const bor = IMKONIYATLAR.filter((x) => !x.shart || x.shart(f));
  return bor.reduce((a, b) => (ishlatilgan.lastIndexOf(b.id) < ishlatilgan.lastIndexOf(a.id) ? b : a));
}

export const burchak = (x: Imkoniyat, ishlatilgan: string[]) =>
  x.burchaklar[ishlatilgan.filter((id) => id === x.id).length % x.burchaklar.length];
