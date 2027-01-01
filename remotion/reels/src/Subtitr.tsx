import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Soz } from './malumot';
import { shrift, useMavzu, XAVFSIZ } from './uslub';

/** So'zlarni 1-3 talik bo'laklarga ajratadi: tinish belgisida yoki 20 belgidan oshganda yangi bo'lak. */
const bolaklar = (sozlar: Soz[]) => {
  const natija: Soz[][] = [[]];
  for (const s of sozlar) {
    const joriy = natija[natija.length - 1];
    const uzunlik = joriy.reduce((a, b) => a + b.matn.length + 1, 0);
    const oxirgi = joriy[joriy.length - 1]?.matn ?? '';
    if (joriy.length && (/[.!?,:]$/.test(oxirgi) || uzunlik + s.matn.length > 20)) natija.push([s]);
    else joriy.push(s);
  }
  // Gap oxirida yolg'iz qolgan qisqa so'z oldingi bo'lakka qo'shiladi.
  return natija.reduce<Soz[][]>((a, b) => {
    const oldingi = a[a.length - 1];
    if (oldingi && b.length === 1 && b[0].matn.length <= 7 && !/[.!?,:]$/.test(oldingi[oldingi.length - 1].matn)) oldingi.push(b[0]);
    else a.push([...b]);
    return a;
  }, []);
};

/** Ovoz bilan birga yuradigan yirik subtitr, hozir aytilayotgan so'z urg'u fonida. */
export const Subtitr = ({ sozlar, katta = false, tepa }: { sozlar: Soz[]; katta?: boolean; tepa?: number }) => {
  const m = useMavzu();
  const kadr = useCurrentFrame();
  const { fps } = useVideoConfig();
  const soniya = kadr / fps;
  const royxat = bolaklar(sozlar);
  const n = Math.max(0, royxat.findLastIndex(b => soniya >= b[0].b - 0.06));
  const bolak = royxat[n];
  const birinchi = n === 0;
  const kirish = birinchi ? 1 : spring({ frame: kadr - (bolak[0].b - 0.06) * fps, fps, config: { damping: 14, stiffness: 260 } });

  return (
    <AbsoluteFill
      style={{
        top: tepa ?? 1290,
        height: 190,
        padding: `0 ${XAVFSIZ.yon}px`,
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: katta ? '10px 8px' : '6px 4px',
          fontFamily: shrift,
          fontWeight: 800,
          fontSize: katta ? 124 : 78,
          lineHeight: 1.08,
          letterSpacing: '-0.02em',
          color: m.matn,
          transform: `scale(${interpolate(kirish, [0, 1], [0.82, 1])})`,
        }}
      >
        {bolak.map((s, i) => {
          const oxiri = bolak[i + 1]?.b ?? royxat[n + 1]?.[0].b ?? s.o + 9;
          const faol = soniya >= s.b - 0.06 && soniya < oxiri - 0.06;
          return (
            <span
              key={i}
              style={{
                padding: katta ? '4px 22px 12px' : '4px 16px 10px',
                borderRadius: 22,
                backgroundColor: faol ? m.urgu : 'transparent',
                color: faol ? m.urguMatn : m.matn,
                textShadow: faol ? 'none' : m.soya,
              }}
            >
              {s.matn}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
