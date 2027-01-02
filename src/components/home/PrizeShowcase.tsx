import { useEffect, useRef, type PointerEvent } from 'react';
import { ArrowDown } from 'lucide-react';
import type { CampusEvent } from '../../lib/defaultEvents';
import type { AppRoute } from '../Navbar';
import { Evaluation } from './Evaluation';

const rupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;

function PrizeAmount({ amount }: { amount: number }) {
  const number = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = number.current;
    if (!element || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const progress = Math.min((now - start) / 850, 1);
        element.textContent = rupees(Math.round(amount * (1 - (1 - progress) ** 3)));
        if (progress < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }, { threshold: 0.5 });
    observer.observe(element);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [amount]);

  return <strong aria-label={rupees(amount)} className="prize-amount"><span ref={number} aria-hidden="true">{rupees(amount)}</span></strong>;
}

export function PrizeShowcase({ events, onNavigate }: { events: CampusEvent[]; onNavigate: (next: AppRoute) => void }) {
  const sheenFrame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(sheenFrame.current), []);
  const event = events[0];
  if (!event) return <section id="prizes" aria-label="Prizes and judging" />;

  const tiers = event.prizeBreakdown.filter((tier) => tier.cashPrize > 0);
  const total = tiers.reduce((sum, tier) => sum + tier.cashPrize, 0);

  const moveSheen = (event: PointerEvent<HTMLUListElement>) => {
    if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const card = (event.target as HTMLElement).closest<HTMLElement>('.prize-award');
    if (!card || !event.currentTarget.contains(card)) return;
    const { clientX, clientY } = event;
    cancelAnimationFrame(sheenFrame.current);
    sheenFrame.current = requestAnimationFrame(() => {
      const bounds = card.getBoundingClientRect();
      card.style.setProperty('--pointer-x', `${clientX - bounds.left}px`);
      card.style.setProperty('--pointer-y', `${clientY - bounds.top}px`);
    });
  };

  return (
    <section id="prizes" className="landing-prizes" aria-labelledby="prizes-heading">
      <div className="landing-prize-grid">
        <div className="prize-showcase-inner">
          <header className="prize-showcase-heading">
            <div className="prize-heading-rule" aria-hidden="true"><span>THE PRIZE POOL</span><i /></div>
            <h2 id="prizes-heading" className="display"><span>{tiers.length === 3 ? 'Three prizes.' : `${tiers.length} ${tiers.length === 1 ? 'prize' : 'prizes'}.`}</span> {rupees(total)} in all.</h2>
            <div className="prize-heading-bottom">
              <p>Teams from both challenges compete for one prize pool.</p>
              <a className="landing-link" href="#evaluation-heading">
                See how you are scored <ArrowDown size={17} aria-hidden="true" />
              </a>
            </div>
          </header>
          <ul className="prize-awards" onPointerMove={moveSheen}>
            {tiers.map((tier, index) => (
              <li className={`prize-award prize-award--${Math.min(index + 1, 3)}`} key={tier.position}>
                <div className="prize-award-content">
                  <div className="prize-award-top">
                    <span className="prize-award-index">0{index + 1} / 0{tiers.length}</span>
                    <span className="prize-award-seal" aria-hidden="true"><i>{index + 1}</i></span>
                  </div>
                  <div className="prize-award-bottom">
                    <h3>{tier.position}</h3>
                    <PrizeAmount amount={tier.cashPrize} />
                    {tier.award && <p className="prize-award-perk"><span aria-hidden="true" />{tier.award}</p>}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <Evaluation events={events} onNavigate={onNavigate} />
    </section>
  );
}
