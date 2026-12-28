import { ArrowUpRight, CalendarPlus, Mail, Phone } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useState, type CSSProperties, type PointerEvent } from 'react';
import { ACADEMY_ADDRESS, ACADEMY_MAP_URL, DEFAULT_VENUE, EVENT_BRAND, HACKATHON_DATE_LABEL, HACKATHON_START } from '../../lib/academy';
import {
  ACADEMY_FACTS,
  ACADEMY_PROGRAMMES,
  CONTACT_EMAIL,
  KEY_DATES,
  ORGANIZERS,
  STUDENT_ORGANIZERS,
  WHATSAPP_GROUP_URL,
} from '../../lib/eventInfo';
import { useCountUp, useInView } from '../../lib/motion';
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
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
  const escape = (text: string) => text.replace(/[\\;,]/g, '\\$&');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Srusti TechHack//EN',
    'BEGIN:VEVENT',
    'UID:srusti-techhack-3-0',
    `DTSTAMP:${stamp}`,
    // All-day event over both days; DTEND is exclusive.
    'DTSTART;VALUE=DATE:20270204',
    'DTEND;VALUE=DATE:20270206',
    `SUMMARY:${escape(EVENT_BRAND)}`,
    `DESCRIPTION:${escape('Reporting time: 8:00 AM IST on 4 February 2027.')}`,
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

  const venue = venueLabel || DEFAULT_VENUE;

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
            <h3>{HACKATHON_DATE_LABEL}</h3>
            <Countdown />
            <p>Reporting time: 8:00 AM IST, Thursday 4 February.</p>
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
            <p className="idk-muted">1st ₹15,000 with internship · 2nd&nbsp;₹13,000 · 3rd&nbsp;₹7,000</p>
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
            <p className="idk-muted" aria-live="polite">1 leader and {teamSize - 1} teammates, all with a valid college ID. Open to all college students; individual entries are not allowed.</p>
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

          <article className="idk-card idk-dates" data-reveal onPointerMove={glow}>
            <h3>Key dates, 2027</h3>
            <ol>
              {KEY_DATES.map(({ iso, label, text }) => (
                <li key={iso}>
                  <time dateTime={iso}>{label}</time>
                  <span>{text}</span>
                </li>
              ))}
            </ol>
          </article>

          <article className="idk-card idk-card--dark idk-updates" data-reveal style={delay(110)} onPointerMove={glow}>
            <h3>Get official updates</h3>
            <p>Scan to join the TechHack 3.0 WhatsApp group.</p>
            <div className="idk-qr">
              <QRCodeSVG value={WHATSAPP_GROUP_URL} size={184} level="M" marginSize={4} title="QR code: join the Srusti TechHack 3.0 WhatsApp group" />
            </div>
            <a className="idk-btn" href={WHATSAPP_GROUP_URL} target="_blank" rel="noopener noreferrer">
              Join on WhatsApp <ArrowUpRight size={15} aria-hidden="true" />
            </a>
          </article>

          <article className="idk-card idk-wide" data-reveal onPointerMove={glow}>
            <div className="idk-contact-head">
              <h3>Contact the organisers</h3>
              <a className="idk-text-link" href={`mailto:${CONTACT_EMAIL}`}>
                <Mail size={16} aria-hidden="true" /> {CONTACT_EMAIL}
              </a>
            </div>
            <ul className="idk-contacts">
              {ORGANIZERS.map(({ name, role, phone }) => (
                <li key={phone}>
                  <strong>{name}</strong>
                  <span className="idk-muted">{role}</span>
                  <a className="idk-text-link" href={`tel:+91${phone}`} aria-label={`Call ${name}, ${phone}`}>
                    <Phone size={15} aria-hidden="true" /> {phone}
                  </a>
                </li>
              ))}
            </ul>
            <dl className="idk-students">
              {STUDENT_ORGANIZERS.map(({ role, names }) => (
                <div key={role}>
                  <dt>{role}</dt>
                  <dd>{names.join(', ')}</dd>
                </div>
              ))}
            </dl>
          </article>

          <article className="idk-card idk-about" data-reveal onPointerMove={glow}>
            <h3>About Srusti</h3>
            <p className="idk-muted">
              Srusti Academy of Management and Technology (Autonomous), Bhubaneswar, has offered management and technology education for over two decades.
            </p>
            <dl className="idk-facts">
              {ACADEMY_FACTS.map(({ term, detail }) => (
                <div key={term}><dt>{term}</dt><dd>{detail}</dd></div>
              ))}
            </dl>
            <h4>Programmes</h4>
            <dl className="idk-facts">
              {ACADEMY_PROGRAMMES.map(({ level, courses }) => (
                <div key={level}><dt>{level}</dt><dd>{courses}</dd></div>
              ))}
            </dl>
          </article>

          <article className="idk-card idk-partner" data-reveal style={delay(110)} onPointerMove={glow}>
            <h3>About ESSPL</h3>
            <p className="idk-muted">
              Enterprise System Solutions Pvt. Ltd. (ESSPL), our collaborator, was founded in 1998 and is headquartered in Bhubaneswar. It specialises in supply chain management, logistics and enterprise technology.
            </p>
            <p className="idk-muted">
              Its work spans artificial intelligence, intelligent automation, business analytics, enterprise integration and software engineering, with solutions for global organisations such as Maersk.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
