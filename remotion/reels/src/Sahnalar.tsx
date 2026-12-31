import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Soz, Tolov } from './malumot';
import { Fon, Sarlavha, Telefon, usePaydo } from './Qismlar';
import { Subtitr } from './Subtitr';
import { rang, shrift } from './uslub';

export type SahnaProps = { sozlar: Soz[]; davom: number; tolov: Tolov };
const matn = { fontFamily: shrift, color: rang.matn, letterSpacing: '-0.02em' } as const;
/** Matnda shu bilan boshlanadigan so'z aytiladigan soniya: harakat ovozga bog'lanadi. */
const payt = (sozlar: Soz[], bosh: string) => sozlar.find(s => s.matn.toLowerCase().startsWith(bosh))?.b ?? 0;

const BILIM = [
  { t: '5 yillik tajriba', x: 90, y: 300, r: -7 },
  { t: 'Tayyor slaydlar', x: 510, y: 420, r: 5 },
  { t: 'Konspektlar', x: 130, y: 560, r: 4 },
  { t: 'Dars rejalari', x: 560, y: 680, r: -6 },
];

export const Hook = ({ sozlar }: SahnaProps) => {
  const kadr = useCurrentFrame();
  const { fps } = useVideoConfig();
  const burilish = payt(sozlar, 'lekin');
  const p = usePaydo(burilish, 13);
  const zarba = Math.max(0, kadr - burilish * fps);
  const silkinish = zarba > 0 ? Math.sin(zarba * 1.7) * 26 * Math.exp(-zarba / 7) : 0;
  return (
    <AbsoluteFill>
      <Fon kuch={1 + p * 0.3} />
      {BILIM.map((b, i) => (
        <div
          key={b.t}
          style={{
            ...matn,
            position: 'absolute',
            left: b.x,
            top: b.y + Math.sin((kadr + i * 20) / 16) * 8 + p * 1500,
            padding: '26px 38px 30px',
            borderRadius: 28,
            backgroundColor: '#FFFFFF',
            color: '#0F172A',
            fontWeight: 800,
            fontSize: 50,
            transform: `rotate(${b.r + p * (i % 2 ? 40 : -40)}deg)`,
            boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
          }}
        >
          {b.t}
        </div>
      ))}
      <div
        style={{
          ...matn,
          position: 'absolute',
          top: 350,
          left: 110,
          right: 110,
          padding: '56px 0 70px',
          textAlign: 'center',
          borderRadius: 56,
          backgroundColor: rang.karta,
          border: `4px solid ${rang.pushti}`,
          opacity: Math.min(1, p * 2),
          transform: `translateX(${silkinish}px) scale(${interpolate(p, [0, 1], [1.7, 1])})`,
        }}
      >
        <div style={{ fontWeight: 600, fontSize: 48, color: rang.sokin }}>Bilimingizdan daromad</div>
        <div style={{ fontWeight: 800, fontSize: 210, lineHeight: 1.15 }}>0 so'm</div>
      </div>
      <Subtitr sozlar={sozlar} katta tepa={1010} />
    </AbsoluteFill>
  );
};

const CHAT = [
  { t: 'Yaxshi Python kursi bormi?', men: true },
  { t: 'Kitobning PDF havolasi kimda bor?', men: true },
  { t: 'Tepada tashlangan edi, qidiring', men: false },
  { t: 'Havola ochilmayapti', men: true },
  { t: '3 482 ta oʻqilmagan xabar', men: false },
];

export const Muammo = ({ sozlar }: SahnaProps) => {
  const kadr = useCurrentFrame();
  const { fps } = useVideoConfig();
  const yoqoldi = usePaydo(payt(sozlar, 'havola'), 12);
  return (
    <AbsoluteFill>
      <Fon kuch={0.4} />
      <div style={{ position: 'absolute', top: 270, left: 80, right: 80, display: 'flex', flexDirection: 'column', gap: 26, filter: `blur(${yoqoldi * 7}px)`, opacity: 1 - yoqoldi * 0.55 }}>
        {CHAT.map((x, i) => {
          const t = Math.min(1, Math.max(0, (kadr / fps - i * 0.55) / 0.16));
          return (
            <div
              key={x.t}
              style={{
                ...matn,
                alignSelf: x.men ? 'flex-end' : 'flex-start',
                maxWidth: 800,
                padding: '30px 40px 34px',
                borderRadius: 40,
                backgroundColor: x.men ? rang.pushti : rang.karta,
                fontWeight: 600,
                fontSize: 50,
                opacity: t,
                transform: `translateY(${(1 - t) * 50}px)`,
              }}
            >
              {x.t}
            </div>
          );
        })}
      </div>
      <div
        style={{
          ...matn,
          position: 'absolute',
          top: 590,
          left: 100,
          right: 100,
          padding: '44px 0 52px',
          textAlign: 'center',
          borderRadius: 40,
          backgroundColor: '#FFFFFF',
          color: '#0F172A',
          fontWeight: 800,
          fontSize: 84,
          opacity: Math.min(1, yoqoldi * 2),
          transform: `rotate(-4deg) scale(${interpolate(yoqoldi, [0, 1], [1.6, 1])})`,
        }}
      >
        Havola topilmadi
      </div>
      <Subtitr sozlar={sozlar} />
    </AbsoluteFill>
  );
};

export const Vada = ({ sozlar }: SahnaProps) => {
  const kitob = usePaydo(0, 14);
  const narx = usePaydo(payt(sozlar, 'oson'), 11);
  const ilm = usePaydo(payt(sozlar, 'ilm'), 12);
  const savob = usePaydo(payt(sozlar, 'savob'), 12);
  const belgi = (p: number) => ({ ...matn, padding: '20px 36px 26px', borderRadius: 28, fontWeight: 800, fontSize: 56, opacity: Math.min(1, p * 2), transform: `scale(${p})` });
  return (
    <AbsoluteFill>
      <Fon />
      <div
        style={{
          ...matn,
          position: 'absolute',
          top: 260,
          left: 325,
          width: 430,
          height: 560,
          borderRadius: '14px 36px 36px 14px',
          padding: '56px 44px',
          background: `linear-gradient(150deg, #EC4899, ${rang.toqPushti})`,
          boxShadow: 'inset 22px 0 0 rgba(0,0,0,0.22), 0 50px 120px rgba(0,0,0,0.6)',
          transform: `scale(${interpolate(kitob, [0, 1], [0.6, 1])}) rotate(${interpolate(kitob, [0, 1], [-18, -4])}deg)`,
        }}
      >
        <div style={{ paddingLeft: 14, fontWeight: 800, fontSize: 57, lineHeight: 1.08 }}>Sizning darsligingiz</div>
        <div style={{ position: 'absolute', left: 58, bottom: 52, fontWeight: 600, fontSize: 38 }}>Muallif: siz</div>
      </div>
      <div style={{ ...belgi(narx), position: 'absolute', top: 560, left: 600, backgroundColor: '#FFFFFF', color: '#0F172A', transform: `scale(${narx}) rotate(6deg)` }}>49 000 so'm</div>
      <div style={{ position: 'absolute', top: 880, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 28 }}>
        <div style={{ ...belgi(ilm), backgroundColor: rang.karta }}>Ilm ulashing</div>
        <div style={{ ...belgi(savob), backgroundColor: '#0F766E' }}>Savob oling</div>
      </div>
      <Subtitr sozlar={sozlar} katta tepa={1140} />
    </AbsoluteFill>
  );
};

export const Yechim = ({ sozlar, davom }: SahnaProps) => {
  const p = usePaydo(0, 13);
  return (
    <AbsoluteFill>
      <Fon />
      <Telefon fayl='kurslar.png' dan={0} gacha={1500} davom={davom} tepa={470} />
      <Img src={staticFile('brend/eelem-logo-on-dark.svg')} style={{ position: 'absolute', top: 270, left: 290, width: 500, transform: `scale(${interpolate(p, [0, 1], [1.5, 1])})`, opacity: p }} />
      <Subtitr sozlar={sozlar} />
    </AbsoluteFill>
  );
};

export const Kabinet = ({ sozlar, davom }: SahnaProps) => (
  <AbsoluteFill>
    <Fon />
    <Telefon fayl='kabinet.png' dan={640} gacha={1270} davom={davom * 0.5} />
    <Sarlavha>Shaxsiy kabinet</Sarlavha>
    <Subtitr sozlar={sozlar} />
  </AbsoluteFill>
);

const Belgi = ({ p }: { p: number }) => (
  <svg width='120' height='120' viewBox='0 0 120 120'>
    <circle cx='60' cy='60' r={58 * p} fill={rang.yashil} />
    <path d='M34 62 L53 80 L87 42' fill='none' stroke='#042F2E' strokeWidth='13' strokeLinecap='round' strokeLinejoin='round' strokeDasharray='90' strokeDashoffset={90 * (1 - p)} />
  </svg>
);

export const TolovSahna = ({ sozlar, tolov }: SahnaProps) => {
  const online = tolov === 'click-payme';
  const a = usePaydo(online ? payt(sozlar, 'click') : 0.1, 13);
  const b = usePaydo(online ? payt(sozlar, 'payme') : payt(sozlar, 'oddiy'), 13);
  const c = usePaydo(online ? payt(sozlar, 'tez') : payt(sozlar, 'karta'), 13);
  const karta = (p: number, tomon: number) => ({
    ...matn,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: 230,
    borderRadius: 48,
    fontWeight: 800,
    fontSize: 104,
    opacity: Math.min(1, p * 2),
    transform: `translateX(${(1 - p) * tomon}px)`,
  });
  return (
    <AbsoluteFill>
      <Fon />
      <Sarlavha>{online ? "Bir necha bosishda to'lov" : "Narx so'mda"}</Sarlavha>
      <div style={{ position: 'absolute', top: 520, left: 110, right: 110, display: 'flex', flexDirection: 'column', gap: 34 }}>
        <div style={{ ...karta(a, -900), backgroundColor: '#FFFFFF', color: '#0F172A' }}>{online ? 'Click' : "249 000 so'm"}</div>
        <div style={{ ...karta(b, 900), backgroundColor: rang.karta, border: `4px solid ${rang.chiziq}` }}>{online ? 'Payme' : 'Oddiy karta'}</div>
        <div style={{ alignSelf: 'center', height: 130, marginTop: 24 }}>
          <Belgi p={Math.min(1, c)} />
        </div>
      </div>
      <Subtitr sozlar={sozlar} />
    </AbsoluteFill>
  );
};

export const Muallif = ({ sozlar, davom }: SahnaProps) => {
  const kadr = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sayt = payt(sozlar, 'sayt');
  const tizim = payt(sozlar, "to'lov");
  const tayyor = payt(sozlar, 'hammasi');
  const qator = (nom: string, boshi: number, chiqish: number) => {
    const s = kadr / fps;
    const kir = Math.min(1, Math.max(0, (s - chiqish) / 0.18));
    const chiz = Math.min(1, Math.max(0, (s - boshi - 0.6) / 0.3));
    return (
      <div style={{ ...matn, position: 'relative', alignSelf: 'center', padding: '30px 48px 36px', borderRadius: 36, backgroundColor: rang.karta, border: `3px solid ${rang.chiziq}`, fontWeight: 800, fontSize: 66, opacity: kir * (1 - chiz * 0.35), transform: `translateY(${(1 - kir) * 60}px)` }}>
        {nom}
        <div style={{ position: 'absolute', left: 36, top: '52%', height: 10, borderRadius: 5, width: `calc((100% - 72px) * ${chiz})`, backgroundColor: '#FB7185' }} />
      </div>
    );
  };
  return (
    <AbsoluteFill>
      <Fon />
      <Sarlavha>Muallifmisiz?</Sarlavha>
      {kadr / fps < tayyor ? (
        <div style={{ position: 'absolute', top: 560, left: 60, right: 60, display: 'flex', flexDirection: 'column', gap: 44 }}>
          {qator('Sayt ochish', sayt, 0.35)}
          {qator("To'lov tizimi ulash", tizim, 0.65)}
        </div>
      ) : (
        <Telefon fayl='muallif.png' davom={davom} tepa={440} dan={60} gacha={60} boshi={tayyor} />
      )}
      <Subtitr sozlar={sozlar} />
    </AbsoluteFill>
  );
};

export const Cta = ({ sozlar }: SahnaProps) => {
  const kadr = useCurrentFrame();
  const p = usePaydo(0, 13);
  const h = usePaydo(payt(sozlar, 'havolaga') - 0.15, 12);
  const puls = 1 + Math.sin(kadr / 5) * 0.018;
  return (
    <AbsoluteFill>
      <Fon kuch={1.4} />
      <Img src={staticFile('brend/eelem-logo-on-dark.svg')} style={{ position: 'absolute', top: 330, left: 190, width: 700, transform: `scale(${interpolate(p, [0, 1], [0.8, 1])})`, opacity: p }} />
      <div style={{ ...matn, position: 'absolute', top: 630, left: 80, right: 80, textAlign: 'center', fontWeight: 600, fontSize: 56, lineHeight: 1.2, color: rang.sokin, opacity: p }}>
        Kurslar, kitoblar, darsliklar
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
      <div style={{ ...matn, position: 'absolute', top: 1050, left: 80, right: 80, textAlign: 'center', fontWeight: 600, fontSize: 48, color: rang.matn, opacity: h }}>eelem-client.vercel.app</div>
      <Subtitr sozlar={sozlar} />
    </AbsoluteFill>
  );
};
