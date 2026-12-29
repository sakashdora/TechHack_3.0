import { ArrowRight, ArrowUpRight, CalendarPlus } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useState, type CSSProperties, type PointerEvent } from 'react';
import { ACADEMY_ADDRESS, ACADEMY_MAP_URL, DEFAULT_VENUE, EVENT_BRAND, HACKATHON_DATE_LABEL, HACKATHON_START } from '../../lib/academy';
import { KEY_DATES, WHATSAPP_GROUP_URL } from '../../lib/eventInfo';
import { spaLinkProps, type AppRoute } from '../Navbar';
import { SplitText } from '../ui/SplitText';
import '../../styles/info-desk.css';

interface InfoDeskProps {
  venueLabel: string;
  onNavigate: (next: AppRoute) => void;
}

const START = new Date(HACKATHON_START);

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

export function InfoDesk({ venueLabel, onNavigate }: InfoDeskProps) {
  const venue = venueLabel || DEFAULT_VENUE;

  return (
    <section id="info-desk" className="info-desk" aria-labelledby="info-desk-heading">
      <div className="info-desk-inner">
        <header className="info-desk-header" data-reveal>
          <h2 id="info-desk-heading" className="display">
            <SplitText text="Information Desk" accent={['Desk']} />
          </h2>
          <a className="idk-text-link" {...spaLinkProps({ page: 'team' }, onNavigate)}>
            Meet the organisers and coordinators <ArrowRight size={16} aria-hidden="true" />
          </a>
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

        </div>
      </div>
    </section>
  );
}
