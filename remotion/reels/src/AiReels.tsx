import { Fragment } from 'react';
import { Audio } from '@remotion/media';
import { linearTiming, TransitionSeries, type TransitionPresentation } from '@remotion/transitions';
import { fade } from '@remotion/transitions/fade';
import { slide } from '@remotion/transitions/slide';
import { wipe } from '@remotion/transitions/wipe';
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, type CalculateMetadataFunction } from 'remotion';
import type { Soz } from './malumot';
import { Fon, Sarlavha, Telefon, usePaydo } from './Qismlar';
import { Subtitr } from './Subtitr';
import { FPS, kartaMatni, MAVZULAR, MavzuKontekst, OTISH, shrift, useMavzu } from './uslub';

/**
 * Agent (Claude + ElevenLabs) har draft uchun yuboradigan moslashuvchan shablon.
 * Har sahna: tur, ekrandagi matn, ovoz fayli (public/ ichidagi yo'l) va so'z vaqtlari.
 * `korinish` (post raqami) rang, hook, ekran va o'tish turini tanlaydi: ketma-ket videolar bir xil chiqmaydi.
 */
export type AiSahnaTuri = 'Hook' | 'Fikr' | 'Royxat' | 'Ekran' | 'Cta';

/**
 * public/ekran/<nom>.jpg: saytning haqiqiy sahifalari, 390px enli telefonda.
 * dan/gacha: ko'rinadigan qism tepasi sahna boshida va oxirida, sahifa pikselida.
 * Nomlar agentdagi src/content/imkoniyatlar.ts EKRANLAR bilan bir xil.
 */
const EKRAN = {
  bosh: { dan: 0, gacha: 330 },
  'bosh-ru': { dan: 0, gacha: 330 },
  'bosh-en': { dan: 0, gacha: 330 },
  kurslar: { dan: 40, gacha: 760 },
  kurs: { dan: 250, gacha: 720 },
  'tez-kunda': { dan: 0, gacha: 820 },
  kitoblar: { dan: 300, gacha: 380 },
  materiallar: { dan: 60, gacha: 200 },
  dars: { dan: 0, gacha: 440 },
  eslatma: { dan: 190, gacha: 360 },
  test: { dan: 330, gacha: 760 },
  'test-natija': { dan: 20, gacha: 420 },
  kabinet: { dan: 40, gacha: 340 },
  'kabinet-yorug': { dan: 40, gacha: 340 },
  sertifikat: { dan: 60, gacha: 200 },
  tekshirish: { dan: 70, gacha: 140 },
  'kurs-yaratish': { dan: 60, gacha: 640 },
  dastur: { dan: 80, gacha: 210 },
} satisfies Record<string, { dan: number; gacha: number }>;
export type Ekran = keyof typeof EKRAN;

export type AiSahna = {
  tur: AiSahnaTuri;
  sarlavha: string;
  urgu?: string | null;
  bandlar?: string[];
  ekran?: Ekran | null;
  ovoz: string;
  oxiri: number;
  sozlar: Soz[];
};
export type AiReelsProps = { sahnalar: AiSahna[]; korinish?: number };

const yozuv = { fontFamily: shrift, letterSpacing: '-0.02em', fontWeight: 800 } as const;

/** Sahna uzunligi: ovoz oxiri + nafas, oxirgisidan tashqari hammasiga o'tish qo'shiladi. */
const kadrlar = (sahnalar: AiSahna[]) =>
  sahnalar.map((s, i) => Math.ceil((s.oxiri + (i === sahnalar.length - 1 ? 1.3 : 0.28)) * FPS) + (i < sahnalar.length - 1 ? OTISH : 0));

export const aiMetadata: CalculateMetadataFunction<AiReelsProps> = ({ props }) => {
  const k = kadrlar(props.sahnalar);
  return { durationInFrames: Math.max(FPS, k.reduce((a, b) => a + b, 0) - OTISH * (k.length - 1)), fps: FPS };
};

type P = { s: AiSahna; davom: number; n: number; birinchiEkran: Ekran };

/** Urg'u matni kartaga 1-2 qatorda sig'ishi uchun shrift o'lchami (karta ichki eni ~800px). */
const urguShrift = (t: string) => (t.length <= 7 ? 170 : t.length <= 11 ? 130 : t.length <= 16 ? 104 : 84);
/** Eng uzun so'z ham, butun matn ham sig'adigan o'lcham. */
const yirikShrift = (t: string, eni: number, eng: number) =>
  Math.min(eng, eni / (Math.max(...t.split(/\s+/).map(w => w.length)) * 0.6), t.length > 34 ? 104 : t.length > 22 ? 128 : eng);

// --- Hook: 4 xil ---

const HookKarta = ({ s }: P) => {
  const kadr = useCurrentFrame();
  const m = useMavzu();
  const p = usePaydo(0.1, 12);
  const zarba = kadr - 4;
  const silkinish = zarba > 0 ? Math.sin(zarba * 1.7) * 22 * Math.exp(-zarba / 7) : 0;
  return (
    <div
      style={{
        ...yozuv,
        position: 'absolute',
        top: 300,
        left: 100,
        right: 100,
        padding: '50px 40px 60px',
        textAlign: 'center',
        borderRadius: 56,
        backgroundColor: m.karta,
        color: kartaMatni(m),
        border: `4px solid ${m.urgu}`,
        opacity: Math.min(1, p * 2),
        transform: `translateX(${silkinish}px) scale(${interpolate(p, [0, 1], [1.5, 1])})`,
      }}
    >
      {s.urgu ? <div style={{ fontSize: urguShrift(s.urgu), lineHeight: 1.05, color: m.urguliMatn }}>{s.urgu}</div> : null}
      <div style={{ fontSize: s.urgu ? 60 : yirikShrift(s.sarlavha, 780, 120), lineHeight: 1.08, marginTop: s.urgu ? 18 : 0 }}>{s.sarlavha}</div>
    </div>
  );
};

const YirikSoz = ({ t, i, olcham, oxirgi }: { t: string; i: number; olcham: number; oxirgi: boolean }) => {
  const m = useMavzu();
  const p = usePaydo(0.04 + i * 0.09, 16);
  return (
    <span
      style={{
        display: 'inline-block',
        marginRight: olcham * 0.22,
        padding: oxirgi ? `0 ${olcham * 0.14}px ${olcham * 0.08}px` : 0,
        borderRadius: 24,
        backgroundColor: oxirgi ? m.urgu : 'transparent',
        color: oxirgi ? m.urguMatn : m.matn,
        opacity: Math.min(1, p * 2),
        transform: `translateY(${(1 - p) * 90}px)`,
      }}
    >
      {t}
    </span>
  );
};

/** Butun ekranni to'ldirgan, chapdan boshlanadigan so'zlar. */
const HookYirik = ({ s }: P) => {
  const m = useMavzu();
  const olcham = yirikShrift(s.sarlavha, 860, 190);
  const sozlar = s.sarlavha.split(/\s+/);
  return (
    <div style={{ ...yozuv, position: 'absolute', top: 280, left: 80, right: 80, height: 820, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
      {s.urgu ? <div style={{ fontSize: 64, color: m.urguliMatn, marginBottom: 26 }}>{s.urgu}</div> : null}
      <div style={{ fontSize: olcham, lineHeight: 1.08 }}>
        {sozlar.map((t, i) => (
          <YirikSoz key={i} t={t} i={i} olcham={olcham} oxirgi={i === sozlar.length - 1} />
        ))}
      </div>
    </div>
  );
};

/** Gap yozishmadagi xabar bo'lib keladi: avval uch nuqta, keyin matn. */
const HookXabar = ({ s }: P) => {
  const kadr = useCurrentFrame();
  const m = useMavzu();
  const p = usePaydo(0, 15);
  const q = usePaydo(0.35, 14);
  const pufak = { ...yozuv, maxWidth: 820, padding: '40px 50px 50px', borderRadius: 60 } as const;
  return (
    <div style={{ position: 'absolute', top: 330, left: 80, right: 80, display: 'flex', flexDirection: 'column', gap: 36 }}>
      <div style={{ ...pufak, alignSelf: 'flex-start', borderBottomLeftRadius: 12, backgroundColor: m.karta, color: kartaMatni(m), fontSize: yirikShrift(s.sarlavha, 700, 116), lineHeight: 1.1, opacity: Math.min(1, p * 2), transformOrigin: '0 100%', transform: `scale(${p})` }}>
        {s.sarlavha}
      </div>
      <div style={{ ...pufak, alignSelf: 'flex-end', borderBottomRightRadius: 12, backgroundColor: m.urgu, color: m.urguMatn, fontSize: 84, lineHeight: 1.1, opacity: Math.min(1, q * 2), transformOrigin: '100% 100%', transform: `scale(${q})` }}>
        {s.urgu ?? (
          <span style={{ display: 'flex', gap: 20, padding: '24px 6px 14px' }}>
            {[0, 1, 2].map(i => (
              <span key={i} style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: m.urguMatn, transform: `translateY(${Math.sin(kadr / 4 - i) * 10}px)` }} />
            ))}
          </span>
        )}
      </div>
    </div>
  );
};

/** Birinchi kadrdan saytning o'zi: shu videoda ochiladigan ekran katta ko'rinadi, savol uning ustida. */
const HookEkran = ({ s, davom, birinchiEkran }: P) => {
  const m = useMavzu();
  const p = usePaydo(0.08, 14);
  return (
    <>
      <Oyna ekran={birinchiEkran} davom={davom} tepa={230} balandlik={900} />
      <div style={{ ...yozuv, position: 'absolute', top: 560, left: 60, right: 60, padding: '38px 44px 50px', borderRadius: 44, textAlign: 'center', backgroundColor: m.urgu, color: m.urguMatn, fontSize: yirikShrift(s.sarlavha, 820, 124), lineHeight: 1.08, boxShadow: '0 30px 90px rgba(0,0,0,0.5)', opacity: Math.min(1, p * 2), transform: `rotate(-3deg) scale(${interpolate(p, [0, 1], [1.4, 1])})` }}>
        {s.sarlavha}
      </div>
    </>
  );
};

const HOOKLAR = [HookYirik, HookEkran, HookXabar, HookKarta];

const Hook = (x: P) => {
  const Tur = HOOKLAR[x.n % HOOKLAR.length];
  return (
    <AbsoluteFill>
      <Fon kuch={1.3} />
      <Tur {...x} />
      <Subtitr sozlar={x.s.sozlar} katta tepa={1240} />
    </AbsoluteFill>
  );
};

// --- Fikr: 2 xil ---

const Fikr = ({ s, n }: P) => {
  const m = useMavzu();
  const p = usePaydo(0.25, 13);
  const ochiq = n % 2 === 1;
  return (
    <AbsoluteFill>
      <Fon />
      {ochiq && s.urgu ? (
        <div style={{ ...yozuv, position: 'absolute', top: 300, left: 80, right: 80, height: 800, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 30 }}>
          <div style={{ fontSize: yirikShrift(s.urgu, 880, 250), lineHeight: 1, color: m.urguliMatn, transformOrigin: '0 50%', transform: `scale(${interpolate(p, [0, 1], [0.6, 1])})`, opacity: Math.min(1, p * 2) }}>{s.urgu}</div>
          <div style={{ fontSize: 84, lineHeight: 1.1, color: m.matn }}>{s.sarlavha}</div>
        </div>
      ) : (
        <>
          <Sarlavha tepa={s.urgu ? 250 : 520}>{s.sarlavha}</Sarlavha>
          {s.urgu ? (
            <div
              style={{
                ...yozuv,
                position: 'absolute',
                top: 620,
                left: 120,
                right: 120,
                padding: '44px 20px 54px',
                textAlign: 'center',
                borderRadius: 48,
                backgroundColor: m.urgu,
                color: m.urguMatn,
                fontSize: Math.min(130, urguShrift(s.urgu)),
                lineHeight: 1.05,
                opacity: Math.min(1, p * 2),
                transform: `scale(${interpolate(p, [0, 1], [0.7, 1])}) rotate(${(1 - p) * -6}deg)`,
              }}
            >
              {s.urgu}
            </div>
          ) : null}
        </>
      )}
      <Subtitr sozlar={s.sozlar} />
    </AbsoluteFill>
  );
};

// --- Ro'yxat: belgi yoki raqam bilan ---

const Belgi = ({ p, raqam }: { p: number; raqam?: number }) => {
  const m = useMavzu();
  // To'q sariq mavzuda urg'u ham, karta ham qora: belgi fon rangida bo'ladi
  const [fon, ichi] = m.urgu === m.karta ? [m.fon, '#000000'] : [m.urgu, m.urguMatn];
  if (raqam) {
    return <span style={{ flexShrink: 0, width: 92, height: 92, borderRadius: 28, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: fon, color: ichi, fontSize: 60, transform: `scale(${p})` }}>{raqam}</span>;
  }
  return (
    <svg width='84' height='84' viewBox='0 0 120 120' style={{ flexShrink: 0 }}>
      <circle cx='60' cy='60' r={58 * p} fill={fon} />
      <path d='M34 62 L53 80 L87 42' fill='none' stroke={ichi} strokeWidth='13' strokeLinecap='round' strokeLinejoin='round' strokeDasharray='90' strokeDashoffset={90 * (1 - p)} />
    </svg>
  );
};

const Band = ({ t, soniya, tomon, raqam }: { t: string; soniya: number; tomon: number; raqam?: number }) => {
  const m = useMavzu();
  const p = usePaydo(soniya, 13);
  return (
    <div
      style={{
        ...yozuv,
        display: 'flex',
        alignItems: 'center',
        gap: 30,
        padding: '30px 40px 36px',
        borderRadius: 40,
        backgroundColor: m.karta,
        color: kartaMatni(m),
        border: `3px solid ${m.chiziq}`,
        fontSize: 62,
        lineHeight: 1.1,
        opacity: Math.min(1, p * 2),
        transform: `translateX(${(1 - p) * tomon}px)`,
      }}
    >
      <Belgi p={Math.min(1, p)} raqam={raqam} />
      <span>{t}</span>
    </div>
  );
};

const Royxat = ({ s, n }: P) => {
  const bandlar = (s.bandlar ?? []).slice(0, 4);
  // Bandlar ovoz davomida teng oraliqda chiqadi
  const qadam = Math.max(0.35, (s.oxiri - 0.3) / Math.max(1, bandlar.length));
  return (
    <AbsoluteFill>
      <Fon />
      <Sarlavha>{s.sarlavha}</Sarlavha>
      <div style={{ position: 'absolute', top: 560, left: 90, right: 90, display: 'flex', flexDirection: 'column', gap: 30 }}>
        {bandlar.map((t, i) => (
          <Band key={i} t={t} soniya={0.25 + i * qadam} tomon={i % 2 ? 900 : -900} raqam={n % 2 ? i + 1 : undefined} />
        ))}
      </div>
      <Subtitr sozlar={s.sozlar} />
    </AbsoluteFill>
  );
};

// --- Ekran: tik telefon, qiya telefon yoki yaqindan ---

const fayl = (e: Ekran) => `${e}.jpg`;

/** Telefonsiz, butun enga kattalashtirilgan sahifa: mayda yozuvlar ham o'qiladi. */
const Oyna = ({ ekran, davom, tepa, balandlik }: { ekran: Ekran; davom: number; tepa: number; balandlik: number }) => {
  const kadr = useCurrentFrame();
  const m = useMavzu();
  const p = usePaydo(0, 18);
  const k = 960 / 390;
  const { dan, gacha } = EKRAN[ekran];
  // dan/gacha telefonga (540px ko'rinadi) mos; oynada kamroq joy ko'rinadi, shuning uchun uzoqroq suriladi
  const qoldiq = Math.max(0, 540 - balandlik / k);
  const y = interpolate(kadr, [12, davom], [dan, gacha + qoldiq], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic) });
  return (
    <div style={{ position: 'absolute', top: tepa, left: 60, width: 960, height: balandlik, borderRadius: 52, overflow: 'hidden', backgroundColor: '#000000', boxShadow: `0 0 0 5px ${m.urgu}, 0 40px 120px rgba(0,0,0,0.35)`, opacity: Math.min(1, p * 2), transform: `translateY(${(1 - p) * 260}px)` }}>
      <Img src={staticFile(`ekran/${fayl(ekran)}`)} style={{ width: '100%', transform: `translateY(${-y * k}px)` }} />
    </div>
  );
};

const EkranSahna = ({ s, davom, n }: P) => {
  const ekran = s.ekran ?? 'kurslar';
  const { dan, gacha } = EKRAN[ekran];
  const k = 628 / 390; // telefon ramkasining ichki eni
  return (
    <AbsoluteFill>
      <Fon />
      {n % 3 === 1 ? (
        <Oyna ekran={ekran} davom={davom} tepa={490} balandlik={750} />
      ) : (
        <Telefon fayl={fayl(ekran)} dan={dan * k} gacha={gacha * k} davom={davom} tepa={480} qiya={n % 3 === 2} />
      )}
      <Sarlavha>{s.sarlavha}</Sarlavha>
      <Subtitr sozlar={s.sozlar} />
    </AbsoluteFill>
  );
};

const Cta = ({ s }: P) => {
  const kadr = useCurrentFrame();
  const m = useMavzu();
  const p = usePaydo(0, 13);
  const h = usePaydo(Math.min(0.8, s.oxiri / 3), 12);
  const puls = 1 + Math.sin(kadr / 5) * 0.018;
  return (
    <AbsoluteFill>
      <Fon kuch={1.4} />
      <div style={{ position: 'absolute', top: 300, left: 130, width: 820, padding: '40px 60px', boxSizing: 'border-box', borderRadius: 56, backgroundColor: m.logoKarta ? m.karta : 'transparent', transform: `scale(${interpolate(p, [0, 1], [0.8, 1])})`, opacity: p }}>
        <Img src={staticFile(`brend/eelem-logo-on-${m.logo}.svg`)} style={{ display: 'block', width: '100%' }} />
      </div>
      <div style={{ ...yozuv, position: 'absolute', top: 630, left: 80, right: 80, textAlign: 'center', fontWeight: 600, fontSize: 56, lineHeight: 1.2, color: m.sokin, opacity: p }}>
        {s.sarlavha}
      </div>
      <div
        style={{
          ...yozuv,
          position: 'absolute',
          top: 800,
          left: 120,
          right: 120,
          padding: '48px 0 58px',
          textAlign: 'center',
          borderRadius: 48,
          backgroundColor: m.urgu,
          color: m.urguMatn,
          fontSize: 88,
          opacity: Math.min(1, h * 2),
          transform: `scale(${h * puls})`,
        }}
      >
        Havola profilda
      </div>
      <div style={{ ...yozuv, position: 'absolute', top: 1050, left: 80, right: 80, textAlign: 'center', fontWeight: 600, fontSize: 48, color: m.matn, opacity: h }}>
        eelem-client.vercel.app
      </div>
      <Subtitr sozlar={s.sozlar} />
    </AbsoluteFill>
  );
};

const KORINISH: Record<AiSahnaTuri, (p: P) => React.JSX.Element> = { Hook, Fikr, Royxat, Ekran: EkranSahna, Cta };

const otish = (n: number, i: number) =>
  [slide({ direction: i % 2 ? 'from-bottom' : 'from-right' }), wipe({ direction: i % 2 ? 'from-left' : 'from-top-right' }), fade()][n % 3] as TransitionPresentation<Record<string, unknown>>;

export const AiReels = ({ sahnalar, korinish = 0 }: AiReelsProps) => {
  const k = kadrlar(sahnalar);
  const mavzu = MAVZULAR[korinish % MAVZULAR.length];
  const birinchiEkran = sahnalar.find(s => s.ekran)?.ekran ?? 'bosh';
  return (
    <MavzuKontekst.Provider value={mavzu}>
      <AbsoluteFill style={{ backgroundColor: mavzu.fon }}>
        <TransitionSeries>
          {sahnalar.map((s, i) => {
            const Sahna = KORINISH[s.tur] ?? Fikr;
            return (
              <Fragment key={i}>
                {i > 0 && <TransitionSeries.Transition timing={linearTiming({ durationInFrames: OTISH })} presentation={otish(korinish, i)} />}
                <TransitionSeries.Sequence durationInFrames={k[i]} name={`${i + 1}-${s.tur}`}>
                  <Sahna s={s} davom={k[i]} n={korinish} birinchiEkran={birinchiEkran} />
                  <Audio src={staticFile(s.ovoz)} />
                </TransitionSeries.Sequence>
              </Fragment>
            );
          })}
        </TransitionSeries>
      </AbsoluteFill>
    </MavzuKontekst.Provider>
  );
};
