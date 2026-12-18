import { ArrowRight, BookOpen, CalendarDays, CheckCircle2, ClipboardCheck, CodeXml, Landmark, MapPin, Pause, Play, Presentation, SquareCheckBig, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ACADEMY_ADDRESS, ACADEMY_MAP_URL, EVENT_BRAND, ORGANIZER_LABEL } from '../lib/academy';
import type { CampusEvent } from '../lib/defaultEvents';
import { EventBrands, type AppRoute } from './Navbar';
import teamIllustration from '../assets/virasat-team.jpg';
import heritageIllustration from '../assets/virasat-landscape.jpg';

const steps = [
  { icon: ClipboardCheck, title: 'Choose a problem', description: 'Pick a real challenge that interests your team and has a clear impact.', image: heritageIllustration },
  { icon: CodeXml, title: 'Build a prototype', description: 'Work together to design and build a working prototype.', image: teamIllustration },
  { icon: Presentation, title: 'Demo your solution', description: 'Show what you built, how it works, and the impact it creates.', image: teamIllustration },
];

const marqueeFrames = [
  { image: heritageIllustration, position: 'left center' },
  { image: teamIllustration, position: 'center' },
  { image: heritageIllustration, position: 'right center' },
  { image: heritageIllustration, position: 'center bottom' },
];

interface HomeViewProps {
  events: CampusEvent[];
  loading: boolean;
  onNavigate: (next: AppRoute) => void;
}

export function HomeView({ events, loading, onNavigate }: HomeViewProps) {
  const primary = events[0];
  const [motionPaused, setMotionPaused] = useState(false);

  useEffect(() => {
    const section = document.getElementById(window.location.hash.slice(1));
    section?.scrollIntoView({ behavior: 'instant' });
  }, []);

  return (
    <main>
      <section className="event-hero" aria-labelledby="event-heading">
        <div className="event-hero-copy">
          <p className="event-kicker">IT Hackathon</p>
          <h1 id="event-heading">Srusti<br />TechHack 3.0</h1>
          <p className="event-intro">Team up, solve a challenge, and build a working prototype.</p>
          <a href="#tracks" className="event-button">
            Explore the hackathon <ArrowRight aria-hidden="true" />
          </a>
        </div>
      </section>

      <div className="event-marquee" data-paused={motionPaused}>
        <div className="event-marquee-window" aria-hidden="true">
          <div className="event-marquee-track">
            {[0, 1].map((copy) => (
              <div className="event-marquee-group" key={copy}>
                {marqueeFrames.map(({ image, position }) => (
                  <img key={position} src={image} style={{ objectPosition: position }} alt="" loading="lazy" />
                ))}
              </div>
            ))}
          </div>
        </div>
        <button className="event-marquee-control" type="button" onClick={() => setMotionPaused(!motionPaused)}>
          {motionPaused ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}
          {motionPaused ? 'Play gallery' : 'Pause gallery'}
        </button>
      </div>

      <ol className="event-steps" aria-label="Hackathon steps">
        {steps.map(({ icon: Icon, title }) => (
          <li key={title}><Icon aria-hidden="true" />{title}</li>
        ))}
      </ol>

      <section id="about" className="event-about" aria-labelledby="about-heading">
        <div className="event-about-copy">
          <h2 id="about-heading">About the hackathon</h2>
          <p>Bring an idea, work as a team, and turn your solution into a working prototype.</p>
        </div>
        <img src={teamIllustration} width={1200} height={800} alt="" loading="lazy" />
      </section>

      <section id="how-it-works" className="event-how" aria-labelledby="how-heading">
        <h2 id="how-heading" className="event-section-title">How it works</h2>
        <ol className="event-step-cards">
          {steps.map(({ icon: Icon, title, description, image }, index) => (
            <li key={title}>
              <div className="event-comic-frame">
                <img src={image} alt="" loading="lazy" />
              </div>
              <div className="event-comic-caption">
                <Icon aria-hidden="true" />
                <h3>{title}</h3>
                <p>{description}</p>
                {index === 0 && <a href="#tracks">View tracks <ArrowRight size={16} aria-hidden="true" /></a>}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="event-prepare" aria-labelledby="prepare-heading">
        <h2 id="prepare-heading" className="event-section-title">What to prepare</h2>
        <ul>
          {['A problem worth solving', 'A plan for your prototype', 'A short demo of what you built'].map((item) => (
            <li key={item}><SquareCheckBig aria-hidden="true" />{item}</li>
          ))}
        </ul>
      </section>

      <div className="mx-auto max-w-7xl px-4 pb-8 sm:px-8">
        <div className="event-facts">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4 text-slate-500" aria-hidden="true" />
              {primary?.eventDateLabel || 'Dates to be announced'}
            </span>
            <a
              href={ACADEMY_MAP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 hover:underline"
            >
              <MapPin className="h-4 w-4 text-slate-500" aria-hidden="true" />
              {primary?.venueLabel || ACADEMY_ADDRESS}
            </a>
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-4 w-4 text-slate-500" aria-hidden="true" />
              2–5 members per team
            </span>
        </div>

        {/* Problem Statements / Tracks */}
        <section id="tracks" className="mt-12 scroll-mt-24" aria-labelledby="tracks-heading">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="tracks-heading" className="event-display text-4xl text-slate-900 sm:text-5xl">
              Choose your track
            </h2>
            <span className="text-sm text-slate-600" role="status">{loading ? 'Checking availability…' : `${events.length} ${events.length === 1 ? 'track' : 'tracks'}`}</span>
          </div>

          <div className="mt-4 grid gap-5 md:grid-cols-2" aria-busy={loading}>
            {events.map((event) => (
              <article
                key={event.id}
                className="event-track flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 sm:p-7"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-slate-700">
                      <span className="event-track-icon">
                        {event === primary ? <BookOpen size={20} aria-hidden="true" /> : <Landmark size={20} aria-hidden="true" />}
                      </span>
                      {event.trackTitle}
                    </span>
                    <span
                      className={`rounded px-2.5 py-0.5 text-xs font-semibold ${
                        event.registrationFull
                          ? 'bg-amber-50 text-amber-800'
                          : event.isOpen
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {event.registrationFull ? 'Slots full' : event.isOpen ? 'Open' : 'Closed'}
                    </span>
                  </div>

                  <h3 className="event-display mt-5 text-3xl text-slate-900">{event.title}</h3>
                  <p className="mt-1 text-sm text-slate-600">{event.subtitle}</p>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">{event.rulesJson.challengeSummary}</p>

                  <dl className="mt-4 grid grid-cols-3 gap-2 rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs">
                    <div>
                      <dt className="text-slate-500">Entry Fee</dt>
                      <dd className="mt-0.5 font-mono font-semibold text-slate-900">₹{event.baseFee}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Team Limit</dt>
                      <dd className="mt-0.5 font-mono font-semibold text-slate-900">{event.maxTeams} teams</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Prize Pool</dt>
                      <dd className="mt-0.5 font-mono font-semibold text-slate-900">
                        ₹{event.prizePoolTotal.toLocaleString('en-IN')}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-5 flex flex-wrap gap-2.5 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'event', slug: event.slug })}
                    className="min-h-10 flex-1 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    View Details
                  </button>
                  <button
                    type="button"
                    disabled={!event.isOpen || event.registrationFull || loading}
                    onClick={() => onNavigate({ page: 'register', slug: event.slug })}
                    className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {event.registrationFull
                      ? 'Slots full'
                      : !event.isOpen
                        ? 'Closed'
                        : loading
                          ? 'Loading…'
                          : 'Register Team'}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Deliverables & Quick Actions */}
        <section className="mt-8 grid gap-5 md:grid-cols-2">
          <article className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-bold text-slate-900">Hackathon Deliverables Checklist</h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              {[
                'Working prototype satisfying track requirements',
                'Source code repository with a clear README',
                'Short design note (1–2 pages) on method & limitations',
                '5–7 minute live demo during evaluation',
                'Valid college photo ID card at campus check-in',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </article>

          <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
            <div>
              <h2 className="text-base font-bold text-slate-900">Already registered?</h2>
              <p className="mt-2 text-sm text-slate-600">
                Use your Team Registration ID or Team Leader mobile number to check verification status, re-upload
                payment proof if requested, or download your team check-in QR pass.
              </p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate({ page: 'track' })}
                className="min-h-10 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                Open Track Status
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'volunteer' })}
                className="min-h-10 rounded-md border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                Volunteer Check-in
              </button>
            </div>
          </article>
        </section>

        <footer className="mt-10 border-t border-slate-200 pt-6 text-xs text-slate-500">
          <div className="event-footer-brands"><EventBrands /></div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p>{EVENT_BRAND} · {ORGANIZER_LABEL}</p>
            <p>{ACADEMY_ADDRESS}</p>
            <button type="button" className="font-semibold underline" onClick={() => onNavigate({ page: 'admin' })}>
              Admin Desk
            </button>
          </div>
        </footer>
      </div>
    </main>
  );
}
