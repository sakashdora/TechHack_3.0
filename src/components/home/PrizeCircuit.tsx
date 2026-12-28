import { type CSSProperties } from 'react';
import chip1 from '../../assets/prize-chip-1.webp';
import chip2 from '../../assets/prize-chip-2.webp';
import chip3 from '../../assets/prize-chip-3.webp';
import podium from '../../assets/prize-podium.webp';
import type { PrizeTier } from '../../lib/defaultEvents';
import { useCountUp, useInView } from '../../lib/motion';

const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/**
 * First, second and third prize. Positions are read off the renders (scripts/render), in a 668 × 470 frame:
 * the trace that feeds each chip, and the beam between the podium light and the chip.
 */
const SLOTS = [
  { chip: chip1, w: 400, h: 272, trace: 'M-240 44H176L236 104H300', beam: 'M286 246L262 176H406L382 246z' },
  { chip: chip2, w: 357, h: 251, trace: 'M-240 72H22L111 161V190', beam: 'M63 291L54 228H168L159 291z' },
  { chip: chip3, w: 280, h: 194, trace: 'M-240 16H452L556 120V200', beam: 'M503 315L502 246H610L599 315z' },
];

function Amount({ value, start }: { value: number; start: boolean }) {
  const shown = useCountUp(value, start);
  return <strong><span className="sr-only">{rupees(value)}</span><span aria-hidden="true">{rupees(shown)}</span></strong>;
}

/** One pool feeding three processors: ₹35,000 runs down the traces and powers up each prize. */
export function PrizeCircuit({ tiers }: { tiers: PrizeTier[] }) {
  const [ref, live] = useInView<HTMLDivElement>({ threshold: 0.3 });
  const drawn = tiers.length === SLOTS.length;
  return (
    <div className={`rig${drawn ? '' : ' rig--plain'}`} data-live={live} ref={ref}>
      {drawn && (
        <div className="rig-art" aria-hidden="true">
          <svg className="rig-traces" viewBox="-240 0 908 470">
            {SLOTS.map(({ trace }, i) => (
              <g key={trace} className={`rig-${i + 1}`}>
                <path d={trace} className="trace" />
                <path d={trace} className="pulse pulse--glow" pathLength="100" />
                <path d={trace} className="pulse" pathLength="100" />
              </g>
            ))}
          </svg>
          <img className="rig-podium" src={podium} alt="" width={1200} height={844} loading="lazy" decoding="async" />
          <svg className="rig-beams" viewBox="0 0 668 470">
            {SLOTS.map(({ beam }, i) => (
              <g key={beam} className={`rig-${i + 1}`}>
                <linearGradient id={`rig-beam-${i}`} x2="0" y1="1" y2="0">
                  <stop offset="0" stopColor="var(--glow)" stopOpacity=".75" />
                  <stop offset="1" stopColor="var(--glow)" stopOpacity="0" />
                </linearGradient>
                <path d={beam} fill={`url(#rig-beam-${i})`} className="beam" />
              </g>
            ))}
          </svg>
          {SLOTS.map(({ chip, w, h }, i) => (
            <div key={chip} className={`rig-chip rig-${i + 1}`}>
              <img src={chip} alt="" width={w} height={h} loading="lazy" decoding="async" />
            </div>
          ))}
        </div>
      )}
      <ol className="rig-prizes">
        {tiers.map((tier, i) => (
          <li key={tier.position} className={`rig-${i + 1}`} style={{ '--i': i } as CSSProperties}>
            <span>{tier.position}</span>
            <Amount value={tier.cashPrize} start={live} />
            {tier.award && <span className="rig-award">{tier.award}</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}
