import {
  ArrowRight, ArrowUpRight, Calendar, CalendarPlus, Flag, Laptop, Layers3, MapPin, Megaphone, MessageCircle, Phone, Radio, Users,
} from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ACADEMY_ADDRESS, ACADEMY_MAP_URL, DEFAULT_VENUE, EVENT_BRAND, HACKATHON_DATE_LABEL } from '../../lib/academy';
import { KEY_DATES, WHATSAPP_GROUP_URL } from '../../lib/eventInfo';
import { spaLinkProps, type AppRoute } from '../Navbar';
import heritageLine from '../../assets/heritage-line.webp';
import { PanelWave } from './PanelWave';
import '../../styles/info-desk.css';

/** One per KEY_DATES entry, in the same order. */
const DATE_ICONS = [Users, Megaphone, Layers3, Laptop, Flag];

const UpdatesQr = lazy(() => import('./UpdatesQr'));

function UpdatesQrPanel() {
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const target = box.current;
    if (!target) return;
    if (!('IntersectionObserver' in window)) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setVisible(true);
      observer.disconnect();
    }, { rootMargin: '200px' });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  return (
    <div className="idk-qr" ref={box}>
      {visible && <Suspense fallback={null}><UpdatesQr /></Suspense>}
    </div>
  );
}

interface InfoDeskProps {
  venueLabel: string;
  dateLabel: string;
  registrationClose: number | null;
  onNavigate: (next: AppRoute) => void;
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

export function InfoDesk({ venueLabel, dateLabel, registrationClose, onNavigate }: InfoDeskProps) {
  const venue = venueLabel || DEFAULT_VENUE;
  const scheduled = dateLabel === HACKATHON_DATE_LABEL;
  const deadlines = KEY_DATES.map((date, index) => {
    if (index !== 0 || registrationClose === null) return date;
    // The registration endpoint closes at the following midnight in IST.
    const lastDay = new Date(registrationClose + 330 * 60_000 - 1);
    return {
      ...date,
      iso: lastDay.toISOString().slice(0, 10),
      label: lastDay.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }),
    };
  }).filter((date) => scheduled || date.iso !== '2027-02-04' && date.iso !== '2027-02-05')
    .sort((a, b) => a.iso.localeCompare(b.iso));

  return (
    <section id="info-desk" className="info-desk" aria-labelledby="info-desk-heading">
      <div className="info-desk-inner">
        <header className="idk-header">
          <div>
            <p className="idk-label idk-label--line">Event information</p>
            <h2 id="info-desk-heading" className="display">Information <em>desk</em></h2>
            <p>Key dates, venue and official updates in one place.</p>
          </div>
          <a className="idk-btn idk-btn--blue" {...spaLinkProps({ page: 'team' }, onNavigate)}>
            <Users size={20} aria-hidden="true" /> Meet the organizers <ArrowRight size={18} aria-hidden="true" />
          </a>
        </header>

        <div className="idk-grid" data-reveal>
          <ol className="idk-dates">
            {deadlines.map(({ iso, label, text }) => {
              const Icon = DATE_ICONS[KEY_DATES.findIndex((date) => date.text === text)] ?? Calendar;
              return (
                <li key={text}>
                  <time dateTime={iso}><Calendar size={20} aria-hidden="true" /> {label}</time>
                  <Icon className="idk-date-icon" size={28} strokeWidth={1.75} aria-hidden="true" />
                  <span>{text}</span>
                </li>
              );
            })}
          </ol>

          <div className="idk-event">
            <div className="idk-fact">
              <Calendar size={34} strokeWidth={1.75} aria-hidden="true" />
              <p className="idk-label">Event date</p>
              <h3>{dateLabel}</h3>
              {scheduled && <p>Report by 8:00 AM IST, Thursday 4 February.</p>}
            </div>
            <div className="idk-fact">
              <MapPin size={34} strokeWidth={1.75} aria-hidden="true" />
              <p className="idk-label">Venue</p>
              <p><strong>{venue}</strong></p>
              {venue !== ACADEMY_ADDRESS && <p>{ACADEMY_ADDRESS}</p>}
            </div>
            <div className="idk-actions">
              {scheduled && <button type="button" className="idk-btn idk-btn--fill" onClick={() => downloadInvite(venue)}>
                <CalendarPlus size={20} aria-hidden="true" /> Add to calendar
              </button>}
              <a className="idk-btn" href={ACADEMY_MAP_URL} target="_blank" rel="noopener noreferrer">
                <MapPin size={20} aria-hidden="true" /> Open in Google Maps <ArrowUpRight size={17} aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="idk-updates">
            <div className="idk-fact">
              <Radio size={38} strokeWidth={1.75} aria-hidden="true" />
              <h3><span className="idk-label">Get official</span> Updates</h3>
            </div>
            <div className="idk-join">
              <UpdatesQrPanel />
              <a href={WHATSAPP_GROUP_URL} target="_blank" rel="noopener noreferrer">
                <span className="idk-whatsapp" aria-hidden="true"><MessageCircle size={42} strokeWidth={1.6} /><Phone size={17} /></span>
                <span>Join on WhatsApp <ArrowUpRight size={18} aria-hidden="true" /></span>
              </a>
            </div>
          </div>
        </div>
        <img className="idk-heritage" src={heritageLine} alt="" width={1100} height={323} loading="lazy" decoding="async" />
        <PanelWave />
      </div>
    </section>
  );
}
