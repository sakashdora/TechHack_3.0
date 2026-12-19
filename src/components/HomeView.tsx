import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ClipboardCheck,
  CloudRain,
  CodeXml,
  Download,
  FileSearch,
  IdCard,
  MapPin,
  Mic,
  Presentation,
  QrCode,
  ShieldCheck,
  ScrollText,
  Trophy,
  Upload,
  Users,
  UsersRound,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ACADEMY_ADDRESS, ACADEMY_MAP_URL } from '../lib/academy';
import { GENBRIDGE_SLUG, HERITAGEPULSE_SLUG, type CampusEvent } from '../lib/defaultEvents';
import { useCountUp, useInView, useRevealOnScroll, useScrollProgress } from '../lib/motion';
import { scrollToSection } from '../lib/smoothScroll';
import { isFreeRegistration } from '../lib/hackathonRules';
import { EventBrands, type AppRoute } from './Navbar';
import { ProblemIllustration } from './ProblemIllustration';
import { Embers } from './home/Embers';
import { Marquee } from './ui/Marquee';
import { ScrambleText } from './ui/ScrambleText';
import { SplitText } from './ui/SplitText';
import { EdgeBlurMarqueeHero, type EdgeBlurMarqueeImage } from './ui/edge-blur-marquee-hero';
import { InkwellScrollComic } from './ui/inkwell-scroll-comic';
import { commonsThumb, photoByFile, photosIn, type OdishaPhoto } from '../lib/odishaPhotos';
import comicSteps from '../assets/comic-steps.webp';
import comicSun from '../assets/comic-sun.webp';
import comicFace from '../assets/comic-face.webp';
import peacockArt from '../assets/peacock.webp';
import konarkArt from '../assets/konark.webp';
import { GenBridgeDemo } from './home/GenBridgeDemo';
import { HeritagePulseDemo } from './home/HeritagePulseDemo';
import { KonarkWheel } from './home/KonarkWheel';
import { HeroWheel } from './home/HeroWheel';
import { Loader } from './home/Loader';
import landscape from '../assets/landscape.webp';
import landscapeSmall from '../assets/landscape-768.webp';
import shrine from '../assets/shrine.webp';
import lingaraj from '../assets/lingaraj.webp';
import team from '../assets/team.webp';
import '../styles/home.css';

interface HomeViewProps {
  events: CampusEvent[];
  loading: boolean;
  onNavigate: (next: AppRoute) => void;
}

function TrackExample({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false);

  return (
    <details className="track-demo" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Try the interactive example</summary>
      {open && (slug === GENBRIDGE_SLUG ? <GenBridgeDemo /> : <HeritagePulseDemo />)}
    </details>
  );
}

const MANIFESTO =
  'In Odisha, knowledge still travels by word of mouth — from an elder’s voice, an artisan’s hands, the carved stone of Konark. Much of it was never written down. Some of it is already fading. Srusti TechHack 3.0 asks one question: what can your code do to keep it alive?';

const toMarquee = (list: OdishaPhoto[]): EdgeBlurMarqueeImage[] =>
  list.map((p) => ({ src: commonsThumb(p, 500), alt: p.alt, fallback: p.fallback }));
// Render the WebGL marquee at ~0.75 device pixels per CSS pixel: its edges are blurred anyway.
const GL_SCALE = typeof window !== 'undefined' ? 0.66 / Math.min(window.devicePixelRatio || 1, 1.5) : 0.66;
const MARQUEE_ROWS = [toMarquee(photosIn('temples')), toMarquee(photosIn('living')), toMarquee(photosIn('festivals'))];

const COMIC_CAPTIONS = [
  'Chapter I. Odisha has kept its stories for centuries — in stone, on cloth, in song.',
  'But much of it lives only in memory, and memory is fragile.',
  'Then a new generation picks up the thread.',
  'This is Srusti TechHack 3.0: two problem statements, one hackathon, your code.',
  'Step by step, ideas become prototypes. Mostly at night.',
  'Until one turning wheel is all you can see.',
];
const odissi = photoByFile('Odissi Performance');
const artist = photoByFile('Raghurajpur Artist');
const wheelPhoto = photoByFile('Stone wheel');

const vars = (obj: Record<string, string | number>) => obj as CSSProperties;

function splitTitle(title: string): [string, string] {
  const [name, ...rest] = title.split(/\s+[—–-]\s+/);
  return [name, rest.join(' — ')];
}

function shortRequirement(text: string): string {
  return text.split(':')[0];
}

function registerLabel(event: CampusEvent, loading: boolean) {
  if (event.registrationFull) return 'Slots full';
  if (!event.isOpen) return 'Registration closed';
  if (loading) return 'Checking slots…';
  return 'Register team';
}

function statusOf(event: CampusEvent) {
  if (event.registrationFull) return { label: 'Slots full', tone: 'full' };
  if (event.isOpen) return { label: 'Registration open', tone: 'open' };
  return { label: 'Closed', tone: 'closed' };
}

function Counter({ value, prefix = '', suffix = '', label }: { value: number; prefix?: string; suffix?: string; label: string }) {
  const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.6 });
  const current = useCountUp(value, inView);
  return (
    <div className="stat" ref={ref}>
      <p className="stat-value" aria-hidden="true">
        {prefix}
        {current.toLocaleString('en-IN')}
        {suffix}
      </p>
      <p className="sr-only">{`${prefix}${value.toLocaleString('en-IN')}${suffix}`}</p>
      <p className="stat-label">{label}</p>
    </div>
  );
}

export function HomeView({ events, loading, onNavigate }: HomeViewProps) {
  const rootRef = useRef<HTMLElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const primary = events[0];
  const [judgingSlug, setJudgingSlug] = useState(primary?.slug);
  const judging = events.find((e) => e.slug === judgingSlug) || primary;
  const [showDock, setShowDock] = useState(false);

  useRevealOnScroll(rootRef);
  useScrollProgress(rootRef, events.length);

  useEffect(() => {
    if (!events.some((e) => e.slug === judgingSlug)) setJudgingSlug(events[0]?.slug);
  }, [events, judgingSlug]);

  // Honour deep links such as /#tracks once the page has rendered.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id) return;
    const timer = window.setTimeout(() => scrollToSection(id), 60);
    return () => window.clearTimeout(timer);
  }, []);

  // Floating "Register" pill: appears once the hero is behind you, hides over the problem statements and the final call to action.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const vh = window.innerHeight;
      const hero = document.querySelector('.hero')?.getBoundingClientRect();
      const tracks = document.getElementById('tracks')?.getBoundingClientRect();
      const finale = document.querySelector('.finale')?.getBoundingClientRect();
      const pastHero = hero ? hero.bottom < vh * 0.35 : window.scrollY > vh;
      const overTracks = tracks ? tracks.top < vh * 0.6 && tracks.bottom > vh * 0.4 : false;
      const overFinale = finale ? finale.top < vh * 0.75 : false;
      setShowDock(pastHero && !overTracks && !overFinale);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  // Thin reading-progress bar.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      // Write a transform on the bar itself — a custom property on <html> would restyle the whole page.
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const totals = useMemo(
    () => ({
      prize: events.reduce((sum, e) => sum + (e.prizePoolTotal || 0), 0),
      slots: events.reduce((sum, e) => sum + (e.maxTeams || 0), 0),
    }),
    [events]
  );

  const manifestoWords = MANIFESTO.split(' ');
  const fee = primary?.baseFee ?? 0;
  const lunch = primary?.lunchFee ?? 0;
  const free = isFreeRegistration(primary);
  const dateLabel = primary?.eventDateLabel || 'Dates to be announced';
  const venueLabel = primary?.venueLabel || ACADEMY_ADDRESS;

  const journey = [
    { icon: FileSearch, title: 'Pick a problem', text: 'Read both problem statements and choose the one your team wants to solve.' },
    {
      icon: UsersRound,
      title: 'Register your team',
      text: free
        ? '2–5 members — team leader and member 2 are required. Registration is free, and so is the optional lunch.'
        : `2–5 members — team leader and member 2 are required. ₹${fee} per team, with an optional ₹${lunch} lunch add-on.`,
      action: { label: 'Choose a track', href: '#tracks' },
    },
    free
      ? { icon: ShieldCheck, title: 'Get verified', text: 'No payment needed. The organising desk reviews every team and confirms its slot.' }
      : { icon: Upload, title: 'Pay & upload proof', text: 'Pay by UPI and upload the payment screenshot. The organising desk verifies every team.' },
    {
      icon: ClipboardCheck,
      title: 'Track your status',
      text: free
        ? 'Use your Team Registration ID or the leader’s mobile number to see where your team stands.'
        : 'Use your Team Registration ID or the leader’s mobile number. Re-upload proof if you are asked to.',
      action: { label: 'Open track status', route: { page: 'track' } as AppRoute },
    },
    { icon: QrCode, title: 'Check in with your QR pass', text: 'Download your team pass once verified and bring a valid college photo ID to campus.' },
    { icon: Presentation, title: 'Build & demo', text: 'Ship a working prototype, a README, a 1–2 page design note, and a 5–7 minute live demo.' },
  ];

  const faqs = [
    {
      q: 'Who can take part?',
      a: primary?.rulesJson.eligibilitySummary ||
        'Teams of 2 to 5 members. A valid college or institution ID card is mandatory at campus check-in.',
    },
    {
      q: 'How much does it cost?',
      a: free
        ? 'Nothing — registration is completely free, and the optional lunch is free too. There is no payment step.'
        : `₹${fee} per team, plus an optional ₹${lunch} lunch add-on per team. Payment is made by UPI and the screenshot is uploaded during registration.`,
    },
    {
      q: 'How do I know my registration is confirmed?',
      a: free
        ? 'The organising desk reviews every registration and confirms your slot. Check progress any time on the Track Status page with your Team Registration ID or the team leader’s mobile number.'
        : 'The organising desk verifies your payment proof. Check progress any time on the Track Status page with your Team Registration ID or the team leader’s mobile number. If the proof needs correcting, you can re-upload it there.',
    },
    {
      q: 'What do we need on the day?',
      a: 'Your team check-in QR pass (downloadable from Track Status after verification) and a valid college photo ID card for every member.',
    },
    {
      q: 'Can we use real community recordings or site data?',
      a: primary?.rulesJson.dataConsentNote ||
        'Use sample data in your repository. Real recordings and site data need the consent of the people and authorities concerned.',
    },
    {
      q: 'How many teams can join?',
      a: events.map((e) => `${e.trackTitle}: up to ${e.maxTeams} teams`).join(' · ') + '. Registration closes for a track once its slots fill.',
    },
  ];

  return (
    <main className="home" ref={rootRef}>
      <Loader />
      <div className="page-progress" ref={progressRef} aria-hidden="true" />
      <a href="#tracks" className="register-dock" data-show={showDock} tabIndex={showDock ? 0 : -1} aria-hidden={!showDock}>
        Register your team <ArrowRight size={16} aria-hidden="true" />
      </a>

      {/* ───────────────── HERO ───────────────── */}
      <section className="hero" data-scroll="pin" data-scroll-static="0" aria-labelledby="hero-heading">
        <div className="hero-stage">
          <picture className="hero-art">
            <source media="(max-width: 640px)" srcSet={landscapeSmall} />
            <img src={landscape} alt="" width={1536} height={1024} fetchPriority="high" decoding="async" />
          </picture>
          <div className="hero-veil" aria-hidden="true" />
          <div className="hero-wheel" aria-hidden="true">
            <span className="hero-wheel-glow" />
            <HeroWheel />
          </div>
          <Embers className="hero-embers" density={24} color="255, 150, 70" />

          <div className="hero-copy">
            <p className="hero-kicker">
              <span>IT Hackathon</span>
              <span className="dot" aria-hidden="true" />
              <span>Srusti TechHack 3.0</span>
              <span className="dot" aria-hidden="true" />
              <span>Virasat Hack</span>
              <span className="caret" aria-hidden="true" />
            </p>
            <h1 id="hero-heading" className="hero-title">
              <span className="line">
                {['Code', 'the', 'past.'].map((w, i) => (
                  <span className="word" key={w} style={vars({ '--i': i })}>{w}</span>
                ))}
              </span>
              <span className="line line--accent">
                {['Protect', 'the', 'future.'].map((w, i) => (
                  <span className="word" key={w} style={vars({ '--i': i + 3 })}>{w}</span>
                ))}
              </span>
            </h1>
            <p className="hero-sub">
              A two-track hackathon for student teams. Build AI that keeps Odisha’s living knowledge and heritage
              sites from disappearing, then demo it live to the jury.
            </p>
            <ul className="hero-chips" aria-label="Hackathon at a glance">
              <li>{free ? 'Free registration' : `₹${fee} per team`}</li>
              <li>Teams of 2–5</li>
              <li>₹{totals.prize.toLocaleString('en-IN')} in prizes</li>
              <li>5–7 min live demo</li>
            </ul>
            <div className="hero-ctas">
              <a href="#tracks" className="btn btn--primary">
                Register your team <ArrowRight size={18} aria-hidden="true" />
              </a>
              <a
                href="/docs/srusti-techhack-3-problem-statements.pdf"
                className="btn btn--glass"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Download size={17} aria-hidden="true" /> Problem statements (PDF)
              </a>
            </div>
          </div>

          <dl className="hero-facts">
            <div>
              <dt><CalendarDays size={16} aria-hidden="true" /> When</dt>
              <dd>{dateLabel}</dd>
            </div>
            <div>
              <dt><MapPin size={16} aria-hidden="true" /> Where</dt>
              <dd>
                <a href={ACADEMY_MAP_URL} target="_blank" rel="noopener noreferrer">
                  {venueLabel} <ArrowUpRight size={13} aria-hidden="true" />
                </a>
              </dd>
            </div>
            <div>
              <dt><Users size={16} aria-hidden="true" /> Team slots</dt>
              <dd>{totals.slots} teams · 2 tracks</dd>
            </div>
            <div>
              <dt><Trophy size={16} aria-hidden="true" /> Prize pool</dt>
              <dd>₹{totals.prize.toLocaleString('en-IN')}</dd>
            </div>
          </dl>

          <a href="#tracks" className="hero-cue" aria-label="Scroll to the problem statements">
            <ArrowDown size={16} aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* ───────────────── PRESENTED BY ───────────────── */}
      <section className="presented" aria-label="Organisers">
        <p>Presented by</p>
        <EventBrands />
      </section>

      <div className="band">
        <Marquee items={['Code the past', 'Protect the future', 'Virasat Hack', 'Build with AI']} />
        <Marquee items={['GenBridge', 'HeritagePulse', 'Odisha', 'Srusti TechHack 3.0']} reverse variant="solid" speed={50} />
      </div>

      {/* ───────────────── TRACKS ───────────────── */}
      <section id="tracks" className="tracks" aria-labelledby="tracks-heading">
        <header className="section-head section-head--light" data-reveal>
          <p className="eyebrow"><ScrambleText text="Problem statements" /></p>
          <h2 id="tracks-heading" className="display"><SplitText text={"Pick your problem.\nBuild the prototype."} accent={['prototype.']} /></h2>
          <p className="section-lede" role="status">
            {loading ? 'Checking live slot availability…' : `${events.length} ${events.length === 1 ? 'track' : 'tracks'} · pick one per team`}
          </p>
        </header>

        <div className="track-list" aria-busy={loading}>
          {events.map((event, index) => {
            const [name, tagline] = splitTitle(event.title);
            const status = statusOf(event);
            const canRegister = event.isOpen && !event.registrationFull && !loading;
            return (
              <article key={event.id} className={`track track--${index % 2 ? 'sand' : 'night'}`} data-scroll="through" aria-labelledby={`track-${event.slug}`}>
                <div className="track-info" data-reveal>
                  <div className="track-top">
                    <span className="track-num" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                    <span className={`pill pill--${status.tone}`}>{status.label}</span>
                  </div>
                  <p className="track-kicker">{event.trackTitle}</p>
                  <h3 id={`track-${event.slug}`} className="track-name">{name}</h3>
                  {tagline && <p className="track-tagline">{tagline}</p>}
                  <p className="track-summary">{event.rulesJson.challengeSummary}</p>

                  <ul className="track-reqs" data-stagger aria-label="Key requirements">
                    {event.rulesJson.functionalRequirements.slice(0, 4).map((req, ri) => (
                      <li key={req} style={vars({ '--si': ri })}><Check size={15} aria-hidden="true" />{shortRequirement(req)}</li>
                    ))}
                  </ul>

                  <dl className="track-meta">
                    <div><dt>Entry</dt><dd>{isFreeRegistration(event) ? 'Free' : <>₹{event.baseFee}<small>/team</small></>}</dd></div>
                    <div><dt>Slots</dt><dd>{event.maxTeams}<small> teams</small></dd></div>
                    <div><dt>Prizes</dt><dd>₹{event.prizePoolTotal.toLocaleString('en-IN')}</dd></div>
                  </dl>

                  <div className="track-actions">
                    <button
                      type="button"
                      className="btn btn--primary"
                      disabled={!canRegister}
                      onClick={() => onNavigate({ page: 'register', slug: event.slug })}
                    >
                      {registerLabel(event, loading)} <ArrowRight size={17} aria-hidden="true" />
                    </button>
                    <button type="button" className="btn btn--line" onClick={() => onNavigate({ page: 'event', slug: event.slug })}>
                      Full problem statement
                    </button>
                  </div>
                </div>

                <div className="track-visual" data-reveal style={vars({ '--d': '150ms' })}>
                  {event.slug === GENBRIDGE_SLUG || event.slug === HERITAGEPULSE_SLUG ? (
                    <>
                      <ProblemIllustration slug={event.slug} />
                      <TrackExample slug={event.slug} />
                    </>
                  ) : (
                    <figure className="track-figure">
                      <img src={index % 2 ? landscape : team} alt="" loading="lazy" />
                      <figcaption>{event.subtitle}</figcaption>
                    </figure>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* ───────────────── JOURNEY (horizontal pinned on desktop) ───────────────── */}
      <section id="journey" className="journey" data-scroll="pin" aria-labelledby="journey-heading">
        <div className="journey-stage">
          <header className="journey-head">
            <p className="eyebrow eyebrow--ink"><ScrambleText text="How it works" /></p>
            <h2 id="journey-heading" className="display"><SplitText text="From registration to the live demo." accent={['demo.']} /></h2>
            <div className="journey-meter" aria-hidden="true"><span /></div>
          </header>
          <ol className="journey-track" style={vars({ '--n': journey.length })}>
            {journey.map(({ icon: Icon, title, text, action }, i) => (
              <li key={title} className="journey-step" data-reveal style={vars({ '--i': i, '--d': `${i * 60}ms` })}>
                <span className="journey-n">{String(i + 1).padStart(2, '0')}</span>
                <Icon className="journey-icon" aria-hidden="true" />
                <h3>{title}</h3>
                <p>{text}</p>
                {action &&
                  ('href' in action ? (
                    <a href={action.href} className="journey-link">
                      {action.label} <ArrowRight size={15} aria-hidden="true" />
                    </a>
                  ) : (
                    <button type="button" className="journey-link" onClick={() => onNavigate(action.route)}>
                      {action.label} <ArrowRight size={15} aria-hidden="true" />
                    </button>
                  ))}
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ───────────────── PRIZES & JUDGING ───────────────── */}
      <section id="prizes" className="prizes" aria-labelledby="prizes-heading">
        <Embers className="prizes-embers" density={16} />
        <header className="section-head section-head--light" data-reveal>
          <p className="eyebrow"><ScrambleText text="Rewards & judging" /></p>
          <h2 id="prizes-heading" className="display"><SplitText text="Built to be judged live." accent={['live.']} /></h2>
        </header>

        <div className="stats" data-reveal data-stagger>
          <Counter value={totals.prize} prefix="₹" label="Total prize pool" />
          <Counter value={events.length} label={events.length === 1 ? 'Problem statement' : 'Problem statements'} />
          <Counter value={totals.slots} label="Team slots" />
          <Counter value={7} suffix=" min" label="Max live demo" />
        </div>

        {judging && (
          <div className="judging" data-reveal>
            {events.length > 1 && (
              <div className="seg" role="tablist" aria-label="Choose a track">
                {events.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    role="tab"
                    aria-selected={e.slug === judging.slug}
                    onClick={() => setJudgingSlug(e.slug)}
                  >
                    {splitTitle(e.title)[0]}
                  </button>
                ))}
              </div>
            )}

            <div className="judging-grid" key={judging.slug}>
              <div className="podium" aria-label={`Prizes for ${judging.title}`}>
                {judging.prizeBreakdown.map((tier, i) => (
                  <div key={tier.position} className={`podium-step podium-step--${i + 1}`} style={vars({ '--i': i })}>
                    <Trophy aria-hidden="true" />
                    <p className="podium-amount">₹{tier.cashPrize.toLocaleString('en-IN')}</p>
                    <p className="podium-pos">{tier.position}</p>
                    <p className="podium-award">{tier.award}</p>
                  </div>
                ))}
              </div>

              <div className="criteria">
                <h3>What the jury looks for</h3>
                <ol>
                  {judging.rulesJson.evaluationCriteria.map((c, i) => (
                    <li key={c} style={vars({ '--i': i })}><span>{String(i + 1).padStart(2, '0')}</span>{c}</li>
                  ))}
                </ol>
                <h3>What you hand in</h3>
                <ul className="deliverables">
                  {judging.rulesJson.deliverables.map((d) => (
                    <li key={d.title}>
                      <CodeXml size={16} aria-hidden="true" />
                      <div><strong>{d.title}</strong><span>{d.detail}</span></div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* ───────────────── MANIFESTO (sticky, scroll-lit) ───────────────── */}
      <section id="story" className="manifesto" data-scroll="pin" aria-labelledby="story-heading">
        <div className="manifesto-stage">
          <KonarkWheel className="manifesto-wheel" />
          <div className="manifesto-inner">
            <h2 id="story-heading" className="eyebrow"><ScrambleText text="The theme · Virasat Hack" /></h2>
            <p className="manifesto-text" style={vars({ '--n': manifestoWords.length })}>
              {manifestoWords.map((word, i) => (
                <span key={i} style={vars({ '--i': i })}>{word} </span>
              ))}
            </p>
          </div>
        </div>
      </section>

      {/* ───────────────── WHY IT MATTERS ───────────────── */}
      <section className="why" aria-labelledby="why-heading">
        <header className="section-head" data-reveal>
          <p className="eyebrow eyebrow--ink"><ScrambleText text="The two problems you can solve" /></p>
          <h2 id="why-heading" className="display"><SplitText text="Two ways heritage disappears." accent={['disappears.']} /></h2>
        </header>

        <div className="why-grid">
          <article className="why-card" data-reveal="left">
            <div className="why-media" data-scroll="through">
              <img src={shrine} alt="Painted shrine in the Pattachitra style" width={380} height={280} loading="lazy" />
            </div>
            <div className="why-body">
              <p className="why-index">I</p>
              <h3>Knowledge that walks away</h3>
              <p>
                Crafts, farming practices, building traditions, dialects and oral histories are held by a few elders and
                artisans. They are passed on by word of mouth — and as younger generations move away, they are lost.
              </p>
              <ul className="why-points" data-stagger>
                <li style={vars({ '--si': 0 })}><Mic size={16} aria-hidden="true" /> Mostly spoken, rarely recorded</li>
                <li style={vars({ '--si': 1 })}><UsersRound size={16} aria-hidden="true" /> Held by a handful of people</li>
                <li style={vars({ '--si': 2 })}><ScrollText size={16} aria-hidden="true" /> Scattered where it does exist</li>
              </ul>
            </div>
          </article>

          <article className="why-card why-card--alt" data-reveal="right" style={vars({ '--d': '120ms' })}>
            <div className="why-media" data-scroll="through">
              <img src={lingaraj} alt="Painted illustration of a Kalinga-style temple" width={456} height={320} loading="lazy" />
            </div>
            <div className="why-body">
              <p className="why-index">II</p>
              <h3>Stone that wears away</h3>
              <p>
                Heritage sites face weather, visitor pressure, structural decay and changing land use. Photos, weather
                records and visitor numbers sit in separate places — so protection is usually reactive.
              </p>
              <ul className="why-points" data-stagger>
                <li style={vars({ '--si': 0 })}><CloudRain size={16} aria-hidden="true" /> Monsoon and weather exposure</li>
                <li style={vars({ '--si': 1 })}><Users size={16} aria-hidden="true" /> Visitor pressure on fragile sites</li>
                <li style={vars({ '--si': 2 })}><FileSearch size={16} aria-hidden="true" /> Evidence kept in silos</li>
              </ul>
            </div>
          </article>
        </div>
      </section>

      {/* ───────────────── ODISHA, ALIVE (WebGL edge-blur marquee of real photographs) ───────────────── */}
      <section className="alive" aria-label="Odisha, alive — photographs of Odisha's heritage">
        <EdgeBlurMarqueeHero
          rowImages={MARQUEE_ROWS}
          headlineAs="h2"
          headline="The heritage you’re building for."
          subheadline="Temples, dance, craft and festivals: the living heritage your prototype has to protect. Grab a row and drag it."
          buttonText="Pick a problem statement"
          buttonHref="#tracks"
          speed={30}
          wobble={0}
          renderScale={GL_SCALE}
          maxFps={40}
          cardWidth={330}
          cardHeight={240}
          phoneCardWidth={170}
          phoneCardHeight={124}
          radius={20}
          blur={16}
          rainbow={55}
          backdropOpacity={88}
          backdropBlur={0}
          background="#120e3d"
          backdropColor="#120e3d"
          headlineColor="#f8efdc"
          subheadlineColor="rgba(248, 239, 220, 0.75)"
          buttonColor="#ec6a2c"
          buttonTextColor="#ffffff"
          className="alive-hero"
        />
      </section>

      {/* ───────────────── STORY COMIC (scroll-read) ───────────────── */}
      <section className="comic" aria-labelledby="comic-heading">
        <header className="comic-head">
          <p className="eyebrow eyebrow--ink"><ScrambleText text="Why we run this hackathon" /></p>
          <h2 id="comic-heading" className="display"><SplitText text="Scroll to read the idea." accent={['idea.']} /></h2>
        </header>
        <InkwellScrollComic
          name="Virasat"
          captions={COMIC_CAPTIONS}
          outro="Your chapter starts here."
          outroSub="Srusti TechHack 3.0 · Virasat Hack"
          cta={{ label: 'Register your team', href: '#tracks' }}
          walk={{ src: landscape, w: 1536, h: 1024, fx: 0.5, fy: 0.68 }}
          face={{ src: commonsThumb(odissi, 960), fallback: comicFace, w: 1500, h: 2432, fx: 0.5, fy: 0.28 }}
          steps={{ src: comicSteps, w: 1536, h: 1024, fx: 0.42, fy: 0.55 }}
          hand={{ src: commonsThumb(artist, 500), fallback: peacockArt }}
          boot={{ src: commonsThumb(wheelPhoto, 500), fallback: konarkArt }}
          rising={{ src: comicSun, x: 0.527, y: 0.06, s: 0.247 }}
          disc={{ x: 430 / 1536, y: 530 / 1024, r: 22 / 1536 }}
          sky="linear-gradient(180deg, #1d1758 0%, #6b3a6e 42%, #e07a45 78%, #f4c27e 100%)"
          titleColor="#120e3d"
          colors={{ paper: '#f8efdc', ink: '#120e3d', ochre: '#e9c98f', red: '#c9400c', cream: '#fff4e0' }}
          topOffset="var(--nav-h)"
        />
      </section>

      {/* ───────────────── FAQ + ALREADY REGISTERED ───────────────── */}
      <section id="faq" className="faq" aria-labelledby="faq-heading">
        <div className="faq-grid">
          <header className="faq-head" data-reveal>
            <p className="eyebrow eyebrow--ink"><ScrambleText text="Good to know" /></p>
            <h2 id="faq-heading" className="display"><SplitText text={"Questions,\nanswered."} accent={['answered.']} /></h2>
            <div className="status-card">
              <IdCard aria-hidden="true" />
              <h3>Already registered?</h3>
              <p>{free ? 'Check your verification status or download your team’s check-in QR pass.' : 'Check verification, re-upload payment proof, or download your team’s check-in QR pass.'}</p>
              <div className="status-actions">
                <button type="button" className="btn btn--dark" onClick={() => onNavigate({ page: 'track' })}>
                  Track status <ArrowRight size={16} aria-hidden="true" />
                </button>
                <button type="button" className="btn btn--line-dark" onClick={() => onNavigate({ page: 'volunteer' })}>
                  Volunteer check-in
                </button>
              </div>
            </div>
          </header>

          <div className="faq-list" data-reveal style={vars({ '--d': '120ms' })}>
            {faqs.map((item, i) => (
              <details key={item.q} name="faq" open={i === 0}>
                <summary>
                  <span>{item.q}</span>
                  <span className="faq-icon" aria-hidden="true" />
                </summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ───────────────── FINAL CTA ───────────────── */}
      <section className="finale" data-scroll="through" aria-labelledby="finale-heading">
        <div className="finale-art" aria-hidden="true">
          <img src={landscape} alt="" width={1536} height={1024} loading="lazy" />
        </div>
        <div className="finale-copy" data-reveal>
          <KonarkWheel className="finale-wheel" />
          <h2 id="finale-heading" className="display"><SplitText text={"Slots are limited.\nRegister your team today."} accent={['today.']} /></h2>
          <div className="finale-actions">
            {events.map((event) => {
              const canRegister = event.isOpen && !event.registrationFull && !loading;
              return (
                <button
                  key={event.id}
                  type="button"
                  className="btn btn--primary"
                  disabled={!canRegister}
                  onClick={() => onNavigate({ page: 'register', slug: event.slug })}
                >
                  {canRegister ? `Register for ${splitTitle(event.title)[0]}` : `${splitTitle(event.title)[0]} · ${registerLabel(event, loading)}`}
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </div>
      </section>

    </main>
  );
}
