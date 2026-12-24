import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ClipboardCheck,
  CodeXml,
  Download,
  FileSearch,
  IdCard,
  MapPin,
  Presentation,
  QrCode,
  ShieldCheck,
  Trophy,
  Upload,
  Users,
  UsersRound,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ACADEMY_ADDRESS, ACADEMY_MAP_URL, HACKATHON_DATE_LABEL } from '../lib/academy';
import { DEFAULT_EVENTS, EVENT_DATE_LABEL, GENBRIDGE_SLUG, HERITAGEPULSE_SLUG, type CampusEvent } from '../lib/defaultEvents';
import { useCountUp, useInView, useRevealOnScroll, useScrollProgress } from '../lib/motion';
import { scrollToSection } from '../lib/smoothScroll';
import { isFreeRegistration } from '../lib/hackathonRules';
import { EventBrands, spaLinkProps, type AppRoute } from './Navbar';
import { Embers } from './home/Embers';
import { ScrambleText } from './ui/ScrambleText';
import { SplitText } from './ui/SplitText';
import { EdgeBlurMarqueeHero, type EdgeBlurMarqueeImage } from './ui/edge-blur-marquee-hero';
import { commonsPage, commonsThumb, GENBRIDGE_PHOTO, HERITAGE_PHOTO, photosIn, type OdishaPhoto } from '../lib/odishaPhotos';
import { GenBridgeDemo } from './home/GenBridgeDemo';
import { HeritagePulseDemo } from './home/HeritagePulseDemo';
import { HeroCountdown } from './home/HeroCountdown';
import { InfoDesk } from './home/InfoDesk';
import { KonarkWheel } from './home/KonarkWheel';
import { Loader } from './home/Loader';
import { ImageScatter, type ScatterSet } from './ui/ImageScatter';
import scatter01 from '../assets/scatter/01-jagannath-temple-puri.webp';
import scatter02 from '../assets/scatter/02-jagannath-temple-night-moon.webp';
import scatter03 from '../assets/scatter/03-neelachakra-sunrise.webp';
import scatter04 from '../assets/scatter/04-carved-stone-elephant.webp';
import scatter05 from '../assets/scatter/05-jatayu-sculpture.webp';
import scatter06 from '../assets/scatter/06-jagannath-temple-flag.webp';
import scatter07 from '../assets/scatter/07-dhauli-shanti-stupa.webp';
import scatter08 from '../assets/scatter/08-submerged-lake-temple.webp';
import scatter09 from '../assets/scatter/09-chilika-birds-sunset.webp';
import scatter10 from '../assets/scatter/10-chilika-flock-sunset.webp';
import scatter11 from '../assets/scatter/11-odisha-coast-sunrise.webp';
import scatter12 from '../assets/scatter/12-konark-sun-wheel.webp';
import scatter13 from '../assets/scatter/13-konark-temple-dusk.webp';
import scatter14 from '../assets/scatter/14-rajarani-temple-lawns.webp';
import scatter15 from '../assets/scatter/15-kalinga-lotus-lake.webp';
import scatter16 from '../assets/scatter/16-mukteswara-torana-sunset.webp';
import scatter17 from '../assets/scatter/17-lingaraj-temple-daylight.webp';
import scatter18 from '../assets/scatter/18-chilika-jetty-mist.webp';
import scatter19 from '../assets/scatter/19-chilika-boats-sunrise.webp';
import scatter20 from '../assets/scatter/20-chilika-fishing-nets-dawn.webp';
import scatter21 from '../assets/scatter/21-chilika-seagulls-flight.webp';
import scatter22 from '../assets/scatter/22-chilika-horizon-boat.webp';
import scatter23 from '../assets/scatter/23-lingaraj-temple-night.webp';
import scatter24 from '../assets/scatter/24-jagannath-shrine-night.webp';
import heroOdishaTemples from '../assets/hero-odisha-temples.webp';
import heroOdishaTemplesSmall from '../assets/hero-odisha-temples-840.webp';
import konarkSunWheel from '../assets/konark-sun-wheel.webp';
import finaleWheelReal from '../assets/finale-wheel-real.jpg';
import '../styles/home.css';

const heroTempleSources = `${heroOdishaTemplesSmall} 840w, ${heroOdishaTemples} 1672w`;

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
  'A local artisan or storyteller in Odisha holds skills you will never find in a textbook, while old stone temples take monsoon damage long before anyone logs it. You and your teammates have one day in Bhubaneswar to build software that records those voices and flags conservation work early.';

const MANIFESTO_SCATTER: ScatterSet[] = [
  {
    images: [
      { src: scatter01, alt: 'Jagannath Temple, Puri' },
      { src: scatter16, alt: 'Mukteswara Torana at sunset' },
      { src: scatter03, alt: 'Neelachakra sunrise over Puri' },
      { src: scatter13, alt: 'Konark Sun Temple at twilight' },
    ],
  },
  {
    images: [
      { src: scatter17, alt: 'Lingaraj Temple in morning light' },
      { src: scatter04, alt: 'Carved stone elephant sculpture' },
      { src: scatter14, alt: 'Rajarani Temple garden grounds' },
      { src: scatter12, alt: 'Carved Konark Sun Wheel' },
    ],
  },
  {
    images: [
      { src: scatter23, alt: 'Illuminated Lingaraj Temple at night' },
      { src: scatter05, alt: 'Jatayu stone sculpture detail' },
      { src: scatter07, alt: 'Dhauli Shanti Stupa, Odisha' },
      { src: scatter24, alt: 'Sacred shrine towers at night' },
    ],
  },
  {
    images: [
      { src: scatter02, alt: 'Jagannath Temple under the moon' },
      { src: scatter06, alt: 'Sacred flag atop Jagannath Temple' },
      { src: scatter15, alt: 'Lotus-filled lake in Odisha' },
      { src: scatter08, alt: 'Submerged temple in Odisha lake' },
    ],
  },
  {
    images: [
      { src: scatter19, alt: 'Wooden boats along Chilika sunrise' },
      { src: scatter09, alt: 'Birds over Chilika Lake at sunset' },
      { src: scatter20, alt: 'Traditional fishing nets at dawn' },
      { src: scatter18, alt: 'Misty lakeside jetty in Odisha' },
    ],
  },
  {
    images: [
      { src: scatter21, alt: 'Migratory gulls over Chilika water' },
      { src: scatter10, alt: 'Flock flying across Chilika dusk sky' },
      { src: scatter22, alt: 'Boat crossing golden Chilika horizon' },
      { src: scatter11, alt: 'Odisha coastline at sunrise' },
    ],
  },
];

const toMarquee = (list: OdishaPhoto[]): EdgeBlurMarqueeImage[] =>
  list.map((p) => ({ src: commonsThumb(p, 500), alt: p.alt, fallback: p.fallback }));

const interleave = (primary: EdgeBlurMarqueeImage[], secondary: EdgeBlurMarqueeImage[]): EdgeBlurMarqueeImage[] => {
  const out: EdgeBlurMarqueeImage[] = [];
  const max = Math.max(primary.length, secondary.length);
  for (let i = 0; i < max; i++) {
    if (i < primary.length) out.push(primary[i]);
    if (i < secondary.length) out.push(secondary[i]);
  }
  return out;
};

// Render the WebGL marquee at ~0.75 device pixels per CSS pixel: its edges are blurred anyway.
const GL_SCALE = typeof window !== 'undefined' ? 0.66 / Math.min(window.devicePixelRatio || 1, 1.5) : 0.66;
const MARQUEE_ROWS: EdgeBlurMarqueeImage[][] = [
  interleave(toMarquee(photosIn('temples')), [
    { src: scatter01, alt: 'Jagannath Temple, Puri' },
    { src: scatter16, alt: 'Mukteswara Torana at sunset' },
    { src: scatter13, alt: 'Konark Sun Temple at twilight' },
    { src: scatter17, alt: 'Lingaraj Temple in morning light' },
    { src: scatter14, alt: 'Rajarani Temple garden grounds' },
    { src: scatter04, alt: 'Carved stone elephant sculpture' },
  ]),
  interleave(toMarquee(photosIn('living')), [
    { src: scatter12, alt: 'Carved Konark Sun Wheel' },
    { src: scatter02, alt: 'Jagannath Temple under the moon' },
    { src: scatter23, alt: 'Illuminated Lingaraj Temple at night' },
    { src: scatter05, alt: 'Jatayu stone sculpture detail' },
    { src: scatter07, alt: 'Dhauli Shanti Stupa, Odisha' },
    { src: scatter24, alt: 'Sacred shrine towers at night' },
    { src: scatter03, alt: 'Neelachakra sunrise over Puri' },
    { src: scatter06, alt: 'Sacred flag atop Jagannath Temple' },
    { src: scatter08, alt: 'Submerged temple in Odisha lake' },
    { src: scatter15, alt: 'Lotus-filled lake in Odisha' },
  ]),
  interleave(toMarquee(photosIn('festivals')), [
    { src: scatter19, alt: 'Wooden boats along Chilika sunrise' },
    { src: scatter09, alt: 'Birds over Chilika Lake at sunset' },
    { src: scatter21, alt: 'Migratory gulls over Chilika water' },
    { src: scatter18, alt: 'Misty lakeside jetty in Odisha' },
    { src: scatter20, alt: 'Traditional fishing nets at dawn' },
    { src: scatter10, alt: 'Flock flying across Chilika dusk sky' },
    { src: scatter22, alt: 'Boat crossing golden Chilika horizon' },
    { src: scatter11, alt: 'Odisha coastline at sunrise' },
  ]),
];

const vars = (obj: Record<string, string | number>) => obj as CSSProperties;

function splitTitle(title: string): [string, string] {
  const [name, ...rest] = title.split(/\s+[—–-]\s+/);
  return [name, rest.join(' — ')];
}

const trackArtwork = {
  [GENBRIDGE_SLUG]: {
    ...GENBRIDGE_PHOTO,
    summary: 'Capture stories and craft knowledge in voice, photos and video. Build a searchable archive that communities can use in their own language.',
  },
  [HERITAGEPULSE_SLUG]: {
    ...HERITAGE_PHOTO,
    summary: 'Compare site photos and use weather and visitor data to spot damage and decide which heritage sites need attention first.',
  },
};

function registerLabel(event: CampusEvent, loading: boolean) {
  if (event.registrationFull) return 'Slots full';
  if (!event.isOpen) return 'Registration closed';
  if (loading) return 'Checking slots…';
  return 'Register team';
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
    }),
    [events]
  );

  const manifestoWords = MANIFESTO.split(' ');
  const fee = primary?.baseFee ?? 0;
  const lunch = primary?.lunchFee ?? 0;
  const free = isFreeRegistration(primary);
  const configuredDateLabel = primary?.eventDateLabel;
  const dateLabel = configuredDateLabel && configuredDateLabel !== EVENT_DATE_LABEL
    ? configuredDateLabel
    : HACKATHON_DATE_LABEL;
  const venueLabel = primary?.venueLabel || ACADEMY_ADDRESS;

  const journey = [
    { icon: FileSearch, title: 'Pick a problem', text: 'Read both problem statements and choose the one your team wants to solve.' },
    {
      icon: UsersRound,
      title: 'Register your team',
      text: free
        ? '3–5 members — team leader plus members 2 and 3 are required. Registration is free, and so is the optional lunch.'
        : `3–5 members — team leader plus members 2 and 3 are required. ₹${fee} per team, with an optional ₹${lunch} lunch add-on.`,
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
        'Teams of 3 to 5 members. A valid college or institution ID card is mandatory at campus check-in.',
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
  ];

  return (
    <main className="home" ref={rootRef}>
      <Loader />
      <div className="page-progress" ref={progressRef} aria-hidden="true" />
      <a href="#tracks" className="register-dock" data-show={showDock} tabIndex={showDock ? 0 : -1} aria-hidden={!showDock}>
        Register your team <ArrowRight size={16} aria-hidden="true" />
      </a>

      {/* ───────────────── HERO ───────────────── */}
      <section className="hero" data-scroll="exit" data-scroll-static="0" aria-labelledby="hero-heading">
        <div className="hero-banner">
          <img
            className="hero-art"
            src={heroOdishaTemples}
            srcSet={heroTempleSources}
            sizes="100vw"
            alt="Illustration of Puri Jagannath Temple and Konark Sun Temple at dusk"
            width={1672}
            height={941}
            fetchPriority="high"
            decoding="async"
          />
          <img className="hero-scroll-wheel" src={konarkSunWheel} width={960} height={960} alt="" decoding="async" />
          <div className="hero-sky-ticker" aria-hidden="true">
            <span>VIRASAT · ODISHA · CODE THE PAST · PROTECT THE FUTURE · VIRASAT · ODISHA · CODE THE PAST · PROTECT THE FUTURE ·&nbsp;</span>
            <span>VIRASAT · ODISHA · CODE THE PAST · PROTECT THE FUTURE · VIRASAT · ODISHA · CODE THE PAST · PROTECT THE FUTURE ·&nbsp;</span>
          </div>
          <Embers className="hero-embers" density={20} color="255, 186, 108" />
          <div className="hero-masthead">
            <div className="hero-partners">
              <EventBrands />
              <p>Present</p>
            </div>
            <h1 id="hero-heading" className="hero-title" aria-label="Srusti TechHack 3.0">
              <span className="sr-only">Srusti </span>
              <span className="hero-wordmark">
                <span className="hero-word-part"><span>TechHack</span></span>{' '}
                <span className="hero-word-part"><span>3.0</span></span>
              </span>
            </h1>
            <p className="hero-odia" lang="or">ବିରାସତ</p>
          </div>
          <div className="hero-art hero-temple-foreground" aria-hidden="true">
            <img
              src={heroOdishaTemples}
              srcSet={heroTempleSources}
              sizes="100vw"
              alt=""
              width={1672}
              height={941}
              decoding="async"
            />
          </div>
        </div>

        <div className="hero-content">
          <div className="hero-copy">
            <p className="hero-tagline">Code the past. <em>Protect the future.</em></p>
            <ul className="hero-chips" aria-label="Hackathon at a glance">
              <li className={free ? 'hero-chip hero-chip--free' : 'hero-chip'}>{free ? 'Free registration' : `₹${fee} per team`}</li>
              <li className="hero-chip">Teams of 3–5</li>
            </ul>
            <div className="hero-ctas">
              <a href="#tracks" className="btn btn--primary">
                Register your team <ArrowRight size={18} aria-hidden="true" />
              </a>
              <a
                href="/docs/srusti-techhack-3-problem-statements.pdf"
                className="btn btn--glass-dark"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Download size={17} aria-hidden="true" /> Problem statements (PDF)
              </a>
            </div>
          </div>

          <HeroCountdown />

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
              <dt><Trophy size={16} aria-hidden="true" /> Prize pool</dt>
              <dd>₹{totals.prize.toLocaleString('en-IN')}</dd>
            </div>
          </dl>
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
          maxFps={60}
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

      <InfoDesk
        venueLabel={venueLabel}
        totalPrize={totals.prize}
        trackCount={events.length}
        free={free}
        teamFee={fee}
        lunchFee={lunch}
      />

      {/* ───────────────── TRACKS ───────────────── */}
      <section id="tracks" className="tracks" aria-labelledby="tracks-heading">
        <header className="tracks-heading">
          <div>
            <h2 id="tracks-heading">Problem statements</h2>
            <p role="status">
              {events.length > 1 ? `Choose one of ${events.length} tracks per team.` : events.length ? 'Explore the track below.' : 'No tracks are currently listed.'}
            </p>
          </div>
          <a className="tracks-pdf" href="/docs/srusti-techhack-3-problem-statements.pdf" download>
            <Download size={17} aria-hidden="true" /> Problem statements PDF
          </a>
        </header>

        <div className="track-list" aria-busy={loading}>
          {events.map((event, index) => {
            const [name] = splitTitle(event.title);
            const art = event.slug === GENBRIDGE_SLUG || event.slug === HERITAGEPULSE_SLUG
              ? trackArtwork[event.slug]
              : undefined;
            const image = art ?? (index % 2 ? HERITAGE_PHOTO : GENBRIDGE_PHOTO);
            const defaultEvent = DEFAULT_EVENTS.find(({ slug }) => slug === event.slug);
            const summary = event.rulesJson.challengeSummary;
            const canRegister = event.isOpen && !event.registrationFull && !loading;

            return (
              <article
                key={event.id}
                className="track"
                data-track={event.slug}
                aria-labelledby={`track-${event.slug}`}
                data-reveal
                style={vars({ '--d': `${(index % 2) * 85}ms` })}
              >
                <div className="track-art">
                  <img
                    src={image.src}
                    alt={image.photo.alt}
                    width={image.width}
                    height={image.height}
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="track-title">
                    <p className="track-kicker">Track {index + 1}{events.length > 1 && ` of ${events.length}`}</p>
                    <h3 id={`track-${event.slug}`} className="track-name">{name}</h3>
                  </div>
                </div>
                <div className="track-info">
                  <p className="track-summary">
                    {art && summary === defaultEvent?.rulesJson.challengeSummary ? art.summary : summary}
                  </p>

                  <dl className="track-meta">
                    <div><dt>Registration</dt><dd>{isFreeRegistration(event) ? 'Free' : `₹${event.baseFee.toLocaleString('en-IN')}/team`}</dd></div>
                    <div><dt>Prize pool</dt><dd>₹{event.prizePoolTotal.toLocaleString('en-IN')}</dd></div>
                  </dl>

                  <div className="track-actions">
                    <a {...spaLinkProps({ page: 'event', slug: event.slug }, onNavigate)} className="track-brief">
                      Read full brief <ArrowRight size={17} aria-hidden="true" />
                    </a>
                    {canRegister ? (
                      <a {...spaLinkProps({ page: 'register', slug: event.slug }, onNavigate)} className="track-register">
                        {registerLabel(event, loading)} <ArrowUpRight size={17} aria-hidden="true" />
                      </a>
                    ) : (
                      <button type="button" className="track-register" disabled>
                        {registerLabel(event, loading)}
                      </button>
                    )}
                  </div>

                  {art && <TrackExample slug={event.slug} />}
                  <p className="track-credit">
                    Photo by <a href={commonsPage(image.photo)} target="_blank" rel="noopener noreferrer">{image.photo.author}</a>
                    {' · '}<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">{image.photo.license}</a>
                  </p>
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
                    <a {...spaLinkProps(action.route, onNavigate)} className="journey-link">
                      {action.label} <ArrowRight size={15} aria-hidden="true" />
                    </a>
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

      {/* ───────────────── MANIFESTO (sticky, scroll-lit + image scatter) ───────────────── */}
      <section id="story" className="manifesto" data-scroll="pin" aria-labelledby="story-heading">
        <div className="manifesto-stage">
          <ImageScatter data={MANIFESTO_SCATTER} className="manifesto-scatter" />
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
                <a {...spaLinkProps({ page: 'track' }, onNavigate)} className="btn btn--dark">
                  Track status <ArrowRight size={16} aria-hidden="true" />
                </a>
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
          <img src={finaleWheelReal} alt="" width={1280} height={934} loading="lazy" decoding="async" />
        </div>
        <div className="finale-copy" data-reveal>
          <KonarkWheel className="finale-wheel" />
          <h2 id="finale-heading" className="display"><SplitText text={"Slots are limited.\nRegister your team today."} accent={['today.']} /></h2>
          <div className="finale-actions">
            {events.map((event) => {
              const canRegister = event.isOpen && !event.registrationFull && !loading;
              return canRegister ? (
                <a
                  key={event.id}
                  {...spaLinkProps({ page: 'register', slug: event.slug }, onNavigate)}
                  className="btn btn--primary"
                >
                  {`Register for ${splitTitle(event.title)[0]}`}
                  <ArrowRight size={17} aria-hidden="true" />
                </a>
              ) : (
                <button
                  key={event.id}
                  type="button"
                  className="btn btn--primary"
                  disabled
                >
                  {`${splitTitle(event.title)[0]} · ${registerLabel(event, loading)}`}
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
