import type { CSSProperties } from 'react';
import lion from '../../assets/journey/lion.webp';
import wheel from '../../assets/journey/wheel-light.svg';
import type { PrizeTier } from '../../lib/defaultEvents';
import { useInView } from '../../lib/motion';

const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/**
 * The brochure's lion guards the first prize, like the stone lions at an Odisha temple gate.
 * Its headphone cord drops onto the second block and runs off the page. Drawn in the lion's own 476 x 480 frame.
 */
export function PrizePodium({ tiers }: { tiers: PrizeTier[] }) {
  const [ref, live] = useInView<HTMLDivElement>({ threshold: 0.3 });
  const podium = tiers.length === 3;

  return (
    <div className="podium" ref={ref} data-live={live} data-plain={!podium || undefined}>
      {podium && <img className="podium-wheel" src={wheel} alt="" width={220} height={220} />}
      {podium && (
        <div className="podium-guard" aria-hidden="true">
          <img className="podium-lion" src={lion} alt="" width={476} height={480} loading="lazy" decoding="async" />
          <svg className="podium-cord" viewBox="0 0 476 480">
            <path pathLength={1} d="M88 470C90 530 62 566 8 560S-84 566-150 571S-330 556-450 567S-700 574-900 562S-1300 572-1600 566" />
          </svg>
        </div>
      )}
      <ol>
        {tiers.map((tier, i) => (
          <li key={tier.position} style={{ '--i': i } as CSSProperties}>
            <span>{tier.position}</span>
            <strong>{rupees(tier.cashPrize)}</strong>
            {tier.award && <span className="podium-award">{tier.award}</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}
