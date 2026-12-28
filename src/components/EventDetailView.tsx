import {
  ArrowLeft,
  Check,
  Download,
  FileDown,
  Gauge,
  Languages,
  LayoutDashboard,
  Link2,
  ListOrdered,
  Map as MapIcon,
  MessageSquareText,
  Mic,
  ScanSearch,
  Search,
  ShieldCheck,
  Smartphone,
  Tags,
  Upload,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { splitWeight, GENBRIDGE_SLUG, HERITAGEPULSE_SLUG, hasRegistrationCapacityLimit, type CampusEvent } from '../lib/defaultEvents';
import { KEY_DATES } from '../lib/eventInfo';
import { isFreeRegistration } from '../lib/hackathonRules';
import { GENBRIDGE_PHOTO, HERITAGE_PHOTO } from '../lib/odishaPhotos';
import { spaLinkProps, type AppRoute } from './Navbar';
import { ProblemIllustration } from './ProblemIllustration';
import { SealedBrief } from './SealedBrief';
import '../styles/detail.css';

interface EventDetailViewProps {
  event: CampusEvent;
  allEvents: CampusEvent[];
  onNavigate: (next: AppRoute) => void;
}

const PDF_URL = '/docs/srusti-techhack-3-problem-statements.pdf';

/** Set in vite.config.ts: false until the statements are released, so the illustration is not in the public code. */
declare const __STATEMENT_DEMOS__: boolean;

const SECTIONS = [
  { id: 'overview', label: 'The problem' },
  { id: 'requirements', label: 'What to build' },
  { id: 'deliverables', label: 'What to submit' },
  { id: 'judging', label: 'How you are scored' },
  { id: 'timeline', label: 'Key dates' },
  { id: 'rules', label: 'Rules' },
] as const;
/** Before release there is a sealed statement in place of the problem, and nothing to list under "What to build". */
const LOCKED_SECTIONS = SECTIONS.filter((s) => s.id !== 'requirements').map((s) =>
  s.id === 'overview' ? { ...s, label: 'Full statement' } : s.id === 'deliverables' ? { ...s, label: 'What to prepare' } : s
);

const REQUIREMENT_ICONS: Record<string, LucideIcon[]> = {
  [GENBRIDGE_SLUG]: [Mic, Languages, Tags, Search, Link2, ShieldCheck, Smartphone, MapIcon],
  [HERITAGEPULSE_SLUG]: [Upload, ScanSearch, Gauge, ListOrdered, Users, LayoutDashboard, MessageSquareText, FileDown],
};

const rupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;

function splitTitle(title: string): [string, string] {
  const [name, ...rest] = title.split(/\s+[—–-]\s+/);
  return [name, rest.join(' — ')];
}

/** "Multi-format capture: record or upload…" → ["Multi-format capture", "Record or upload…"] */
function splitRequirement(text: string): [string, string] {
  const i = text.indexOf(':');
  if (i < 0 || i > 60) return ['', text];
  const body = text.slice(i + 1).trim();
  return [text.slice(0, i).trim(), body.charAt(0).toUpperCase() + body.slice(1)];
}

/** One prize pool for the whole event, drawn to scale so nobody reads it as a separate pool per track. */
function PrizePool({ event, shared }: { event: CampusEvent; shared: boolean }) {
  const tiers = event.prizeBreakdown.filter((tier) => tier.cashPrize > 0);
  if (!tiers.length) return null;
  return (
    <section className="ps-pool" aria-labelledby="ps-pool-title">
      <div className="ps-pool-copy">
        <h2 id="ps-pool-title">{rupees(event.prizePoolTotal)} {shared ? 'total prize pool' : 'prize pool'}</h2>
        {shared && <p>One pool for the whole event. Teams from both problem statements compete for the same {tiers.length} prizes.</p>}
      </div>
      <ol className="ps-pool-bar" style={{ '--top': Math.max(...tiers.map((tier) => tier.cashPrize)) } as CSSProperties}>
        {tiers.map((tier) => (
          <li key={tier.position} style={{ '--share': tier.cashPrize } as CSSProperties}>
            <strong>{rupees(tier.cashPrize)}</strong>
            <span>{tier.position}</span>
            {tier.award && <span>{tier.award}</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function EventDetailView({ event, allEvents, onNavigate }: EventDetailViewProps) {
  const { rulesJson } = event;
  const locked = Boolean(event.statementLocked);
  const sections = locked ? LOCKED_SECTIONS : SECTIONS;
  const [name, tagline] = splitTitle(event.title);
  const isHackathonTrack = hasRegistrationCapacityLimit(event.slug);
  const art = event.slug === GENBRIDGE_SLUG ? GENBRIDGE_PHOTO : HERITAGE_PHOTO;
  const free = isFreeRegistration(event);
  const canRegister = event.isOpen && !event.registrationFull;
  const registerText = event.registrationFull ? 'All slots full' : event.isOpen ? 'Register your team' : 'Registrations closed';
  const icons = REQUIREMENT_ICONS[event.slug] || [];
  const criteria = rulesJson.evaluationCriteria.map(splitWeight);
  const topWeight = Math.max(1, ...criteria.map(([, weight]) => weight ?? 0));
  const [active, setActive] = useState<string>('overview');
  const subnav = useRef<HTMLElement>(null);

  // On phones the section links scroll sideways: keep the current one in view.
  useEffect(() => {
    const nav = subnav.current;
    const link = nav?.querySelector<HTMLElement>('[aria-current]');
    if (nav && link) nav.scrollTo({ left: link.offsetLeft - nav.offsetLeft - 16 });
  }, [active]);

  // Highlight the section in view in the sticky sub-navigation.
  useEffect(() => {
    const nodes = sections.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];
    if (!('IntersectionObserver' in window) || nodes.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: '-35% 0px -55% 0px' }
    );
    nodes.forEach((n) => observer.observe(n));
    return () => observer.disconnect();
  }, [event.slug, sections]);

  const registerButton = canRegister ? (
    <a {...spaLinkProps({ page: 'register', slug: event.slug }, onNavigate)} className="ps-btn ps-btn--primary">{registerText}</a>
  ) : (
    <button type="button" className="ps-btn ps-btn--primary" disabled>{registerText}</button>
  );

  return (
    <main className="ps">
      <div className="ps-top">
        <div className="ps-toolbar">
          <a {...spaLinkProps({ page: 'home', hash: 'tracks' }, onNavigate)} className="ps-back">
            <ArrowLeft size={16} aria-hidden="true" /> Home
          </a>
          {allEvents.length > 1 && <p id="ps-choose">Your team picks one of these {allEvents.length} {locked ? 'challenges' : 'problem statements'}.</p>}
        </div>

        {allEvents.length > 1 && (
          <nav className="ps-tabs" aria-labelledby="ps-choose">
            {allEvents.map((item) => (
              <a
                key={item.id}
                {...spaLinkProps({ page: 'event', slug: item.slug }, onNavigate)}
                className="ps-tab"
                aria-current={item.slug === event.slug ? 'page' : undefined}
              >
                <span className="ps-tab-track">{item.trackTitle}</span>
                <strong>{splitTitle(item.title)[0]}</strong>
                <span className="ps-tab-summary">{item.subtitle}</span>
              </a>
            ))}
          </nav>
        )}

        <section className="ps-hero" aria-labelledby="ps-title">
          <div className="ps-hero-grid">
            <div className="ps-intro">
              <h1 id="ps-title" className="ps-title">{name}</h1>
              {tagline && <p className="ps-tagline">{tagline}</p>}
              <p className="ps-lede">{rulesJson.challengeSummary}</p>
              <div className="ps-actions">
                {registerButton}
                {!locked && (
                  <a className="ps-btn ps-btn--ghost" href={PDF_URL} target="_blank" rel="noopener noreferrer">
                    <Download size={17} aria-hidden="true" /> Problem statements (PDF)
                  </a>
                )}
              </div>
            </div>
            <figure className="ps-photo">
              <img src={art.src} alt={art.photo.alt} width={art.width} height={art.height} fetchPriority="high" decoding="async" />
              <figcaption>{art.caption}</figcaption>
            </figure>
          </div>
          <dl className="ps-facts">
            <div><dt>Team size</dt><dd>3–5 students</dd></div>
            <div><dt>Entry fee</dt><dd>{free ? 'Free' : `${rupees(event.baseFee)} per team`}</dd></div>
            <div><dt>Register by</dt><dd>{event.registrationDeadline}</dd></div>
            <div><dt>Hackathon</dt><dd>{event.eventDateLabel}</dd></div>
          </dl>
        </section>

        <PrizePool event={event} shared={isHackathonTrack} />
      </div>

      <div className="ps-layout">
        <aside className="ps-aside">
          <nav ref={subnav} className="ps-subnav" aria-label="On this page" data-lenis-prevent>
            {sections.map((s) => (
              <a key={s.id} href={`#${s.id}`} aria-current={active === s.id ? 'location' : undefined} onClick={() => setActive(s.id)}>
                {s.label}
              </a>
            ))}
          </nav>
        </aside>

        <div className="ps-body">
          {locked ? (
          <section id="overview" className="ps-section" aria-labelledby="ps-overview">
            <h2 id="ps-overview">Sealed until 29 January</h2>
            <p className="ps-sub">You can choose {name} and register now. What to build is announced to every team on the same day.</p>
            <SealedBrief />
          </section>
          ) : (
          <>
          <section id="overview" className="ps-section" aria-labelledby="ps-overview">
            <h2 id="ps-overview">The problem</h2>
            <p className="ps-prose">{rulesJson.problemBackground}</p>
            <div className="ps-success">
              <h3>What success looks like</h3>
              <p>{rulesJson.successVision}</p>
            </div>
          </section>

          <section id="requirements" className="ps-section" aria-labelledby="ps-req">
            <h2 id="ps-req">What to build</h2>
            <p className="ps-sub">{rulesJson.innovationFocus}</p>
            {__STATEMENT_DEMOS__ && isHackathonTrack && <ProblemIllustration slug={event.slug} />}
            <h3 className="ps-list-title">Your prototype should cover</h3>
            <ul className="ps-specs">
              {rulesJson.functionalRequirements.map((req, i) => {
                const [title, body] = splitRequirement(req);
                const Icon = icons[i] || Check;
                return (
                  <li key={req}>
                    <Icon aria-hidden="true" />
                    {title && <h4>{title}</h4>}
                    <p>{body}</p>
                  </li>
                );
              })}
            </ul>
          </section>
          </>
          )}

          <section id="deliverables" className="ps-section" aria-labelledby="ps-del">
            <h2 id="ps-del">{locked ? 'What to prepare' : 'What to submit'}</h2>
            <ul className="ps-submit">
              {rulesJson.deliverables.map((d) => (
                <li key={d.title}>
                  <Check aria-hidden="true" />
                  <div>
                    <h3>{d.title}</h3>
                    <p>{d.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section id="judging" className="ps-section" aria-labelledby="ps-judge">
            <h2 id="ps-judge">How you are scored</h2>
            {isHackathonTrack && <p className="ps-sub">Both problem statements use the same scoring.</p>}
            <ul className="ps-scores">
              {criteria.map(([label, weight]) => (
                <li key={label}>
                  <span>{label}</span>
                  {weight !== null && (
                    <>
                      <span className="ps-score-bar" aria-hidden="true"><i style={{ width: `${(weight / topWeight) * 100}%` }} /></span>
                      <b>{weight}%</b>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section id="timeline" className="ps-section" aria-labelledby="ps-time">
            <h2 id="ps-time">Key dates</h2>
            <p className="ps-sub">Venue: {event.venueLabel}</p>
            <ol className="ps-dates">
              {isHackathonTrack
                ? KEY_DATES.map(({ iso, label, text }) => (
                    <li key={iso}><time dateTime={iso}>{label}</time><p>{text}</p></li>
                  ))
                : rulesJson.stages.map((stage) => (
                    <li key={stage.stageNumber}><strong>{stage.name}</strong><p>{stage.advancement}</p></li>
                  ))}
            </ol>
          </section>

          <section id="rules" className="ps-section" aria-labelledby="ps-rules">
            <h2 id="ps-rules">Rules</h2>
            <p className="ps-prose">{rulesJson.eligibilitySummary}</p>
            <ul className="ps-rules">
              {rulesJson.specialRules.map((rule) => <li key={rule}>{rule}</li>)}
              {rulesJson.dataConsentNote && !rulesJson.specialRules.includes(rulesJson.dataConsentNote) && <li>{rulesJson.dataConsentNote}</li>}
            </ul>
          </section>

          <section className="ps-final" aria-label="Register">
            <p>Ready to build {name}?</p>
            {registerButton}
          </section>
        </div>
      </div>
    </main>
  );
}
