import { Composition, Still } from 'remotion';
import { aiMetadata, AiReels, type AiReelsProps } from './AiReels';
import { jamiKadr } from './malumot';
import { Muqova } from './Muqova';
import { Reels } from './Reels';
import { FPS } from './uslub';
import vaqt from './vaqt.json';

const olcham = { width: 1080, height: 1920 };
const v = vaqt as Record<string, { oxiri: number; sozlar: { matn: string; b: number; o: number }[] }>;

/** Studio'da ko'rish uchun namuna: launch reel ovozlari bilan. Agent render paytida o'z props'ini beradi. */
const namuna: AiReelsProps = {
  sahnalar: [
    { tur: 'Hook', sarlavha: 'Bilimingizdan daromad', urgu: "0 so'm", ovoz: 'ovoz/01-hook.mp3', ...v['01-hook'] },
    { tur: 'Royxat', sarlavha: 'Eelem bilan', bandlar: ['Kurslar', 'Kitoblar', 'Darsliklar'], ovoz: 'ovoz/04-eelem.mp3', ...v['04-eelem'] },
    { tur: 'Ekran', sarlavha: 'Shaxsiy kabinet', ekran: 'kabinet', ovoz: 'ovoz/05-kabinet.mp3', ...v['05-kabinet'] },
    { tur: 'Fikr', sarlavha: "To'lov oddiy", urgu: 'Click · Payme', ovoz: 'ovoz/06-tolov-click-payme.mp3', ...v['06-tolov-click-payme'] },
    { tur: 'Cta', sarlavha: 'Kurslar, kitoblar, darsliklar', urgu: 'Havola profilda', ovoz: 'ovoz/08-cta.mp3', ...v['08-cta'] },
  ],
};

export const Root = () => (
  <>
    <Composition id='Reels-Karta' component={Reels} {...olcham} fps={FPS} durationInFrames={jamiKadr('karta')} defaultProps={{ tolov: 'karta' as const }} />
    <Composition id='Reels-ClickPayme' component={Reels} {...olcham} fps={FPS} durationInFrames={jamiKadr('click-payme')} defaultProps={{ tolov: 'click-payme' as const }} />
    <Composition id='AiReels' component={AiReels} {...olcham} fps={FPS} durationInFrames={300} defaultProps={namuna} calculateMetadata={aiMetadata} />
    <Still id='Muqova' component={Muqova} {...olcham} />
  </>
);
