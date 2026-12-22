import { ArrowRight, ArrowUpRight, CalendarDays, CheckCircle2, Clock3, Download, IdCard, MapPin, Users } from 'lucide-react';
import { useState } from 'react';
import { ACADEMY_ADDRESS, ACADEMY_MAP_URL, DEFAULT_VENUE, HACKATHON_SCHEDULE_LABEL } from '../../lib/academy';
import type { AppRoute } from '../Navbar';
import { ScrambleText } from '../ui/ScrambleText';
import { SplitText } from '../ui/SplitText';
import { KonarkWheel } from './KonarkWheel';

interface InfoDeskProps {
  venueLabel: string;
  totalSlots: number;
  totalPrize: number;
  trackCount: number;
  free: boolean;
  teamFee: number;
  lunchFee: number;
  onNavigate: (next: AppRoute) => void;
}

type DeskTab = 'overview' | 'schedule' | 'checklist';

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

export function InfoDesk({
  venueLabel,
  totalSlots,
  totalPrize,
  trackCount,
  free,
  teamFee,
  lunchFee,
  onNavigate,
}: InfoDeskProps) {
  const [tab, setTab] = useState<DeskTab>('overview');
  const displayVenue = venueLabel || DEFAULT_VENUE;

  return (
    <section id="info-desk" className="info-desk" aria-labelledby="info-desk-heading">
      <div className="info-desk-inner">
        <div className="info-desk-intro" data-reveal>
          <p className="eyebrow eyebrow--ink">
            <ScrambleText text="Information desk" />
          </p>
          <h2 id="info-desk-heading" className="display">
            <SplitText text={'Everything you need\nbefore kickoff.'} accent={['kickoff.']} />
          </h2>
          <p className="info-desk-copy">
            Key reporting details, schedule, and team requirements — all in one place before you pick a track.
          </p>

          <div className="info-desk-actions">
            <a
              href="/docs/srusti-techhack-3-problem-statements.pdf"
              className="btn info-desk-btn-primary"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Download size={16} aria-hidden="true" /> Problem brief (PDF)
            </a>
            <button type="button" className="btn info-desk-btn-secondary" onClick={() => onNavigate({ page: 'track' })}>
              Track status <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="info-desk-board" data-reveal>
          <KonarkWheel className="info-desk-wheel" />

          <div className="info-desk-tabs" role="tablist" aria-label="Hackathon information tabs">
            {(
              [
                ['overview', 'Overview'],
                ['schedule', 'Schedule'],
                ['checklist', 'Team checklist'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                id={`desk-tab-${key}`}
                aria-selected={tab === key}
                aria-controls={`desk-panel-${key}`}
                className="info-desk-tab"
                onClick={() => setTab(key)}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'overview' && (
            <dl id="desk-panel-overview" role="tabpanel" aria-labelledby="desk-tab-overview" className="info-desk-ledger">
              <div>
                <dt><CalendarDays size={15} aria-hidden="true" /> Date &amp; reporting</dt>
                <dd>{HACKATHON_SCHEDULE_LABEL} (Check-in opens 08:30 AM)</dd>
              </div>
              <div>
                <dt><MapPin size={15} aria-hidden="true" /> Venue</dt>
                <dd>
                  <a href={ACADEMY_MAP_URL} target="_blank" rel="noopener noreferrer" className="info-desk-map">
                    <span>{displayVenue}</span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                  <span className="info-desk-sub">{ACADEMY_ADDRESS}</span>
                </dd>
              </div>
              <div>
                <dt><Users size={15} aria-hidden="true" /> Team eligibility</dt>
                <dd>3–5 student members per team (Leader + 2–4 teammates) · Valid college ID required</dd>
              </div>
              <div>
                <dt><IdCard size={15} aria-hidden="true" /> Fee &amp; slots</dt>
                <dd>
                  {free ? 'Free registration & optional campus lunch' : `₹${teamFee} per team · Optional ₹${lunchFee} lunch`} · {totalSlots} slots across {trackCount} tracks
                </dd>
              </div>
              <div>
                <dt><Clock3 size={15} aria-hidden="true" /> Prize pool</dt>
                <dd>₹{totalPrize.toLocaleString('en-IN')} total cash prizes, trophies &amp; certificates</dd>
              </div>
            </dl>
          )}

          {tab === 'schedule' && (
            <ol id="desk-panel-schedule" role="tabpanel" aria-labelledby="desk-tab-schedule" className="info-desk-timeline">
              {SCHEDULE_ITEMS.map((item) => (
                <li key={item.time}>
                  <span className="info-desk-time">{item.time}</span>
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}

          {tab === 'checklist' && (
            <ul id="desk-panel-checklist" role="tabpanel" aria-labelledby="desk-tab-checklist" className="info-desk-checklist">
              {CHECKLIST_ITEMS.map((item) => (
                <li key={item.title}>
                  <CheckCircle2 size={17} aria-hidden="true" />
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
