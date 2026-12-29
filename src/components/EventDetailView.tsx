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
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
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
  { id: 'judging', label: 'Prizes and scoring' },
  { id: 'timeline', label: 'Key dates' },
  { id: 'rules', label: 'Rules' },
];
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
    <div className="ps-pool">
      <div className="ps-pool-copy">
        <h3>{rupees(event.prizePoolTotal)} {shared ? 'total prize pool' : 'prize pool'}</h3>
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
    </div>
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
  const [selected, setSelected] = useState(() => window.location.hash.slice(1));
  // A hash can name a tab that does not exist while the statement is sealed: fall back to the first one.
  const active = sections.some((s) => s.id === selected) ? selected : sections[0].id;
  const tablist = useRef<HTMLDivElement>(null);

  // On phones the tabs scroll sideways: keep the current one in view.
  useEffect(() => {
    const list = tablist.current;
    const tab = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (list && tab) list.scrollTo({ left: tab.offsetLeft - list.offsetLeft - 16 });
  }, [active]);

  function select(id: string) {
    setSelected(id);
    window.history.replaceState(window.history.state, '', `#${id}`);
  }

  function onTabKey(e: KeyboardEvent<HTMLDivElement>) {
    const at = sections.findIndex((s) => s.id === active);
    const last = sections.length - 1;
    const next = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at === 0 ? last : at - 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    select(sections[next].id);
    document.getElementById(`tab-${sections[next].id}`)?.focus();
  }

  const panel = (id: string) => ({
    id: `panel-${id}`,
    role: 'tabpanel',
    className: 'ps-section',
    'aria-labelledby': `tab-${id}`,
    tabIndex: 0,
    hidden: active !== id,
  });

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
      </div>

      <div className="ps-layout">
        <div ref={tablist} className="ps-sections" role="tablist" aria-label={`About ${name}`} onKeyDown={onTabKey} data-lenis-prevent-horizontal>
          {sections.map((s) => (
            <button
              key={s.id}
              id={`tab-${s.id}`}
              type="button"
              role="tab"
              aria-selected={active === s.id}
              aria-controls={`panel-${s.id}`}
              tabIndex={active === s.id ? 0 : -1}
              onClick={() => select(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="ps-body">
          {locked ? (
          <section {...panel('overview')}>
            <h2>Sealed until 29 January</h2>
            <p className="ps-sub">You can choose {name} and register now. What to build is announced to every team on the same day.</p>
            <SealedBrief />
          </section>
          ) : (
          <>
          <section {...panel('overview')}>
            <h2>The problem</h2>
            <p className="ps-prose">{rulesJson.problemBackground}</p>
            <div className="ps-success">
              <h3>What success looks like</h3>
              <p>{rulesJson.successVision}</p>
            </div>
          </section>

          <section {...panel('requirements')}>
            <h2>What to build</h2>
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

          <section {...panel('deliverables')}>
            <h2>{locked ? 'What to prepare' : 'What to submit'}</h2>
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

          <section {...panel('judging')}>
            <h2>Prizes and scoring</h2>
            <PrizePool event={event} shared={isHackathonTrack} />
            <h3 className="ps-list-title">How you are scored</h3>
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

          <section {...panel('timeline')}>
            <h2>Key dates</h2>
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

          <section {...panel('rules')}>
            <h2>Rules</h2>
            <p className="ps-prose">{rulesJson.eligibilitySummary}</p>
            <ul className="ps-rules">
              {rulesJson.specialRules.map((rule) => <li key={rule}>{rule}</li>)}
              {rulesJson.dataConsentNote && !rulesJson.specialRules.includes(rulesJson.dataConsentNote) && <li>{rulesJson.dataConsentNote}</li>}
            </ul>
          </section>
        </div>
      </div>
    </main>
  );
}
