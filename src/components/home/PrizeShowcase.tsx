import { useEffect, useRef } from 'react';
import { ArrowDown, Briefcase, Trophy } from 'lucide-react';
import type { CampusEvent } from '../../lib/defaultEvents';
import type { AppRoute } from '../Navbar';
import { Evaluation } from './Evaluation';
import { PrizeBackdrop, PrizeCrown, PrizeMedal, PrizeRank } from './PrizeArt';

const rupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;
const COUNT_WORDS = ['', 'One prize', 'Two prizes', 'Three prizes'];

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
  const event = events[0];
  if (!event) return <section id="prizes" aria-label="Prizes and judging" />;

  const tiers = event.prizeBreakdown.filter((tier) => tier.cashPrize > 0);
  const total = tiers.reduce((sum, tier) => sum + tier.cashPrize, 0);

  return (
    <section id="prizes" className="landing-prizes" aria-labelledby="prizes-heading">
      <div className="prize-stage">
        <PrizeBackdrop />
        <header className="prize-head">
          <p className="prize-eyebrow"><span>The prize pool</span></p>
          <h2 id="prizes-heading" className="display"><em>{rupees(total)}</em> to be won</h2>
          <p className="prize-lead">{COUNT_WORDS[tiers.length] ?? `${tiers.length} prizes`}. Teams from both challenges compete for the same pool.</p>
        </header>

        {/* Listed first to third; with three prizes the screen shows second, first, third. */}
        <ol className="prize-podium" data-count={tiers.length}>
          {tiers.map((tier, index) => (
            <li className={`prize-step prize-step--${Math.min(index + 1, 3)}`} key={tier.position}>
              {index === 0 && <PrizeCrown />}
              <div className="prize-card">
                {index > 0 && <PrizeMedal metal={index === 1 ? 'silver' : 'bronze'} />}
                <h3>{index === 0 && <Trophy size={20} aria-hidden="true" />}{tier.position}</h3>
                <PrizeAmount amount={tier.cashPrize} />
                {tier.award && <p className="prize-perk"><Briefcase size={18} aria-hidden="true" />{tier.award}</p>}
                <PrizeRank rank={index + 1} />
              </div>
            </li>
          ))}
        </ol>

        <a className="prize-scored" href="#evaluation-heading">
          See how you are scored <ArrowDown size={17} aria-hidden="true" />
        </a>
      </div>
      <Evaluation events={events} onNavigate={onNavigate} />
    </section>
  );
}
