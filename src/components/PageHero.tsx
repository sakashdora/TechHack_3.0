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
  children?: ReactNode;
}

/** Cinematic header band used by the participant pages (registration, track status). */
export function PageHero({ kicker, title, subtitle, image, word, back, children }: PageHeroProps) {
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
        <p className="page-hero-kicker">{kicker}</p>
        <h1 className="event-page-heading page-hero-title">
          <SplitText text={title} />
        </h1>
        {subtitle && <p className="page-hero-sub">{subtitle}</p>}
        {children}
      </div>
    </section>
  );
}
