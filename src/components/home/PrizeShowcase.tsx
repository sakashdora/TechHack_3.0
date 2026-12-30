import { ArrowDown, Medal, Trophy } from 'lucide-react';
import type { CampusEvent } from '../../lib/defaultEvents';
import type { AppRoute } from '../Navbar';
import { Evaluation } from './Evaluation';

const rupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;

export function PrizeShowcase({ events, onNavigate }: { events: CampusEvent[]; onNavigate: (next: AppRoute) => void }) {
  const event = events[0];
  if (!event) return <section id="prizes" aria-label="Prizes and judging" />;

  const tiers = event.prizeBreakdown.filter((tier) => tier.cashPrize > 0);
  const total = tiers.reduce((sum, tier) => sum + tier.cashPrize, 0);

  return (
    <section id="prizes" className="landing-prizes" aria-labelledby="prizes-heading">
      <div className="landing-prize-grid" data-reveal>
        <header>
          <Trophy className="landing-prize-trophy" aria-hidden="true" />
          <h2 id="prizes-heading" className="display"><span>{tiers.length === 3 ? 'Three prizes.' : `${tiers.length} ${tiers.length === 1 ? 'prize' : 'prizes'}.`}</span> {rupees(total)} in all.</h2>
          <p>Teams from both challenges compete for one prize pool.</p>
          <a className="landing-link" href="#evaluation-heading">
            See how you are scored <ArrowDown size={16} aria-hidden="true" />
          </a>
        </header>
        <ul>
          {tiers.map((tier) => (
            <li key={tier.position}>
              <Medal size={24} aria-hidden="true" />
              <h3>{tier.position}</h3>
              <strong>{rupees(tier.cashPrize)}</strong>
              {tier.award && <p>{tier.award}</p>}
            </li>
          ))}
        </ul>
      </div>
      <Evaluation events={events} onNavigate={onNavigate} />
    </section>
  );
}
