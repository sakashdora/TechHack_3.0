import {
  ArrowLeft,
  ArrowRight,
  BookOpenText,
  CheckCircle2,
  Clock3,
  Download,
  FileDown,
  FileText,
  Gauge,
  Languages,
  LayoutDashboard,
  Link2,
  ListOrdered,
  Map as MapIcon,
  MessageSquareText,
  Mic,
  Presentation,
  ScanSearch,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tags,
  Target,
  Trophy,
  Upload,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { GENBRIDGE_SLUG, HERITAGEPULSE_SLUG, type CampusEvent } from '../lib/defaultEvents';
import { isFreeRegistration } from '../lib/hackathonRules';
import { useRevealOnScroll } from '../lib/motion';
import { commonsPage, photoByFile } from '../lib/odishaPhotos';
import type { AppRoute } from './Navbar';
import { ProblemIllustration } from './ProblemIllustration';
import artisanPhoto from '../assets/genbridge-raghurajpur-photo.webp';
import wheelPhoto from '../assets/finale-wheel-real.jpg';
import '../styles/detail.css';

interface EventDetailViewProps {
  event: CampusEvent;
  allEvents: CampusEvent[];
  onNavigate: (next: AppRoute) => void;
}

const PDF_URL = '/docs/srusti-techhack-3-problem-statements.pdf';
const GENBRIDGE_PHOTO = {
  src: artisanPhoto,
  photo: photoByFile('Raghurajpur Artist'),
  caption: 'Pattachitra painting in Raghurajpur, Odisha',
  width: 1200,
  height: 900,
};
const HERITAGE_PHOTO = {
  src: wheelPhoto,
  photo: photoByFile('Stone wheel engraved'),
  caption: 'Carved chariot wheel at Konark Sun Temple, Odisha',
  width: 1280,
  height: 934,
};

const TRACK_CHOICES: Record<string, { summary: string; icon: LucideIcon }> = {
  [GENBRIDGE_SLUG]: { summary: 'Save stories and craft knowledge in a searchable archive.', icon: Mic },
  [HERITAGEPULSE_SLUG]: { summary: 'Compare site photos and rank heritage preservation risks.', icon: ScanSearch },
};

const SECTIONS = [
  { id: 'overview', label: 'Overview' },
  { id: 'challenge', label: 'Challenge' },
  { id: 'requirements', label: 'Requirements' },
  { id: 'deliverables', label: 'Deliverables' },
  { id: 'judging', label: 'Judging & prizes' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'rules', label: 'Rules' },
] as const;

const REQUIREMENT_ICONS: Record<string, LucideIcon[]> = {
  [GENBRIDGE_SLUG]: [Mic, Languages, Tags, Search, Link2, ShieldCheck, Smartphone, MapIcon],
  [HERITAGEPULSE_SLUG]: [Upload, ScanSearch, Gauge, ListOrdered, Users, LayoutDashboard, MessageSquareText, FileDown],
};
const DELIVERABLE_ICONS: LucideIcon[] = [Sparkles, FileText, BookOpenText, Presentation];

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

export function EventDetailView({ event, allEvents, onNavigate }: EventDetailViewProps) {
  const rootRef = useRef<HTMLElement>(null);
  const { rulesJson } = event;
  const [name, tagline] = splitTitle(event.title);
  const hasIllustration = event.slug === GENBRIDGE_SLUG || event.slug === HERITAGEPULSE_SLUG;
  const art = event.slug === GENBRIDGE_SLUG ? GENBRIDGE_PHOTO : HERITAGE_PHOTO;
  const free = isFreeRegistration(event);
  const canRegister = event.isOpen && !event.registrationFull;
  const registerText = event.registrationFull ? 'All slots full' : event.isOpen ? 'Register your team' : 'Registrations closed';
  const icons = REQUIREMENT_ICONS[event.slug] || [];
  const others = allEvents.filter((e) => e.slug !== event.slug);
  const [active, setActive] = useState<string>('overview');

  useRevealOnScroll(rootRef);

  // Highlight the section in view in the sticky sub-navigation.
  useEffect(() => {
    const nodes = SECTIONS.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];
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
  }, [event.slug]);

  const register = () => onNavigate({ page: 'register', slug: event.slug });

  return (
    <main className="ps" data-track={event.slug} ref={rootRef}>
      {/* ───────── Hero ───────── */}
      <section className="ps-hero" aria-labelledby="ps-title">
        <div className="ps-hero-inner">
          <div className="ps-toolbar">
            <button type="button" onClick={() => onNavigate({ page: 'home', hash: 'tracks' })} className="ps-back">
              <ArrowLeft size={16} aria-hidden="true" /> All tracks
            </button>
            {allEvents.length > 1 && (
              <p className="ps-track-instruction" id="ps-track-instruction">Choose one of {allEvents.length} tracks per team</p>
            )}
          </div>

          {allEvents.length > 1 && (
            <div className="ps-switch" role="group" aria-labelledby="ps-track-instruction">
              {allEvents.map((item, index) => {
                const selected = item.slug === event.slug;
                const option = TRACK_CHOICES[item.slug];
                const Icon = option?.icon || Target;
                const titleId = `ps-option-title-${index}`;
                const summaryId = `ps-option-summary-${index}`;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="ps-option"
                    data-track={item.slug}
                    aria-labelledby={titleId}
                    aria-describedby={summaryId}
                    aria-pressed={selected}
                    onClick={() => {
                      if (!selected) onNavigate({ page: 'event', slug: item.slug });
                    }}
                  >
                    <span className="ps-option-icon"><Icon size={21} aria-hidden="true" /></span>
                    <span className="ps-option-copy">
                      <span className="ps-option-track">Track {index + 1}</span>
                      <strong id={titleId}>{splitTitle(item.title)[0]}</strong>
                      <span id={summaryId} className="ps-option-summary">{option?.summary || item.subtitle || item.rulesJson.challengeSummary}</span>
                    </span>
                    {selected ? <CheckCircle2 className="ps-option-state" size={17} aria-hidden="true" /> : <ArrowRight className="ps-option-state" size={17} aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          )}

          <div className="ps-hero-grid">
            <div className="ps-intro">
              <p className="ps-kicker">Virasat Hack · {event.trackTitle}</p>
              <h1 id="ps-title" className="event-page-heading ps-title">{name}</h1>
              {tagline && <p className="ps-tagline">{tagline}</p>}
              <p className="ps-lede">{event.subtitle || rulesJson.challengeSummary}</p>

              <div className="ps-actions">
                <button type="button" className="ps-btn ps-btn--primary" disabled={!canRegister} onClick={register}>
                  {registerText} <ArrowRight size={17} aria-hidden="true" />
                </button>
                <a className="ps-btn ps-btn--ghost" href={PDF_URL} target="_blank" rel="noopener" download>
                  <Download size={16} aria-hidden="true" /> Problem statement PDF
                </a>
              </div>
            </div>

            <figure className="ps-hero-photo">
              <img
                src={art.src}
                alt={art.photo.alt}
                width={art.width}
                height={art.height}
                fetchPriority="high"
                decoding="async"
              />
              <figcaption>
                <span>{art.caption}</span>
                <span className="ps-photo-credit">
                  <a href={commonsPage(art.photo)} target="_blank" rel="noopener noreferrer">{art.photo.author}</a>
                  {' · '}
                  <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">{art.photo.license}</a>
                </span>
              </figcaption>
            </figure>
          </div>

          <dl className="ps-facts">
            <div><dt>Team size</dt><dd>3–5 members</dd></div>
            <div><dt>Registration</dt><dd>{free ? 'Free' : `₹${event.baseFee} / team`}</dd></div>
            <div><dt>Team slots</dt><dd>{event.maxTeams}</dd></div>
            <div className="ps-prize-fact"><dt>Prize pool</dt><dd>₹{event.prizePoolTotal.toLocaleString('en-IN')}</dd></div>
            <div><dt>Live demo</dt><dd>5–7 min</dd></div>
          </dl>
        </div>
      </section>

      <div className="ps-layout">
        <nav className="ps-subnav" aria-label="On this page">
          <p>On this page</p>
          <div className="ps-subnav-inner" data-lenis-prevent>
            {SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                aria-current={active === s.id ? 'location' : undefined}
                onClick={() => setActive(s.id)}
              >
                {s.label}
              </a>
            ))}
          </div>
        </nav>

        <div className="ps-body">
          {/* 01 Overview */}
          <section id="overview" className="ps-section" aria-labelledby="ps-overview">
            <header className="ps-head" data-reveal>
              <h2 id="ps-overview">The problem</h2>
            </header>
            <div className="ps-overview" data-reveal>
              <p className="ps-prose">{rulesJson.problemBackground}</p>
              <aside className="ps-callout">
                <Target aria-hidden="true" />
                <p className="ps-callout-label">Success looks like</p>
                <p>{rulesJson.successVision}</p>
              </aside>
            </div>
          </section>

          {/* 02 Challenge */}
          <section id="challenge" className="ps-section" aria-labelledby="ps-challenge">
            <header className="ps-head" data-reveal>
              <h2 id="ps-challenge">Your challenge</h2>
            </header>
            <blockquote className="ps-quote" data-reveal>
              <p>{rulesJson.challengeSummary}</p>
              <footer>
                <Sparkles size={16} aria-hidden="true" /> <strong>Innovation focus:</strong> {rulesJson.innovationFocus}
              </footer>
            </blockquote>
            {hasIllustration && (
              <div className="ps-illustration" data-reveal key={event.slug}>
                <ProblemIllustration slug={event.slug} />
              </div>
            )}
          </section>

          {/* 03 Requirements */}
          <section id="requirements" className="ps-section" aria-labelledby="ps-req">
            <header className="ps-head" data-reveal>
              <h2 id="ps-req">Functional requirements</h2>
              <p>What your prototype should be able to do. Cover as many as you can — depth beats breadth.</p>
            </header>
            <ol className="ps-req-grid">
              {rulesJson.functionalRequirements.map((req, i) => {
                const [title, body] = splitRequirement(req);
                const Icon = icons[i] || CheckCircle2;
                return (
                  <li key={req} className="ps-req" data-reveal style={{ ['--d' as string]: `${(i % 2) * 80}ms` }}>
                    <span className="ps-req-icon"><Icon aria-hidden="true" /></span>
                    <div>
                      {title && <h3>{title}</h3>}
                      <p>{body}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          {/* 04 Deliverables */}
          <section id="deliverables" className="ps-section" aria-labelledby="ps-del">
            <header className="ps-head" data-reveal>
              <h2 id="ps-del">What you hand in</h2>
            </header>
            <ol className="ps-del-grid">
              {rulesJson.deliverables.map((d, i) => {
                const Icon = DELIVERABLE_ICONS[i] || CheckCircle2;
                return (
                  <li key={d.title} className="ps-del" data-reveal style={{ ['--d' as string]: `${i * 70}ms` }}>
                    <Icon aria-hidden="true" />
                    <h3>{d.title}</h3>
                    <p>{d.detail}</p>
                  </li>
                );
              })}
            </ol>
          </section>

          {/* 05 Judging & prizes */}
          <section id="judging" className="ps-section" aria-labelledby="ps-judge">
            <header className="ps-head" data-reveal>
              <h2 id="ps-judge">Judging &amp; prizes</h2>
            </header>
            <div className="ps-judge" data-reveal>
              <div className="ps-criteria">
                <h3>The jury looks for</h3>
                <ol>
                  {rulesJson.evaluationCriteria.map((c, i) => (
                    <li key={c}><span>{i + 1}</span>{c}</li>
                  ))}
                </ol>
              </div>
              <div className="ps-prizes">
                <h3>Prizes for this track</h3>
                <ul>
                  {event.prizeBreakdown.map((tier, i) => (
                    <li key={tier.position} data-rank={i + 1}>
                      <Trophy aria-hidden="true" />
                      <div>
                        <strong>{tier.position}</strong>
                        <span>{tier.award}</span>
                      </div>
                      <b>₹{tier.cashPrize.toLocaleString('en-IN')}</b>
                    </li>
                  ))}
                </ul>
                <p className="ps-prize-total">Total prize pool · ₹{event.prizePoolTotal.toLocaleString('en-IN')}</p>
              </div>
            </div>
          </section>

          {/* 06 Timeline */}
          <section id="timeline" className="ps-section" aria-labelledby="ps-time">
            <header className="ps-head" data-reveal>
              <h2 id="ps-time">How the hackathon runs</h2>
              <p><Clock3 size={15} aria-hidden="true" /> {event.eventDateLabel} · {event.venueLabel}</p>
            </header>
            <ol className="ps-timeline">
              {rulesJson.stages.map((stage, i) => (
                <li key={stage.stageNumber} data-reveal style={{ ['--d' as string]: `${i * 90}ms` }}>
                  <span className="ps-dot">{stage.stageNumber}</span>
                  <div>
                    <h3>{stage.name}</h3>
                    <p className="ps-time-meta">{stage.formatAndTeams}</p>
                    <p>{stage.advancement}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {/* 07 Rules */}
          <section id="rules" className="ps-section" aria-labelledby="ps-rules">
            <header className="ps-head" data-reveal>
              <h2 id="ps-rules">Rules &amp; data consent</h2>
            </header>
            <div className="ps-rules" data-reveal>
              <ul>
                {rulesJson.specialRules
                  .filter((r) => r !== rulesJson.dataConsentNote)
                  .map((rule) => (
                    <li key={rule}><CheckCircle2 aria-hidden="true" />{rule}</li>
                  ))}
              </ul>
              <aside className="ps-consent">
                <ShieldCheck aria-hidden="true" />
                <div>
                  <strong>Data &amp; consent</strong>
                  <p>{rulesJson.dataConsentNote}</p>
                </div>
              </aside>
            </div>
          </section>

          {/* CTA */}
          <section className="ps-final" data-reveal>
            <div>
              <p className="ps-final-k">Ready to build {name}?</p>
              <p className="ps-final-s">
                {free ? 'Registration is free.' : `₹${event.baseFee} per team.`} Teams of 3–5 · {event.maxTeams} slots on this track.
              </p>
            </div>
            <div className="ps-final-actions">
              <button type="button" className="ps-btn ps-btn--light" disabled={!canRegister} onClick={register}>
                {registerText} <ArrowRight size={17} aria-hidden="true" />
              </button>
              {others.map((o) => (
                <button key={o.id} type="button" className="ps-btn ps-btn--outline" onClick={() => onNavigate({ page: 'event', slug: o.slug })}>
                  See {splitTitle(o.title)[0]}
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
