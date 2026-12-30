import { CalendarDays, CalendarPlus, FileText } from 'lucide-react';
import type { CSSProperties } from 'react';
import { KEY_DATES } from '../lib/eventInfo';
import { STATEMENT_RELEASE_AT, STATEMENT_RELEASE_LABEL } from '../lib/statementRelease';
import '../styles/sealed.css';

const DAY = 86_400_000;
const releaseDay = STATEMENT_RELEASE_AT.slice(0, 10);

/** Calendar days left in India, whatever the visitor's own time zone. */
function daysToRelease() {
  const today = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
  return Math.round((Date.parse(releaseDay) - Date.parse(today)) / DAY);
}

/** The same facts as a plain card, for the home page. */
export function ReleaseCard() {
  const days = daysToRelease();
  return (
    <div className="release">
      <div className="release-card">
        <p className="release-title"><FileText size={24} aria-hidden="true" /> Full problem statement</p>
        <p>Opens at the pre-event workshop on <time dateTime={releaseDay}>{STATEMENT_RELEASE_LABEL}</time></p>
        <p className="release-count">
          <CalendarDays size={36} strokeWidth={1.75} aria-hidden="true" />
          <span>{days > 0 ? <><b>{days}</b> {days === 1 ? 'day' : 'days'} to go</> : 'Opening soon'}</span>
        </p>
      </div>
      <a className="release-calendar" href="/pre-event-workshop.ics" download>
        <CalendarPlus size={24} aria-hidden="true" /> <span>Add 29 January to your calendar</span>
      </a>
    </div>
  );
}

/** The unreleased statement as a tied palm-leaf manuscript. `steps` lays the dates before release on top as loose leaves. */
export function SealedBrief({ steps = false }: { steps?: boolean }) {
  const days = daysToRelease();
  return (
    <div className="sealed">
      {steps && (
        <ol className="sealed-steps">
          {KEY_DATES.filter(({ iso }) => iso < releaseDay).map(({ iso, label, text }, i) => (
            <li key={iso} className="leaf" style={{ '--i': i } as CSSProperties}>
              <time dateTime={iso}>{label}</time>
              <span>{text}</span>
            </li>
          ))}
        </ol>
      )}
      <div className="sealed-bundle">
        <div className="leaf sealed-cover">
          <p>
            <strong>Full problem statement</strong>
            <span>Opens at the pre-event workshop on <time dateTime={releaseDay}>{STATEMENT_RELEASE_LABEL}</time></span>
          </p>
          <p className="sealed-count">
            {days > 0 ? <><b>{days}</b> {days === 1 ? 'day' : 'days'} to go</> : 'Opening soon'}
          </p>
        </div>
        <i className="leaf" aria-hidden="true" />
        <i className="leaf" aria-hidden="true" />
        <i className="leaf" aria-hidden="true" />
      </div>
      <a className="sealed-calendar" href="/pre-event-workshop.ics" download>
        <CalendarPlus size={18} aria-hidden="true" /> Add 29 January to your calendar
      </a>
    </div>
  );
}
