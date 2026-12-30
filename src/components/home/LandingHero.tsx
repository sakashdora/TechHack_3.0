import { ArrowRight, ArrowUpRight, CalendarDays, FileText, MapPin, Monitor, Users } from 'lucide-react';
import type { CSSProperties } from 'react';
import { ACADEMY_MAP_URL } from '../../lib/academy';
import { CosmicHeroBackdrop } from '../space/SpaceBackdrops';
import { HeroCountdown } from './HeroCountdown';

interface LandingHeroProps {
  dateLabel: string;
  venueLabel: string;
  registerLabel: string;
  feeLabel: string;
  registrationDeadline: number | null;
}

/** Each letter arrives on its own; the heading's aria-label keeps it one phrase for screen readers. */
const letters = (word: string, from: number) => Array.from(word, (letter, i) => (
  <span key={i} className="hero-letter" aria-hidden="true" style={{ '--i': from + i } as CSSProperties}>{letter}</span>
));

export function LandingHero({ dateLabel, venueLabel, registerLabel, feeLabel, registrationDeadline }: LandingHeroProps) {
  return (
    <section id="home-top" className="landing-hero" aria-labelledby="hero-heading">
      <CosmicHeroBackdrop />
      <div className="landing-shell landing-hero-grid">
        <div className="landing-hero-copy">
          <p className="landing-theme">National-level hackathon</p>
          <h1 id="hero-heading" aria-label="Srusti TechHack 3.0">{letters('TechHack', 0)} <em>{letters('3.0', 8)}</em></h1>
          <p className="landing-virasat" lang="or">ବିରାସତ</p>
          <p className="landing-tagline">Code the past. Protect the future.</p>
          <p className="landing-hero-description">The Heritage × Technology Hackathon</p>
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
              <MapPin aria-hidden="true" />
              <a href={ACADEMY_MAP_URL} target="_blank" rel="noopener noreferrer">
                <span>Venue <ArrowUpRight size={13} aria-hidden="true" /></span><strong>{venueLabel}</strong>
              </a>
            </li>
            <li>
              <Users aria-hidden="true" />
              <a href="#guidelines"><span>{feeLabel}</span><strong>Teams of 3–5</strong></a>
            </li>
            <li>
              <Monitor aria-hidden="true" />
              <a href="#info-desk"><span>Event mode</span><strong>On campus</strong></a>
            </li>
          </ul>
          <HeroCountdown registrationDeadline={registrationDeadline} />
        </div>
      </div>
    </section>
  );
}
