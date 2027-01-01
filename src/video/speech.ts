import type { Soz } from "./tts.js";

/**
 * Ikki xil matn bor: subtitr (oddiy imlo, ekranda) va nutq (ElevenLabs o'qiydi: [teg], KATTA urg'u, "..." pauza).
 * Bu fayl nutq matnini tayyorlaydi va undagi vaqtlarni subtitr so'zlariga o'tkazadi.
 */

/** Diktor noto'g'ri o'qiydigan nomlar. Qo'shimchalar (Eelem'da, Click'da) saqlanadi. "Elem" ni egasi tinglab tanlagan. */
const TALAFFUZ: [RegExp, string][] = [
  [/(?<!\p{L})eelem/giu, "Elem"],
  [/(?<!\p{L})click/giu, "Klik"],
  [/(?<!\p{L})payme/giu, "Peymi"],
];

const TEG = /\[[^\]]*\]/g;
const sozlarga = (t: string) => t.split(/\s+/).filter((s) => /[\p{L}\p{N}]/u.test(s));

export const tegsiz = (t: string) => t.replace(TEG, " ").replace(/\s+/g, " ").trim();

/** O'zbekcha o' va g' dagi har xil belgilar bitta ' ga keltiriladi, bo'lmasa diktor so'zni bo'lib o'qiydi. */
const apostrof = (t: string) => t.replace(/[ʻʼ‘’`´]/g, "'");

/** ElevenLabs'ga ketadigan matn. Nutq yo'q yoki subtitrdan boshqa gap bo'lsa, subtitr matni o'qiladi. */
export function nutqMatni(voiceover: string, speech?: string | null): string {
  let t = speech?.trim() || voiceover;
  const farq = Math.abs(sozlarga(tegsiz(t)).length - sozlarga(voiceover).length);
  // Raqamlar so'z bilan yozilganda ("249 000" -> "ikki yuz qirq to'qqiz ming") farq tabiiy
  if (farq > 2 && !/\d/.test(voiceover)) t = voiceover;
  t = apostrof(t).replace(/…/g, "...");
  for (const [re, almash] of TALAFFUZ) t = t.replace(re, (m) => (m === m.toUpperCase() ? almash.toUpperCase() : almash));
  return t.replace(/\s+/g, " ").trim();
}

export interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

/** ElevenLabs qaytargan harf vaqtlaridan so'z vaqtlari. [teg] ichidagi harflar tashlanadi. Yaroqsiz bo'lsa null. */
export function alignmentSozlari(a: Alignment | null | undefined): Soz[] | null {
  const n = a?.characters?.length;
  if (!a || !n || a.character_start_times_seconds?.length !== n || a.character_end_times_seconds?.length !== n) return null;
  const natija: Soz[] = [];
  let joriy: Soz | null = null;
  let teg = false;
  const yop = () => {
    if (joriy && /[\p{L}\p{N}]/u.test(joriy.matn)) natija.push(joriy);
    joriy = null;
  };
  for (let i = 0; i < n; i++) {
    const h = a.characters[i];
    if (h === "[") { yop(); teg = true; continue; }
    if (h === "]") { teg = false; continue; }
    if (teg) continue;
    if (/^\s*$/.test(h)) { yop(); continue; }
    const b = a.character_start_times_seconds[i];
    const o = a.character_end_times_seconds[i];
    if (!Number.isFinite(b) || !Number.isFinite(o)) return null;
    if (joriy) { (joriy as Soz).matn += h; (joriy as Soz).o = o; }
    else joriy = { matn: h, b, o };
  }
  yop();
  if (!natija.length || natija.some((s, i) => s.o < s.b || (i > 0 && s.b < natija[i - 1].b))) return null;
  return natija;
}

export const vazn = (soz: string) => soz.replace(/[^\p{L}\p{N}]/gu, "").length + 1.5;
const yaxlit = (x: number) => Number(x.toFixed(2));

/** Aytilgan so'zlar vaqtini subtitr so'zlariga o'tkazadi: soni teng bo'lsa birma-bir, bo'lmasa uzunligiga mutanosib. */
export function subtitrgaOtkaz(aytilgan: Soz[], voiceover: string): Soz[] {
  // Faqat tinish belgisidan iborat bo'lak ("—") oldingi so'zga qo'shiladi
  const ekran = voiceover.split(/\s+/).filter(Boolean).reduce<string[]>((a, s) => {
    if (/[\p{L}\p{N}]/u.test(s) || !a.length) a.push(s);
    else a[a.length - 1] += ` ${s}`;
    return a;
  }, []);
  if (ekran.length === aytilgan.length) return ekran.map((matn, i) => ({ matn, b: yaxlit(aytilgan[i].b), o: yaxlit(aytilgan[i].o) }));

  // Ulush (0..1) -> vaqt: pauzalar o'z joyida qoladi
  const jami = aytilgan.reduce((a, s) => a + vazn(s.matn), 0);
  const vaqt = (ulush: number) => {
    let qoldi = ulush * jami;
    for (const s of aytilgan) {
      const v = vazn(s.matn);
      if (qoldi < v - 1e-9) return s.b + ((s.o - s.b) * qoldi) / v;
      qoldi -= v;
    }
    return aytilgan.at(-1)!.o;
  };
  const ekranJami = ekran.reduce((a, s) => a + vazn(s), 0);
  let t = 0;
  return ekran.map((matn) => {
    const b = vaqt(t / ekranJami);
    t += vazn(matn);
    return { matn, b: yaxlit(b), o: yaxlit(Math.max(b, vaqt(t / ekranJami))) };
  });
}
