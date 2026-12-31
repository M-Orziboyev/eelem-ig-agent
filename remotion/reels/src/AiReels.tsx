import { Fragment } from 'react';
import { Audio } from '@remotion/media';
import { linearTiming, TransitionSeries } from '@remotion/transitions';
import { slide } from '@remotion/transitions/slide';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, type CalculateMetadataFunction } from 'remotion';
import type { Soz } from './malumot';
import { Fon, Sarlavha, Telefon, usePaydo } from './Qismlar';
import { Subtitr } from './Subtitr';
import { FPS, OTISH, rang, shrift } from './uslub';

/**
 * Agent (Claude + ElevenLabs) har draft uchun yuboradigan moslashuvchan shablon.
 * Har sahna: tur, ekrandagi matn, ovoz fayli (public/ ichidagi yo'l) va so'z vaqtlari.
 */
export type AiSahnaTuri = 'Hook' | 'Fikr' | 'Royxat' | 'Ekran' | 'Cta';
export type Ekran = 'kabinet' | 'kurslar' | 'muallif';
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
export type AiReelsProps = { sahnalar: AiSahna[] };

const matn = { fontFamily: shrift, color: rang.matn, letterSpacing: '-0.02em' } as const;

/** Sahna uzunligi: ovoz oxiri + nafas, oxirgisidan tashqari hammasiga o'tish qo'shiladi. */
const kadrlar = (sahnalar: AiSahna[]) =>
  sahnalar.map((s, i) => Math.ceil((s.oxiri + (i === sahnalar.length - 1 ? 1.3 : 0.28)) * FPS) + (i < sahnalar.length - 1 ? OTISH : 0));

export const aiMetadata: CalculateMetadataFunction<AiReelsProps> = ({ props }) => {
  const k = kadrlar(props.sahnalar);
  return { durationInFrames: Math.max(FPS, k.reduce((a, b) => a + b, 0) - OTISH * (k.length - 1)), fps: FPS };
};

type P = { s: AiSahna; davom: number };

/** Urg'u matni kartaga 1-2 qatorda sig'ishi uchun shrift o'lchami (karta ichki eni ~800px). */
const urguShrift = (t: string) => (t.length <= 7 ? 170 : t.length <= 11 ? 130 : t.length <= 16 ? 104 : 84);

const Hook = ({ s }: P) => {
  const kadr = useCurrentFrame();
  const p = usePaydo(0.1, 12);
  const zarba = kadr - 4;
  const silkinish = zarba > 0 ? Math.sin(zarba * 1.7) * 22 * Math.exp(-zarba / 7) : 0;
  return (
    <AbsoluteFill>
      <Fon kuch={1.3} />
      <div
        style={{
          ...matn,
          position: 'absolute',
          top: 300,
          left: 100,
          right: 100,
          padding: '50px 40px 60px',
          textAlign: 'center',
          borderRadius: 56,
          backgroundColor: rang.karta,
          border: `4px solid ${rang.pushti}`,
          opacity: Math.min(1, p * 2),
          transform: `translateX(${silkinish}px) scale(${interpolate(p, [0, 1], [1.5, 1])})`,
        }}
      >
        {s.urgu ? <div style={{ fontWeight: 800, fontSize: urguShrift(s.urgu), lineHeight: 1.05, color: rang.ochPushti }}>{s.urgu}</div> : null}
        <div style={{ fontWeight: 800, fontSize: s.urgu ? 60 : 96, lineHeight: 1.08, marginTop: s.urgu ? 18 : 0 }}>{s.sarlavha}</div>
      </div>
      <Subtitr sozlar={s.sozlar} katta tepa={1150} />
    </AbsoluteFill>
  );
};

const Fikr = ({ s }: P) => {
  const p = usePaydo(0.25, 13);
  return (
    <AbsoluteFill>
      <Fon />
      <Sarlavha>{s.sarlavha}</Sarlavha>
      {s.urgu ? (
        <div
          style={{
            ...matn,
            position: 'absolute',
            top: 620,
            left: 120,
            right: 120,
            padding: '44px 0 54px',
            textAlign: 'center',
            borderRadius: 48,
            backgroundColor: '#FFFFFF',
            color: '#0F172A',
            fontWeight: 800,
            fontSize: Math.min(112, urguShrift(s.urgu)),
            lineHeight: 1.05,
            boxShadow: '0 30px 90px rgba(0,0,0,0.45)',
            opacity: Math.min(1, p * 2),
            transform: `scale(${interpolate(p, [0, 1], [0.7, 1])}) rotate(${(1 - p) * -6}deg)`,
          }}
        >
          {s.urgu}
        </div>
      ) : null}
      <Subtitr sozlar={s.sozlar} />
    </AbsoluteFill>
  );
};

const Belgi = ({ p }: { p: number }) => (
  <svg width='84' height='84' viewBox='0 0 120 120' style={{ flexShrink: 0 }}>
    <circle cx='60' cy='60' r={58 * p} fill={rang.yashil} />
    <path d='M34 62 L53 80 L87 42' fill='none' stroke='#042F2E' strokeWidth='13' strokeLinecap='round' strokeLinejoin='round' strokeDasharray='90' strokeDashoffset={90 * (1 - p)} />
  </svg>
);

const Band = ({ t, soniya, tomon }: { t: string; soniya: number; tomon: number }) => {
  const p = usePaydo(soniya, 13);
  return (
    <div
      style={{
        ...matn,
        display: 'flex',
        alignItems: 'center',
        gap: 30,
        padding: '30px 40px 36px',
        borderRadius: 40,
        backgroundColor: rang.karta,
        border: `3px solid ${rang.chiziq}`,
        fontWeight: 800,
        fontSize: 62,
        lineHeight: 1.1,
        opacity: Math.min(1, p * 2),
        transform: `translateX(${(1 - p) * tomon}px)`,
      }}
    >
      <Belgi p={Math.min(1, p)} />
      <span>{t}</span>
    </div>
  );
};

const Royxat = ({ s }: P) => {
  const bandlar = (s.bandlar ?? []).slice(0, 4);
  // Bandlar ovoz davomida teng oraliqda chiqadi
  const qadam = Math.max(0.35, (s.oxiri - 0.3) / Math.max(1, bandlar.length));
  return (
    <AbsoluteFill>
      <Fon />
      <Sarlavha>{s.sarlavha}</Sarlavha>
      <div style={{ position: 'absolute', top: 560, left: 90, right: 90, display: 'flex', flexDirection: 'column', gap: 30 }}>
        {bandlar.map((t, i) => (
          <Band key={i} t={t} soniya={0.25 + i * qadam} tomon={i % 2 ? 900 : -900} />
        ))}
      </div>
      <Subtitr sozlar={s.sozlar} />
    </AbsoluteFill>
  );
};

const EKRAN: Record<Ekran, { fayl: string; dan: number; gacha: number }> = {
  kabinet: { fayl: 'kabinet.png', dan: 640, gacha: 1270 },
  kurslar: { fayl: 'kurslar.png', dan: 0, gacha: 1500 },
  muallif: { fayl: 'muallif.png', dan: 60, gacha: 60 },
};

const EkranSahna = ({ s, davom }: P) => {
  const e = EKRAN[s.ekran ?? 'kurslar'];
  return (
    <AbsoluteFill>
      <Fon />
      <Telefon fayl={e.fayl} dan={e.dan} gacha={e.gacha} davom={davom} tepa={470} />
      <Sarlavha>{s.sarlavha}</Sarlavha>
      <Subtitr sozlar={s.sozlar} />
    </AbsoluteFill>
  );
};

const Cta = ({ s }: P) => {
  const kadr = useCurrentFrame();
  const p = usePaydo(0, 13);
  const h = usePaydo(Math.min(0.8, s.oxiri / 3), 12);
  const puls = 1 + Math.sin(kadr / 5) * 0.018;
  return (
    <AbsoluteFill>
      <Fon kuch={1.4} />
      <Img src={staticFile('brend/eelem-logo-on-dark.svg')} style={{ position: 'absolute', top: 330, left: 190, width: 700, transform: `scale(${interpolate(p, [0, 1], [0.8, 1])})`, opacity: p }} />
      <div style={{ ...matn, position: 'absolute', top: 630, left: 80, right: 80, textAlign: 'center', fontWeight: 600, fontSize: 56, lineHeight: 1.2, color: rang.sokin, opacity: p }}>
        {s.sarlavha}
      </div>
      <div
        style={{
          ...matn,
          position: 'absolute',
          top: 800,
          left: 120,
          right: 120,
          padding: '48px 0 58px',
          textAlign: 'center',
          borderRadius: 48,
          backgroundColor: rang.pushti,
          fontWeight: 800,
          fontSize: 88,
          boxShadow: '0 30px 100px rgba(219,39,119,0.55)',
          opacity: Math.min(1, h * 2),
          transform: `scale(${h * puls})`,
        }}
      >
        Havola profilda
      </div>
      <div style={{ ...matn, position: 'absolute', top: 1050, left: 80, right: 80, textAlign: 'center', fontWeight: 600, fontSize: 48, color: rang.matn, opacity: h }}>
        eelem-client.vercel.app
      </div>
      <Subtitr sozlar={s.sozlar} />
    </AbsoluteFill>
  );
};

const KORINISH: Record<AiSahnaTuri, (p: P) => React.JSX.Element> = { Hook, Fikr, Royxat, Ekran: EkranSahna, Cta };

export const AiReels = ({ sahnalar }: AiReelsProps) => {
  const k = kadrlar(sahnalar);
  return (
    <AbsoluteFill style={{ backgroundColor: rang.fon }}>
      <TransitionSeries>
        {sahnalar.map((s, i) => {
          const Sahna = KORINISH[s.tur] ?? Fikr;
          return (
            <Fragment key={i}>
              {i > 0 && (
                <TransitionSeries.Transition
                  timing={linearTiming({ durationInFrames: OTISH })}
                  presentation={slide({ direction: i % 2 ? 'from-bottom' : 'from-right' })}
                />
              )}
              <TransitionSeries.Sequence durationInFrames={k[i]} name={`${i + 1}-${s.tur}`}>
                <Sahna s={s} davom={k[i]} />
                <Audio src={staticFile(s.ovoz)} />
              </TransitionSeries.Sequence>
            </Fragment>
          );
        })}
      </TransitionSeries>
    </AbsoluteFill>
  );
};
