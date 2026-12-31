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
