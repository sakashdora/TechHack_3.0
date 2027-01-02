import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { DEFAULT_VENUE, HACKATHON_DATE_LABEL } from '../lib/academy';
import { currentSchedule, EVENT_PRIZE_POOL, registrationDeadlinePassed, type CampusEvent } from '../lib/defaultEvents';
import { isFreeRegistration } from '../lib/hackathonRules';
import { prefersReducedMotion } from '../lib/motion';
import { loadNightFonts } from '../lib/nightFonts';
import { GENBRIDGE_PHOTO, HERITAGE_PHOTO, licenseUrl } from '../lib/odishaPhotos';
import { newTab, shortName } from './footer/common';
import { PhotoViewer } from './lineage/PhotoViewer';
import { spaLinkProps, type AppRoute } from './Navbar';
import '../styles/lineage.css';

/**
 * TechHack 2.0 facts that are not recorded anywhere in the project yet.
 * Fill one in and its [TBD] tag on the page is replaced by the value.
 */
const PAST = {
  date: '', venue: '', participants: '', teams: '', theme: '', tracks: '', teamSize: '', prizes: '',
  winners: '', projects: '', judges: '', prizeMoney: '',
};

/** What each photograph stands for on the wall, by file name. New photos are added after these. */
const CHAPTERS: Record<string, { title: string; text: string; gap: string; fact: keyof typeof PAST }> = {
  '01-prize-cheque-presentation': { title: 'Prizes', text: 'A prize cheque handed over on stage, under the TechHack 2.0 backdrop.', gap: 'Winners', fact: 'winners' },
  '02-teams-at-work': { title: 'Teams', text: 'Heads down over laptops, working side by side.', gap: 'Projects built', fact: 'projects' },
  '04-guests-and-students-in-the-hall': { title: 'Hall sessions', text: 'Guests seated at the front, students standing behind them.', gap: 'Speakers and judges', fact: 'judges' },
  '03-winner-award-presentation': { title: 'Campus energy', text: 'Balloons, a crowded stage and a winner’s board held up for the cameras.', gap: 'Prize money', fact: 'prizeMoney' },
};
const ORDER = Object.keys(CHAPTERS);

const files = import.meta.glob('../assets/techhack-2/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', {
  eager: true, query: '?url', import: 'default',
}) as Record<string, string>;

const PHOTOS = Object.entries(files)
  .map(([path, src]) => {
    const name = path.split('/').pop()!.replace(/\.\w+$/, '');
    const words = name.replace(/^\d+[-_ ]*/, '').replace(/[-_]+/g, ' ').trim();
    const caption = words ? words[0].toUpperCase() + words.slice(1) : 'TechHack 2.0';
    const rank = ORDER.indexOf(name);
    return { src, name, caption, rank: rank < 0 ? ORDER.length : rank, chapter: CHAPTERS[name] };
  })
  .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, undefined, { numeric: true }));

const DOOR_ART: Record<string, { art: typeof GENBRIDGE_PHOTO; position: string }> = {
  genbridge: { art: GENBRIDGE_PHOTO, position: '9% 50%' },
  heritagepulse: { art: HERITAGE_PHOTO, position: '51% 50%' },
};

const Fact = ({ value }: { value: string }) => (value ? <>{value}</> : <span className="ln-tbd">[TBD]</span>);

/** A Konark-style chariot wheel in thin teal line, behind the empty frame. */
function Wheel() {
  const ring = (r: number, width = 1) => <circle r={r} strokeWidth={width} />;
  const around = (count: number, offset: number, shape: ReactNode) => Array.from({ length: count }, (_, i) => (
    <g key={i} transform={`rotate(${offset + (i * 360) / count})`}>{shape}</g>
  ));
  return (
    <svg viewBox="-200 -200 400 400" fill="none" stroke="currentColor" aria-hidden="true">
      {ring(196, 3)}{ring(184)}{ring(154, 2)}{ring(52, 2)}{ring(40)}{ring(14, 2)}
      {around(8, 0, <><path d="M-6,-52C-20,-92 -8,-124 0,-154C8,-124 20,-92 6,-52Z" /><circle cy="-104" r="14" /><circle cy="-104" r="6" /><path d="M0,-40V-14" /></>)}
      {around(8, 22.5, <><path d="M0,-52V-154" /><circle cy="-112" r="4" /></>)}
      {around(64, 0, <circle cy="-169" r="5" />)}
      {around(48, 0, <circle cy="-190" r="2" />)}
    </svg>
  );
}

/** A framed picture under its own gallery lamp. */
const Hung = ({ children }: { children: ReactNode }) => (
  <div className="ln-hang">
    <span className="ln-beam" aria-hidden="true" />
    <span className="ln-lamp" aria-hidden="true" />
    <div className="ln-frame">{children}</div>
  </div>
);

interface LineageViewProps {
  events: CampusEvent[];
  onNavigate: (next: AppRoute) => void;
}

/** From TechHack 2.0 to Virasat: last edition's photographs on a wall, and an empty frame for the next one. */
export function LineageView({ events, onNavigate }: LineageViewProps) {
  const root = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [motion] = useState(() => !prefersReducedMotion());

  useEffect(loadNightFonts, []);

  // The gallery lamps come on, and the line from 2.0 to 3.0 draws, as each is reached.
  useEffect(() => {
    if (!motion || !root.current) return;
    const seen = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('on');
      seen.unobserve(entry.target);
    }), { threshold: 0.3 });
    root.current.querySelectorAll('[data-reveal]').forEach((el) => seen.observe(el));
    return () => seen.disconnect();
  }, [motion]);

  const first = events[0];
  const schedule = first && currentSchedule(first.slug, first.venueLabel, first.eventDateLabel);
  const dates = schedule?.eventDateLabel || HACKATHON_DATE_LABEL;
  const venue = schedule?.venueLabel || DEFAULT_VENUE;
  const hall = venue.split(',')[0];
  const prize = `₹${(first?.prizePoolTotal || EVENT_PRIZE_POOL).toLocaleString('en-IN')}`;
  const free = isFreeRegistration(first);
  const open = events.some((e) => e.isOpen && !e.registrationFull && !registrationDeadlinePassed(e));
  const doors = events.filter((e) => DOOR_ART[e.slug]);

  const homeSection = (id: string) => spaLinkProps({ page: 'home', hash: id }, onNavigate);
  const register = open && first ? spaLinkProps({ page: 'register', slug: first.slug }, onNavigate) : homeSection('tracks');
  const registerLabel = open ? 'Register your team' : 'See the problem statements';

  const tilt = (e: PointerEvent<HTMLElement>) => {
    if (!motion || e.pointerType !== 'mouse') return;
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${((e.clientX - box.left) / box.width - 0.5) * 90}px`);
  };

  return (
    <main id="main-content" className={motion ? 'ln ln-motion' : 'ln'} ref={root} tabIndex={-1}>
      <section className="ln-wrap ln-hero" aria-labelledby="ln-title" onPointerMove={tilt}>
        <div>
          <h1 id="ln-title">The next photograph is yours.</h1>
          <p>TechHack 2.0 is on the wall below. This frame is kept for TechHack 3.0, Virasat, on {dates}.</p>
          <div className="ln-actions">
            <a className="ln-btn ln-btn-accent" {...register}>{registerLabel}</a>
            {PHOTOS.length > 0 && <a className="ln-link" href="#photos">See TechHack 2.0</a>}
          </div>
        </div>
        <div>
          <Hung>
            <a className="ln-opening" aria-label={`${registerLabel} for TechHack 3.0`} {...register}>
              <Wheel />
              <span className="ln-reserved">
                <strong lang="or">ବିରାସତ</strong>
                <span>TechHack 3.0</span>
                <small>{dates}</small>
              </span>
              <span className="ln-claim" aria-hidden="true">{open ? 'Put your team here' : 'See the challenges'}</span>
            </a>
          </Hung>
          <p className="ln-plaque"><b>{open ? 'Reserved for your team' : 'Reserved for TechHack 3.0'}</b>Not yet photographed</p>
        </div>
      </section>

      {PHOTOS.length > 0 && (
        <section className="ln-wall" id="photos" aria-labelledby="ln-past">
          <div className="ln-wrap">
            <div className="ln-wall-head">
              <div>
                <h2 id="ln-past">TechHack 2.0</h2>
                <p>{PHOTOS.length === 4 ? 'Four' : PHOTOS.length} photographs from the last edition. Select one to look closer.</p>
              </div>
              <ul className="ln-catalog">
                <li>Date <Fact value={PAST.date} /></li>
                <li>Venue <Fact value={PAST.venue} /></li>
                <li>Participants <Fact value={PAST.participants} /></li>
                <li>Teams <Fact value={PAST.teams} /></li>
              </ul>
            </div>
            <div className="ln-plates">
              {PHOTOS.map(({ src, name, caption, chapter }, i) => (
                <figure className="ln-plate" data-reveal key={name}>
                  <Hung>
                    <button
                      type="button"
                      className="ln-opening"
                      aria-label={`Open photo: ${caption}`}
                      onClick={(e) => { opener.current = e.currentTarget; setViewing(i); }}
                    >
                      <img src={src} alt={`${caption}, TechHack 2.0`} width={400} height={300} loading="lazy" decoding="async" />
                    </button>
                  </Hung>
                  <figcaption>
                    <h3>{chapter?.title ?? caption}</h3>
                    {chapter && <p>{chapter.text}</p>}
                    {chapter && <p className="ln-meta">{chapter.gap} <Fact value={PAST[chapter.fact]} /></p>}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="ln-ledger" aria-labelledby="ln-turn">
        <div className="ln-wrap">
          <h2 id="ln-turn">From 2.0 to 3.0</h2>
          <div className="ln-thread" data-reveal aria-hidden="true"><span>2.0</span><i /><span>3.0</span></div>
          <table>
            <thead><tr><th scope="col">Detail</th><th scope="col">TechHack 2.0</th><th scope="col">TechHack 3.0</th></tr></thead>
            <tbody>
              {([
                ['Theme', PAST.theme, 'Virasat: heritage and technology'],
                ['Tracks', PAST.tracks, doors.map((e) => shortName(e.title)).join(' and ')],
                ['Dates', PAST.date, dates],
                ['Venue', PAST.venue, hall],
                ['Teams', PAST.teamSize, free ? '3 to 5 members, free entry' : '3 to 5 members'],
                ['Prizes', PAST.prizes, `${prize} in total`],
              ] as const).map(([label, before, now]) => (
                <tr key={label}><th scope="row">{label}</th><td><Fact value={before} /></td><td>{now}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="ln-next ln-wrap" aria-labelledby="ln-next">
        <div className="ln-next-head">
          <h2 id="ln-next">TechHack 3.0: Virasat</h2>
          <p>Virasat means heritage. Choose a door: what people know, or what they built.</p>
        </div>
        <div className="ln-doors">
          {doors.map((event) => {
            const { art, position } = DOOR_ART[event.slug];
            const name = shortName(event.title);
            return (
              <article className="ln-door" key={event.slug}>
                <span className="ln-jamb"><span><span>
                  <img src={art.src} alt={art.photo.alt} width={art.width} height={art.height} loading="lazy" decoding="async" style={{ objectPosition: position }} />
                </span></span></span>
                <h3>{name}</h3>
                <p>{event.subtitle}</p>
                <a {...spaLinkProps({ page: 'event', slug: event.slug }, onNavigate)}>Read the {name} challenge</a>
                <p className="ln-credit">Photo: {art.photo.author}, <a href={licenseUrl(art.photo)} {...newTab}>{art.photo.license}</a></p>
              </article>
            );
          })}
        </div>
        <p className="ln-invite">
          <span>On {dates}, teams of 3 to 5 meet in {hall.replace(/ /g, '\u00a0')}.</span>
          <span>{free ? 'Entry is free. ' : ''}The prizes add up to {prize}.</span>
        </p>
        <div className="ln-actions">
          <a className="ln-btn ln-btn-accent" {...register}>{registerLabel}</a>
          <a className="ln-link" {...homeSection('guidelines')}>View guidelines</a>
        </div>
        <p className="ln-where">{venue}, Bhubaneswar</p>
      </section>

      <PhotoViewer photos={PHOTOS} index={viewing} onChange={setViewing} opener={opener} />
    </main>
  );
}
