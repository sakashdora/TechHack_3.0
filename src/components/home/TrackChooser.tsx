import { Download } from 'lucide-react';
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { EVENT_PRIZE_POOL, GENBRIDGE_SLUG, HERITAGEPULSE_SLUG, type CampusEvent } from '../../lib/defaultEvents';
import { isFreeRegistration } from '../../lib/hackathonRules';
import { GENBRIDGE_PHOTO, HERITAGE_PHOTO } from '../../lib/odishaPhotos';
import { spaLinkProps, type AppRoute } from '../Navbar';
import { SplitText } from '../ui/SplitText';
import { SealedBrief } from '../SealedBrief';
import { GenBridgeDemo } from './GenBridgeDemo';
import { HeritagePulseDemo } from './HeritagePulseDemo';
import '../../styles/tracks.css';

const TRACKS = {
  [GENBRIDGE_SLUG]: {
    image: GENBRIDGE_PHOTO,
  },
  [HERITAGEPULSE_SLUG]: {
    image: HERITAGE_PHOTO,
  },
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

function registerLabel(event: CampusEvent, loading: boolean) {
  if (event.registrationFull) return 'Slots full';
  if (!event.isOpen) return 'Registration closed';
  return loading ? 'Checking slots…' : 'Register your team';
}

interface TrackChooserProps {
  events: CampusEvent[];
  loading: boolean;
  onNavigate: (next: AppRoute) => void;
}

/** Problem statements as photo tabs. The chosen photo runs into the panel that holds its brief: sealed until release, then the statement and its demo. */
export function TrackChooser({ events, loading, onNavigate }: TrackChooserProps) {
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
    <section id="tracks" className="tracks" aria-labelledby="tracks-heading">
      <header className="tracks-head" data-reveal>
        <div>
          <h2 id="tracks-heading" className="display"><SplitText text="Problem statements" accent={['statements']} /></h2>
          <p role="status">
            {events.length === 0
              ? 'No problem statements are listed right now.'
              : locked
                ? `Choose one of these ${events.length} challenges now. The full statements open on 29 January.`
                : `Your team picks one of these ${events.length}.`}
          </p>
        </div>
        {events.length > 0 && !locked && (
          <a className="tracks-btn" href="/docs/srusti-techhack-3-problem-statements.pdf" download>
            <Download size={17} aria-hidden="true" /> Download as PDF
          </a>
        )}
      </header>

      {current && (
        <div className="tracks-block" aria-busy={loading}>
          <div className="tracks-tabs" role="tablist" aria-label="Problem statements" ref={tabs}>
            {events.map((event, index) => {
              const { photo, src, width, height } = (TRACKS[event.slug as keyof typeof TRACKS]?.image) ?? (index % 2 ? HERITAGE_PHOTO : GENBRIDGE_PHOTO);
              const selected = event.slug === current.slug;
              return (
                <button
                  key={event.id}
                  type="button"
                  role="tab"
                  id={`${id}-tab-${event.slug}`}
                  aria-selected={selected}
                  aria-controls={`${id}-panel-${event.slug}`}
                  tabIndex={selected ? 0 : -1}
                  className="tracks-tab"
                  onClick={() => setChosen(event.slug)}
                  onKeyDown={(e) => onKeyDown(e, index)}
                >
                  <img src={src} alt={photo.alt} width={width} height={height} loading="lazy" decoding="async" />
                  <span className="tracks-tab-copy">
                    <span>{event.trackTitle}</span>
                    <strong>{splitTitle(event.title)[0]}</strong>
                  </span>
                </button>
              );
            })}
          </div>

          {events.map((event) => {
            const Demo = DEMOS[event.slug];
            const [name, tagline] = splitTitle(event.title);
            const canRegister = event.isOpen && !event.registrationFull && !loading;
            return (
              <div
                key={event.id}
                role="tabpanel"
                id={`${id}-panel-${event.slug}`}
                aria-labelledby={`${id}-tab-${event.slug}`}
                hidden={event.slug !== current.slug}
                className="tracks-panel"
              >
                <div className="tracks-brief">
                  <h3>{tagline || name}</h3>
                  <p>{event.rulesJson.challengeSummary}</p>
                  <dl>
                    <div><dt>Entry fee</dt><dd>{isFreeRegistration(event) ? 'Free' : `₹${event.baseFee.toLocaleString('en-IN')} per team`}</dd></div>
                    <div><dt>Team size</dt><dd>3–5 students</dd></div>
                    <div><dt>Register by</dt><dd>{event.registrationDeadline}</dd></div>
                  </dl>
                  <div className="tracks-actions">
                    <a {...spaLinkProps({ page: 'event', slug: event.slug }, onNavigate)} className="tracks-btn tracks-btn--main">
                      {event.statementLocked ? 'About this challenge' : 'Read the full brief'}
                    </a>
                    {canRegister ? (
                      <a {...spaLinkProps({ page: 'register', slug: event.slug }, onNavigate)} className="tracks-btn">{registerLabel(event, loading)}</a>
                    ) : (
                      <button type="button" className="tracks-btn" disabled>{registerLabel(event, loading)}</button>
                    )}
                  </div>
                </div>
                {event.statementLocked ? <SealedBrief steps /> : Demo && <Demo />}
              </div>
            );
          })}

          <p className="tracks-pool">
            <span><strong>₹{EVENT_PRIZE_POOL.toLocaleString('en-IN')}</strong> One prize pool, shared by all teams.</span>
            <a href="#prizes">See the prizes</a>
          </p>
        </div>
      )}
    </section>
  );
}
