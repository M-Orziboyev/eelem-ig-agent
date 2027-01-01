import { createContext, useContext } from 'react';
import { continueRender, delayRender, staticFile } from 'remotion';

export const FPS = 30;
export const OTISH = 7; // sahnalar orasidagi o'tish, kadr
export const rang = {
  fon: '#070B14',
  karta: '#111A2E',
  chiziq: '#26334D',
  matn: '#F8FAFC',
  sokin: '#CBD5E1',
  pushti: '#DB2777',
  ochPushti: '#F9A8D4',
  toqPushti: '#831843',
  yashil: '#14B8A6',
};

/** Bitta videoning ranglari. `urgu` fonida doim `urguMatn` yoziladi. */
export type Mavzu = {
  fon: string;
  nur: string;
  naqsh: 'nur' | 'katak' | 'chiziq' | 'nuqta';
  karta: string;
  chiziq: string;
  matn: string;
  sokin: string;
  urgu: string;
  urguMatn: string;
  /** Urg'u rangidagi yirik matn (fon ustida). */
  urguliMatn: string;
  /** Subtitr ostidagi soya: to'q fonda qora, och fonda yo'q. */
  soya: string;
  logo: 'dark' | 'light';
  /** Fon logotip chaqmog'i bilan bir xil rangda: logotip karta ustida turadi. */
  logoKarta?: boolean;
};

/** Launch reel'ning eski ko'rinishi: provider bo'lmasa shu ishlaydi. */
const asl: Mavzu = {
  fon: rang.fon, nur: 'rgba(219,39,119,0.42)', naqsh: 'nur', karta: rang.karta, chiziq: rang.chiziq, matn: rang.matn, sokin: rang.sokin,
  urgu: rang.pushti, urguMatn: '#F8FAFC', urguliMatn: rang.ochPushti, soya: '0 4px 24px rgba(0,0,0,0.85)', logo: 'dark',
};

/** Brend rangi (#FF571F) hammasida bor, lekin har video lentada boshqacha ko'rinadi. */
export const MAVZULAR: Mavzu[] = [
  { fon: '#0A0A0A', nur: 'rgba(255,87,31,0.38)', naqsh: 'nur', karta: '#171717', chiziq: '#333333', matn: '#FFFFFF', sokin: '#D4D4D8', urgu: '#FF571F', urguMatn: '#000000', urguliMatn: '#FF7A4B', soya: '0 4px 24px rgba(0,0,0,0.85)', logo: 'dark' },
  { fon: '#FFFFFF', nur: 'rgba(10,10,10,0.07)', naqsh: 'katak', karta: '#FFF3EE', chiziq: '#FFC4AE', matn: '#0A0A0A', sokin: '#3F3F46', urgu: '#FF571F', urguMatn: '#000000', urguliMatn: '#C23A0A', soya: 'none', logo: 'light' },
  { fon: '#10204A', nur: 'rgba(255,255,255,0.07)', naqsh: 'nuqta', karta: '#1B3070', chiziq: '#3A54A8', matn: '#FFFFFF', sokin: '#CDD8FF', urgu: '#FFC42E', urguMatn: '#10204A', urguliMatn: '#FFC42E', soya: '0 4px 24px rgba(5,10,30,0.85)', logo: 'dark' },
  { fon: '#FF571F', nur: 'rgba(0,0,0,0.07)', naqsh: 'chiziq', karta: '#0A0A0A', chiziq: '#0A0A0A', matn: '#0A0A0A', sokin: '#0A0A0A', urgu: '#0A0A0A', urguMatn: '#FFFFFF', urguliMatn: '#FFFFFF', soya: 'none', logo: 'dark', logoKarta: true },
  { fon: '#0B3B2E', nur: 'rgba(190,242,100,0.20)', naqsh: 'nur', karta: '#114D3D', chiziq: '#2B7A63', matn: '#FFFFFF', sokin: '#CFEBDD', urgu: '#BEF264', urguMatn: '#0B3B2E', urguliMatn: '#BEF264', soya: '0 4px 24px rgba(3,20,15,0.85)', logo: 'dark' },
];

/** Karta ichidagi matn: to'q sariq mavzuda karta qora, fon matni esa ham qora. */
export const kartaMatni = (m: Mavzu) => (m.karta === '#0A0A0A' ? '#FFFFFF' : m.matn);

export const MavzuKontekst = createContext<Mavzu>(asl);
export const useMavzu = () => useContext(MavzuKontekst);

export const shrift = 'Inter Display Reels, sans-serif';

/** Instagram tugmalari ustiga tushmaydigan joy: tepadan 230, pastdan 460, yonlardan 80 piksel. */
export const XAVFSIZ = { tepa: 230, past: 460, yon: 80 };

if (typeof document !== 'undefined') {
  for (const [nom, vazn] of [
    ['InterDisplay-ExtraBold.otf', '800'],
    ['InterDisplay-SemiBold.otf', '600'],
  ]) {
    const kutish = delayRender(`shrift ${nom}`);
    new FontFace('Inter Display Reels', `url(${staticFile(`shrift/${nom}`)})`, { weight: vazn })
      .load()
      .then(f => {
        document.fonts.add(f);
        continueRender(kutish);
      });
  }
}
