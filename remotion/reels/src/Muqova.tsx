import { AbsoluteFill, Img, staticFile } from 'remotion';
import { rang, shrift } from './uslub';

/** Reels muqovasi. Profil to'rida faqat o'rtadagi 1080x1440 qism ko'rinadi, matn shu ichida. */
export const Muqova = () => (
  <AbsoluteFill style={{ background: `radial-gradient(1100px 1100px at 50% 35%, #9D174D, ${rang.fon} 75%)`, fontFamily: shrift, color: rang.matn, alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
    <Img src={staticFile('brend/eelem-logo-on-dark.svg')} style={{ width: 360, marginBottom: 90 }} />
    <div style={{ fontWeight: 800, fontSize: 148, lineHeight: 1.02, letterSpacing: '-0.03em', width: 940 }}>Bilimingizni daromadga aylantiring</div>
    <div style={{ marginTop: 70, padding: '24px 46px 30px', borderRadius: 32, backgroundColor: '#FFFFFF', color: '#0F172A', fontWeight: 800, fontSize: 58 }}>Sayt ochish shart emas</div>
  </AbsoluteFill>
);
