import { Activity, ArrowDown, ArrowRight, CalendarDays, Download, Layers3, Ticket, Users } from 'lucide-react';
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { GENBRIDGE_SLUG, HERITAGEPULSE_SLUG, type CampusEvent } from '../../lib/defaultEvents';
import { isFreeRegistration } from '../../lib/hackathonRules';
import { GENBRIDGE_PHOTO, HERITAGE_PHOTO } from '../../lib/odishaPhotos';
import genBridgeSmall from '../../assets/genbridge-raghurajpur-640.webp';
import heritageSmall from '../../assets/heritage-wheel-640.webp';
import templeSketch from '../../assets/temple-sketch.webp';
import { spaLinkProps, type AppRoute } from '../Navbar';
import { ReleaseCard } from '../SealedBrief';
import { GenBridgeDemo } from './GenBridgeDemo';
import { HeritagePulseDemo } from './HeritagePulseDemo';
import { PanelWave } from './PanelWave';

const craftPhoto = { ...GENBRIDGE_PHOTO, small: genBridgeSmall };
const templePhoto = { ...HERITAGE_PHOTO, small: heritageSmall };
const TRACKS: Record<string, typeof craftPhoto> = {
  [GENBRIDGE_SLUG]: craftPhoto,
  [HERITAGEPULSE_SLUG]: templePhoto,
};

/** Set in vite.config.ts: false until the statements are released, so the demos are not in the public code. */
declare const __STATEMENT_DEMOS__: boolean;
const DEMOS: Record<string, () => ReactNode> = __STATEMENT_DEMOS__
  ? { [GENBRIDGE_SLUG]: GenBridgeDemo, [HERITAGEPULSE_SLUG]: HeritagePulseDemo }
  : {};

function splitTitle(title: string): [string, string] {
  const [name, ...rest] = title.split(/\s+[—–-]\s+/);
  return [name, rest.join(' — ')];
}

/** "GenBridge" in two tones: the second word carries the accent. */
function TwoTone({ name }: { name: string }) {
  const [, first, second] = name.match(/^([A-Z][a-z]+)([A-Z].*)$/) ?? [];
  return second ? <>{first}<em>{second}</em></> : <>{name}</>;
}

function registerLabel(event: CampusEvent) {
  if (event.registrationFull) return 'Slots full';
  if (!event.isOpen) return 'Registration closed';
  return 'Register your team';
}

interface TrackChooserProps {
  events: CampusEvent[];
  onNavigate: (next: AppRoute) => void;
}

export function TrackChooser({ events, onNavigate }: TrackChooserProps) {
  const [chosen, setChosen] = useState('');
  const tabs = useRef<HTMLDivElement>(null);
  const id = useId();
  const locked = events.some((e) => e.statementLocked);
  const current = events.find((e) => e.slug === chosen) || events[0];

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const last = events.length - 1;
    const next = { ArrowRight: index === last ? 0 : index + 1, ArrowLeft: index === 0 ? last : index - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setChosen(events[next].slug);
    tabs.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };

  return (
    <section id="tracks" className="landing-shell landing-challenges" aria-labelledby="tracks-heading">
      <header className="landing-challenges-head" data-reveal>
        <h2 id="tracks-heading" className="display">Problem <em>statements</em></h2>
        <p>
          {events.length === 0
            ? 'No problem statements are listed right now.'
            : locked
              ? 'The full problem statements open on 29 January.'
              : 'Choose one problem statement for your team.'}
        </p>
        {events.length > 0 && !locked && (
          <a className="landing-link" href="/docs/srusti-techhack-3-problem-statements.pdf" download>
            <Download size={17} aria-hidden="true" /> Download as PDF
          </a>
        )}
      </header>

      {current && (
        <div className="landing-challenge-content">
          <div className="landing-challenge-tabs" role="tablist" aria-label="Problem statements" ref={tabs}>
            {events.map((event, index) => {
              const { src, small, width, height } = TRACKS[event.slug] ?? (index % 2 ? templePhoto : craftPhoto);
              const selected = event.slug === current.slug;
              const [name, tagline] = splitTitle(event.title);
              const TrackIcon = event.slug === HERITAGEPULSE_SLUG ? Activity : Layers3;
              return (
                <button
                  key={event.id}
                  type="button"
                  role="tab"
                  id={`${id}-tab-${event.slug}`}
                  aria-selected={selected}
                  aria-controls={`${id}-panel-${event.slug}`}
                  tabIndex={selected ? 0 : -1}
                  className="landing-challenge-tab"
                  onClick={() => setChosen(event.slug)}
                  onKeyDown={(e) => onKeyDown(e, index)}
                >
                  <img src={src} srcSet={`${small} 640w, ${src} 960w`} sizes="(max-width: 650px) 90vw, (max-width: 1400px) 46vw, 650px"
                    alt="" width={width} height={height} loading="lazy" decoding="async" />
                  <span className="landing-challenge-tab-copy">
                    <span className="landing-track-label"><TrackIcon size={18} aria-hidden="true" />{event.trackTitle}</span>
                    <strong><TwoTone name={name} /></strong>
                    {tagline && <span className="landing-track-tagline">{tagline}</span>}
                    {event.subtitle && <span className="landing-track-summary">{event.subtitle}</span>}
                  </span>
                  <span className="landing-tab-arrow">{selected ? <ArrowRight size={24} aria-hidden="true" /> : <ArrowDown size={24} aria-hidden="true" />}</span>
                </button>
              );
            })}
          </div>

          {events.map((event) => {
            const Demo = DEMOS[event.slug];
            const [name, tagline] = splitTitle(event.title);
            const TrackIcon = event.slug === HERITAGEPULSE_SLUG ? Activity : Layers3;
            const canRegister = event.isOpen && !event.registrationFull;
            return (
              <div
                key={event.id}
                role="tabpanel"
                id={`${id}-panel-${event.slug}`}
                aria-labelledby={`${id}-tab-${event.slug}`}
                hidden={event.slug !== current.slug}
                className="landing-challenge-panel"
              >
                <div className="landing-challenge-brief">
                  <p className="landing-brief-label"><TrackIcon size={22} aria-hidden="true" />{event.trackTitle}</p>
                  <h3><TwoTone name={name} />{tagline && <span>{tagline}</span>}</h3>
                  <p>{event.rulesJson.challengeSummary}</p>
                  <dl>
                    <div><Ticket size={32} strokeWidth={1.6} aria-hidden="true" /><dt>Entry fee</dt><dd>{isFreeRegistration(event) ? 'Free' : `₹${event.baseFee.toLocaleString('en-IN')} per team`}</dd></div>
                    <div><Users size={32} strokeWidth={1.6} aria-hidden="true" /><dt>Team size</dt><dd>3–5 students</dd></div>
                    <div><CalendarDays size={32} strokeWidth={1.6} aria-hidden="true" /><dt>Register by</dt><dd>{event.registrationDeadline}</dd></div>
                  </dl>
                  <div className="landing-actions">
                    <a {...spaLinkProps({ page: 'event', slug: event.slug }, onNavigate)} className="landing-button landing-button--outline">
                      {event.statementLocked ? 'About this challenge' : 'Read the full brief'} <ArrowRight size={20} aria-hidden="true" />
                    </a>
                    {canRegister ? (
                      <a {...spaLinkProps({ page: 'register', slug: event.slug }, onNavigate)} className="landing-button landing-button--go">{registerLabel(event)} <ArrowRight size={20} aria-hidden="true" /></a>
                    ) : (
                      <button type="button" className="landing-button" disabled>{registerLabel(event)}</button>
                    )}
                  </div>
                </div>
                {event.statementLocked ? (
                  <>
                    <ReleaseCard />
                    <img className="landing-panel-temple" src={templeSketch} alt="" width={560} height={509} loading="lazy" decoding="async" />
                  </>
                ) : Demo && <Demo />}
                <PanelWave />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
