import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { KonarkWheel } from './home/KonarkWheel';
import { SplitText } from './ui/SplitText';

interface PageHeroProps {
  kicker: string;
  title: string;
  subtitle?: string;
  image: string;
  /** Huge drifting word in the background. */
  word: string;
  back?: { label: string; onClick: () => void };
  /** Short hackathon facts shown under the subtitle, matching the home-page hero chips. */
  chips?: string[];
  children?: ReactNode;
}

/** Cinematic header band used by the participant pages (registration, track status). */
export function PageHero({ kicker, title, subtitle, image, word, back, chips, children }: PageHeroProps) {
  return (
    <section className="page-hero no-print">
      <img className="page-hero-art" src={image} alt="" aria-hidden="true" />
      <p className="page-hero-word" aria-hidden="true">
        <span>{word}</span>
        <span>{word}</span>
      </p>
      <KonarkWheel className="page-hero-wheel" />
      <div className="page-hero-inner">
        {back && (
          <button type="button" className="page-hero-back" onClick={back.onClick}>
            <ArrowLeft size={16} aria-hidden="true" /> {back.label}
          </button>
        )}
        <p className="page-hero-kicker">IT Hackathon · {kicker}</p>
        <h1 className="event-page-heading page-hero-title">
          <SplitText text={title} />
        </h1>
        {subtitle && <p className="page-hero-sub">{subtitle}</p>}
        {chips && chips.length > 0 && (
          <ul className="page-hero-chips" aria-label="Hackathon at a glance">
            {chips.map((chip) => <li key={chip}>{chip}</li>)}
          </ul>
        )}
        {children}
      </div>
    </section>
  );
}
