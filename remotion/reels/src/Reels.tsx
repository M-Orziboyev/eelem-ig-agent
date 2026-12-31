import { Fragment } from 'react';
import { Audio } from '@remotion/media';
import { linearTiming, TransitionSeries } from '@remotion/transitions';
import { slide } from '@remotion/transitions/slide';
import { AbsoluteFill, staticFile } from 'remotion';
import { sahnalar, type SahnaTuri, type Tolov } from './malumot';
import { Cta, Hook, Kabinet, Muallif, Muammo, type SahnaProps, TolovSahna, Vada, Yechim } from './Sahnalar';
import { OTISH, rang } from './uslub';

const KORINISH: Record<SahnaTuri, (p: SahnaProps) => React.JSX.Element> = {
  Hook, Muammo, Vada, Yechim, Kabinet, Tolov: TolovSahna, Muallif, Cta,
};

export const Reels = ({ tolov }: { tolov: Tolov }) => (
  <AbsoluteFill style={{ backgroundColor: rang.fon }}>
    <TransitionSeries>
      {sahnalar(tolov).map((s, i) => {
        const Sahna = KORINISH[s.tur];
        return (
          <Fragment key={s.id}>
            {i > 0 && (
              <TransitionSeries.Transition
                timing={linearTiming({ durationInFrames: OTISH })}
                presentation={slide({ direction: i % 2 ? 'from-bottom' : 'from-right' })}
              />
            )}
            <TransitionSeries.Sequence durationInFrames={s.kadr} name={s.id}>
              <Sahna sozlar={s.sozlar} davom={s.kadr} tolov={tolov} />
              <Audio src={staticFile(`ovoz/${s.id}.mp3`)} />
            </TransitionSeries.Sequence>
          </Fragment>
        );
      })}
    </TransitionSeries>
  </AbsoluteFill>
);
