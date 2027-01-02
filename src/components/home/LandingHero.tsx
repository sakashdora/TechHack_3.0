import { ArrowRight, CalendarDays, FileText, Users } from 'lucide-react';
import type { CSSProperties } from 'react';
import { CosmicHeroBackdrop } from '../space/SpaceBackdrops';
import { HeroCountdown } from './HeroCountdown';
import '../../styles/hero-blend.css';

interface LandingHeroProps {
  dateLabel: string;
  registerLabel: string;
  feeLabel: string;
  registrationDeadline: number | null;
}

/** Each letter arrives on its own; the heading's aria-label keeps it one phrase for screen readers. */
const letters = (word: string, from: number) => Array.from(word, (letter, i) => (
  <span key={i} className="hero-letter" aria-hidden="true" style={{ '--i': from + i } as CSSProperties}>{letter}</span>
));

export function LandingHero({ dateLabel, registerLabel, feeLabel, registrationDeadline }: LandingHeroProps) {
  return (
    <section id="home-top" className="landing-hero" aria-labelledby="hero-heading">
      <CosmicHeroBackdrop />
      <div className="landing-shell landing-hero-grid">
        <div className="landing-hero-copy">
          <h1 id="hero-heading" aria-label="Srusti TechHack 3.0">{letters('TechHack', 0)} <em>{letters('3.0', 8)}</em></h1>
          <p className="landing-virasat" lang="or">ବିରାସତ</p>
          <p className="landing-tagline">Code the past. Protect the future.</p>
          <div className="landing-actions">
            <a href="#tracks" className="landing-button">{registerLabel} <ArrowRight size={18} aria-hidden="true" /></a>
            <a href="#guidelines" className="landing-hero-guidelines"><FileText size={16} aria-hidden="true" /> View guidelines</a>
          </div>
        </div>
      </div>

      <div className="landing-shell">
        <div className="landing-event-strip">
          <ul aria-label="Hackathon at a glance">
            <li>
              <CalendarDays aria-hidden="true" />
              <a href="#info-desk"><span>Hackathon dates</span><strong>{dateLabel}</strong></a>
            </li>
            <li>
              <Users aria-hidden="true" />
              <a href="#guidelines"><span>{feeLabel}</span><strong>Teams of 3–5</strong></a>
            </li>
          </ul>
          <HeroCountdown registrationDeadline={registrationDeadline} />
        </div>
      </div>
    </section>
  );
}
