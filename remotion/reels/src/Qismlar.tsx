import type { ReactNode } from 'react';
import { Video } from '@remotion/media';
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { rang, shrift } from './uslub';

export const usePaydo = (soniya = 0, damping = 15) => {
  const kadr = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: kadr - soniya * fps, fps, config: { damping, stiffness: 190 } });
};

export const Fon = ({ kuch = 1 }: { kuch?: number }) => {
  const kadr = useCurrentFrame();
  return (
    <AbsoluteFill style={{ backgroundColor: rang.fon }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(900px 900px at ${50 + Math.sin(kadr / 40) * 12}% ${30 + Math.cos(kadr / 50) * 6}%, rgba(219,39,119,${0.42 * kuch}), transparent 70%)`,
        }}
      />
    </AbsoluteFill>
  );
};

export const Sarlavha = ({ children, soniya = 0.05, tepa = 250 }: { children: ReactNode; soniya?: number; tepa?: number }) => {
  const p = usePaydo(soniya);
  return (
    <div
      style={{
        position: 'absolute',
        top: tepa,
        left: 80,
        right: 80,
        textAlign: 'center',
        fontFamily: shrift,
        fontWeight: 800,
        fontSize: 92,
        lineHeight: 1.06,
        letterSpacing: '-0.025em',
        color: rang.matn,
        opacity: p,
        transform: `translateY(${(1 - p) * 60}px)`,
      }}
    >
      {children}
    </div>
  );
};

/**
 * Telefon ramkasi. `fayl` public/ekran/ ichidagi rasm yoki ekran yozuvi (.mp4).
 * Rasm bo'lsa `dan` dan `gacha` sekin suriladi (ramka enidagi piksellar), video bo'lsa o'zi o'ynaydi.
 */
export const Telefon = ({ fayl, dan = 0, gacha = 0, davom, tepa = 500, boshi = 0 }: { fayl: string; dan?: number; gacha?: number; davom: number; tepa?: number; boshi?: number }) => {
  const kadr = useCurrentFrame();
  const p = usePaydo(boshi, 18);
  const y = interpolate(kadr, [12, davom], [dan, gacha], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const src = staticFile(`ekran/${fayl}`);
  return (
    <>
      <div
        style={{
          position: 'absolute',
          top: tepa,
          left: 210,
          width: 660,
          height: 1430,
          borderRadius: 84,
          padding: 16,
          backgroundColor: '#1B2438',
          boxShadow: '0 40px 140px rgba(219,39,119,0.35), inset 0 0 0 3px #3A4763',
          transform: `translateY(${(1 - p) * 500}px) rotate(${(1 - p) * 5}deg)`,
        }}
      >
        <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 68, overflow: 'hidden', backgroundColor: '#FFFFFF' }}>
          {/\.(mp4|webm|mov)$/i.test(fayl) ? (
            <Video src={src} muted objectFit='cover' style={{ width: '100%', height: '100%' }} />
          ) : (
            <Img src={src} style={{ width: '100%', transform: `translateY(${-y}px)` }} />
          )}
        </div>
      </div>
      <AbsoluteFill style={{ background: `linear-gradient(transparent 58%, rgba(7,11,20,0.94) 68%, ${rang.fon} 82%)` }} />
    </>
  );
};
