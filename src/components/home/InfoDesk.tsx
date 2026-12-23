import { ArrowUpRight, CalendarPlus } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { ACADEMY_ADDRESS, ACADEMY_MAP_URL, DEFAULT_VENUE, EVENT_BRAND, HACKATHON_START } from '../../lib/academy';
import { prefersReducedMotion, useCountUp, useInView } from '../../lib/motion';
import { SplitText } from '../ui/SplitText';
import '../../styles/info-desk.css';

interface InfoDeskProps {
  venueLabel: string;
  totalPrize: number;
  trackCount: number;
  free: boolean;
  teamFee: number;
  lunchFee: number;
}

const SCHEDULE_ITEMS = [
  {
    time: '08:30 AM',
    title: 'Reporting & QR check-in',
    detail: 'Verify college photo ID cards and scan your Team QR pass at the SAMT registration desk.',
  },
  {
    time: '09:00 AM',
    title: 'Opening briefing & kickoff',
    detail: 'Welcome address, track guidelines walkthrough, and team seating allocation.',
  },
  {
    time: '09:30 AM',
    title: 'Build sprint & mentor checks',
    detail: 'Build your working prototype, clean source README, and 1–2 page design note.',
  },
  {
    time: '03:30 PM',
    title: 'Live jury evaluation',
    detail: 'Demonstrate your solution end-to-end before the faculty and ESSPL industry jury.',
  },
  {
    time: '05:30 PM',
    title: 'Awards & closing',
    detail: 'Announcement of track winners, cash prizes, trophies, and participation certificates.',
  },
] as const;

const CHECKLIST_ITEMS = [
  {
    title: 'Mandatory photo ID & Team QR pass',
    detail: 'Every member must carry a valid College/Institution photo ID and your downloaded QR pass from Track Status.',
  },
  {
    title: 'Laptops, chargers & local setup',
    detail: 'Bring fully charged laptops, power adapters, and any required datasets or local tools pre-installed.',
  },
  {
    title: '3-part project hand-in',
    detail: 'Prepare a runnable prototype, source repository with a clear README, and a 1–2 page design note.',
  },
  {
    title: 'Original code & data consent',
    detail: 'All submitted work must be original. Prefer sample data, or obtain consent before using real community records.',
  },
] as const;

const START = new Date(HACKATHON_START);
const TEAM_SIZES = [3, 4, 5] as const;

/** Card that rises in with the page's reveal system and lights up under the pointer. */
function glow(event: PointerEvent<HTMLElement>) {
  const box = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty('--x', `${event.clientX - box.left}px`);
  event.currentTarget.style.setProperty('--y', `${event.clientY - box.top}px`);
}

const delay = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;

/** Its own component so the one-second tick does not re-render the whole section. */
function Countdown() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const left = Math.max(0, Math.floor((START.getTime() - now) / 1000));
  const two = (n: number) => String(n).padStart(2, '0');
  const days = Math.floor(left / 86400);

  return (
    <div className="idk-ring">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="46" className="idk-ring-track" />
        <circle cx="50" cy="50" r="46" className="idk-ring-sweep" pathLength={100} style={{ strokeDashoffset: 100 - ((left % 60) / 60) * 100 }} />
      </svg>
      {left ? (
        <p>
          <b>{days}</b>
          <span>{days === 1 ? 'day to go' : 'days to go'}</span>
          <span className="idk-clock" aria-hidden="true">
            {two(Math.floor(left / 3600) % 24)}:{two(Math.floor(left / 60) % 60)}:{two(left % 60)}
          </span>
        </p>
      ) : (
        <p><span>The event has started</span></p>
      )}
    </div>
  );
}

function PrizeAmount({ value }: { value: number }) {
  const [ref, inView] = useInView<HTMLParagraphElement>();
  const current = useCountUp(value, inView);
  return (
    <p className="idk-amount" ref={ref}>
      <span aria-hidden="true">₹{current.toLocaleString('en-IN')}</span>
      <span className="sr-only">₹{value.toLocaleString('en-IN')}</span>
    </p>
  );
}

function downloadInvite(venue: string) {
  const stamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const escape = (text: string) => text.replace(/[\\;,]/g, '\\$&');
  const checkIn = new Date(START.getTime() - 30 * 60 * 1000);
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Srusti TechHack//EN',
    'BEGIN:VEVENT',
    'UID:srusti-techhack-3-0',
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(checkIn)}`,
    `SUMMARY:${escape(`${EVENT_BRAND} check-in`)}`,
    `LOCATION:${escape(venue)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  link.download = 'srusti-techhack-3.ics';
  link.click();
  URL.revokeObjectURL(link.href);
}

export function InfoDesk({ venueLabel, totalPrize, trackCount, free, teamFee, lunchFee }: InfoDeskProps) {
  const [teamSize, setTeamSize] = useState<number>(TEAM_SIZES[0]);
  const [checked, setChecked] = useState<boolean[]>(() => CHECKLIST_ITEMS.map(() => false));
  const readyCard = useRef<HTMLElement>(null);

  const venue = venueLabel || DEFAULT_VENUE;
  const done = checked.filter(Boolean).length;
  const ready = done === CHECKLIST_ITEMS.length;

  const celebrate = () => {
    const host = readyCard.current;
    if (!host || prefersReducedMotion()) return;
    for (let i = 0; i < 24; i++) {
      const bit = document.createElement('i');
      bit.className = 'idk-burst';
      bit.style.background = ['var(--vermilion)', 'var(--ink)', '#f06a27'][i % 3];
      host.append(bit);
      bit.animate(
        [
          { transform: 'none', opacity: 1 },
          { transform: `translate(${(Math.random() - 0.5) * 300}px, ${-60 - Math.random() * 180}px) rotate(${Math.random() * 540}deg)`, opacity: 0 },
        ],
        { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.2,.8,.2,1)' }
      ).onfinish = () => bit.remove();
    }
  };

  const toggle = (index: number) => {
    const next = checked.map((value, i) => (i === index ? !value : value));
    setChecked(next);
    if (next.every(Boolean)) celebrate();
  };

  return (
    <section id="info-desk" className="info-desk" aria-labelledby="info-desk-heading">
      <div className="info-desk-inner">
        <header className="info-desk-header" data-reveal>
          <h2 id="info-desk-heading" className="display">
            <SplitText text="Information Desk" accent={['Desk']} />
          </h2>
        </header>

        <div className="idk-grid">
          <article className="idk-card idk-card--dark idk-date" data-reveal onPointerMove={glow}>
            <h3>Thursday, 4 February 2027</h3>
            <Countdown />
            <p>Check-in 8:30 AM. Report by 9:00 AM IST.</p>
            <button type="button" className="idk-btn" onClick={() => downloadInvite(venue)}>
              <CalendarPlus size={16} aria-hidden="true" /> Add to calendar
            </button>
          </article>

          <article className="idk-card idk-prize" data-reveal style={delay(110)} onPointerMove={glow}>
            <h3>Prize pool</h3>
            <svg className="idk-trophy" viewBox="0 0 100 100" aria-hidden="true">
              <path pathLength={100} d="M30 18h40v20c0 14-9 23-20 23s-20-9-20-23z" />
              <path pathLength={100} d="M30 24H17c0 14 6 21 16 22M70 24h13c0 14-6 21-16 22" />
              <path pathLength={100} d="M50 61v17M34 86h32l-4-8H38z" />
              <path className="idk-spark" d="M14 6l2.5 6.5L23 15l-6.5 2.5L14 24l-2.5-6.5L5 15l6.5-2.5z" />
              <path className="idk-spark idk-spark--late" d="M87 56l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
            </svg>
            <PrizeAmount value={totalPrize} />
            <p className="idk-muted">Cash prizes, plus trophies and certificates</p>
            <ul className="idk-chips">
              <li>{free ? 'Free registration' : `₹${teamFee} per team`}</li>
              {trackCount > 0 && <li>{trackCount} {trackCount === 1 ? 'track' : 'tracks'}</li>}
              <li>{free ? 'Optional campus lunch' : `Optional ₹${lunchFee} lunch`}</li>
            </ul>
          </article>

          <article className="idk-card idk-team" data-reveal onPointerMove={glow}>
            <h3>Your team</h3>
            <div className="idk-sizes" role="group" aria-label="Team size">
              {TEAM_SIZES.map((size) => (
                <button key={size} type="button" aria-pressed={teamSize === size} onClick={() => setTeamSize(size)}>
                  {size}
                </button>
              ))}
            </div>
            <div className="idk-people" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((i) => (
                <svg key={i} viewBox="0 0 40 50" className={i < teamSize ? 'idk-person' : 'idk-person idk-person--off'} style={{ '--i': i } as CSSProperties}>
                  <circle cx="20" cy="12" r="10" />
                  <path d="M3 48c0-30 34-30 34 0z" />
                </svg>
              ))}
            </div>
            <p className="idk-muted" aria-live="polite">1 leader and {teamSize - 1} teammates, all with a valid college ID</p>
          </article>

          <article className="idk-card idk-venue" data-reveal style={delay(110)} onPointerMove={glow}>
            <div>
              <h3>{venue}</h3>
              {venue !== ACADEMY_ADDRESS && <p className="idk-muted">{ACADEMY_ADDRESS}</p>}
              <a className="idk-btn" href={ACADEMY_MAP_URL} target="_blank" rel="noopener noreferrer">
                Open in Google Maps <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            </div>
            <svg className="idk-map" viewBox="0 0 300 200" role="img" aria-label="Illustration of a route to the campus, not a real map">
              <path className="idk-road" d="M-10 160H310M70-10V210M210-10V210M-10 60H310" />
              <path className="idk-route" pathLength={100} d="M20 160H70V60H210V105" />
              <circle className="idk-pulse" cx="210" cy="108" r="22" />
              <circle className="idk-pulse idk-pulse--late" cx="210" cy="108" r="22" />
              <circle cx="210" cy="108" r="10" fill="var(--ink)" />
              <circle cx="210" cy="108" r="4" fill="#f06a27" />
              <text x="222" y="130">SAMT</text>
            </svg>
          </article>

          <article className="idk-card idk-day" data-reveal onPointerMove={glow}>
            <h3>On the day</h3>
            <ol>
              {SCHEDULE_ITEMS.map((item) => (
                <li key={item.time}>
                  <i aria-hidden="true" />
                  <time>{item.time}</time>
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </article>

          <article ref={readyCard} className={ready ? 'idk-card idk-ready idk-ready--done' : 'idk-card idk-ready'} data-reveal style={delay(110)} onPointerMove={glow}>
            <div className="idk-ready-head">
              <h3>Ready for the day?</h3>
              <svg className="idk-meter" viewBox="0 0 40 40" aria-hidden="true">
                <circle cx="20" cy="20" r="16" />
                <circle cx="20" cy="20" r="16" pathLength={100} style={{ strokeDashoffset: 100 - (done / CHECKLIST_ITEMS.length) * 100 }} />
              </svg>
            </div>
            {CHECKLIST_ITEMS.map((item, i) => (
              <label key={item.title}>
                <input type="checkbox" checked={checked[i]} onChange={() => toggle(i)} />
                <span>
                  <strong>{item.title}</strong>
                  <small>{item.detail}</small>
                </span>
              </label>
            ))}
            <p className="idk-status" aria-live="polite">
              {ready ? 'Your team is ready' : `${done} of ${CHECKLIST_ITEMS.length} done`}
            </p>
            <a className="idk-btn idk-btn--main" href="#tracks">Register your team</a>
          </article>
        </div>
      </div>
    </section>
  );
}
