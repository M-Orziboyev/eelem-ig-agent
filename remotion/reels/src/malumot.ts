import ssenariy from '../ssenariy.json';
import vaqt from './vaqt.json';
import { FPS, OTISH } from './uslub';

export type Tolov = 'karta' | 'click-payme';
export type Soz = { matn: string; b: number; o: number };
export type SahnaTuri = 'Hook' | 'Muammo' | 'Vada' | 'Yechim' | 'Kabinet' | 'Tolov' | 'Muallif' | 'Cta';

const vaqtlar = vaqt as Record<string, { oxiri: number; sozlar: Soz[] }>;

/** Tanlangan to'lov variantidagi sahnalar, uzunligi ovozdan olinadi. */
export const sahnalar = (tolov: Tolov) =>
  ssenariy.sahnalar
    .filter(s => !('variant' in s) || s.variant === tolov)
    .map((s, i, hammasi) => {
      const { oxiri, sozlar } = vaqtlar[s.id];
      const nafas = i === hammasi.length - 1 ? 1.3 : 0.28;
      return { id: s.id, tur: s.tur as SahnaTuri, sozlar, kadr: Math.ceil((oxiri + nafas) * FPS) + (i < hammasi.length - 1 ? OTISH : 0) };
    });

export const jamiKadr = (tolov: Tolov) => {
  const s = sahnalar(tolov);
  return s.reduce((a, b) => a + b.kadr, 0) - OTISH * (s.length - 1);
};
