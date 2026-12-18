import { ArrowLeft, ArrowRight, CheckCircle2, ShieldCheck, Trophy } from 'lucide-react';
import { GENBRIDGE_SLUG, type CampusEvent } from '../lib/defaultEvents';
import type { AppRoute } from './Navbar';
import team from '../assets/team.webp';
import konark from '../assets/konark.webp';
import '../styles/detail.css';

interface EventDetailViewProps {
  event: CampusEvent;
  allEvents: CampusEvent[];
  onNavigate: (next: AppRoute) => void;
}

function splitTitle(title: string): [string, string] {
  const [name, ...rest] = title.split(/\s+[—–-]\s+/);
  return [name, rest.join(' — ')];
}

export function EventDetailView({ event, allEvents, onNavigate }: EventDetailViewProps) {
  const { rulesJson } = event;
  const [name, tagline] = splitTitle(event.title);
  const art = event.slug === GENBRIDGE_SLUG ? team : konark;
  const canRegister = event.isOpen && !event.registrationFull;
  const registerText = event.registrationFull ? 'All slots full' : event.isOpen ? 'Register your team' : 'Registrations closed';

  return (
    <main className="detail">
      <section className="detail-hero" aria-labelledby="detail-heading">
        <img className="detail-hero-art" src={art} alt="" aria-hidden="true" />
        <div className="detail-hero-inner">
          <div className="detail-toolbar">
            <button type="button" onClick={() => onNavigate({ page: 'home' })} className="detail-back">
              <ArrowLeft size={16} aria-hidden="true" /> All tracks
            </button>
            {allEvents.length > 1 && (
              <div className="detail-switch" role="group" aria-label="Switch problem statement">
                {allEvents.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={item.slug === event.slug}
                    onClick={() => onNavigate({ page: 'event', slug: item.slug })}
                  >
                    {item.trackTitle}
                  </button>
                ))}
              </div>
            )}
          </div>

          <p className="detail-kicker">{event.trackTitle}</p>
          <h1 id="detail-heading" className="event-page-heading detail-title">{name}</h1>
          {tagline && <p className="detail-tagline">{tagline}</p>}
          <p className="detail-sub">{event.subtitle}</p>
        </div>
      </section>

      <div className="detail-body">
        <section className="detail-grid">
          <article className="detail-card detail-card--story">
            <div>
              <h2>Problem background</h2>
              <p>{rulesJson.problemBackground}</p>
            </div>
            <div>
              <h2>The challenge</h2>
              <p className="detail-lead">{rulesJson.challengeSummary}</p>
            </div>
            <div>
              <h2>Success looks like</h2>
              <p>{rulesJson.successVision}</p>
            </div>
          </article>

          <aside className="detail-card detail-card--facts" aria-label="Track facts">
            <p className="detail-facts-label">Prize pool</p>
            <p className="detail-prize">₹{event.prizePoolTotal.toLocaleString('en-IN')}</p>
            <dl>
              <div><dt>Team size</dt><dd>2–5 members</dd></div>
              <div><dt>Capacity</dt><dd>{event.maxTeams} teams</dd></div>
              <div><dt>Base fee</dt><dd>₹{event.baseFee} / team</dd></div>
              <div><dt>Optional lunch</dt><dd>+₹{event.lunchFee} / team</dd></div>
              <div><dt>Schedule</dt><dd>{event.eventDateLabel}</dd></div>
              <div><dt>Venue</dt><dd>{event.venueLabel}</dd></div>
            </dl>
            <button
              type="button"
              disabled={!canRegister}
              onClick={() => onNavigate({ page: 'register', slug: event.slug })}
              className="detail-cta"
            >
              {registerText} <ArrowRight size={17} aria-hidden="true" />
            </button>
          </aside>
        </section>

        <section className="detail-grid detail-grid--even">
          <article className="detail-card">
            <h2 className="detail-h">Functional requirements</h2>
            <ul className="detail-reqs">
              {rulesJson.functionalRequirements.map((req) => {
                const [head, ...rest] = req.split(':');
                return (
                  <li key={req}>
                    <CheckCircle2 size={18} aria-hidden="true" />
                    <span>{rest.length ? (<><strong>{head}:</strong>{rest.join(':')}</>) : req}</span>
                  </li>
                );
              })}
            </ul>
          </article>

          <div className="detail-stack">
            <article className="detail-card">
              <h2 className="detail-h">Expected deliverables</h2>
              <ol className="detail-deliverables">
                {rulesJson.deliverables.map((item, idx) => (
                  <li key={item.title}>
                    <span aria-hidden="true">{String(idx + 1).padStart(2, '0')}</span>
                    <div><strong>{item.title}</strong><p>{item.detail}</p></div>
                  </li>
                ))}
              </ol>
            </article>

            <article className="detail-card">
              <h2 className="detail-h">Prize distribution</h2>
              <ul className="detail-prizes">
                {event.prizeBreakdown.map((tier) => (
                  <li key={tier.position}>
                    <Trophy size={18} aria-hidden="true" />
                    <div><strong>{tier.position}</strong><span>{tier.award}</span></div>
                    <b>₹{tier.cashPrize.toLocaleString('en-IN')}</b>
                  </li>
                ))}
              </ul>
            </article>
          </div>
        </section>

        <section className="detail-grid detail-grid--even">
          <article className="detail-card">
            <h2 className="detail-h">Hackathon flow</h2>
            <ol className="detail-stages">
              {rulesJson.stages.map((stage) => (
                <li key={stage.stageNumber}>
                  <span className="detail-stage-n">{stage.stageNumber}</span>
                  <div>
                    <strong>{stage.name}</strong>
                    <small>{stage.formatAndTeams}</small>
                    <p>{stage.advancement}</p>
                  </div>
                </li>
              ))}
            </ol>
          </article>

          <article className="detail-card">
            <h2 className="detail-h">Guidelines &amp; data consent</h2>
            <ul className="detail-rules">
              {rulesJson.specialRules.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
            <p className="detail-consent">
              <ShieldCheck size={18} aria-hidden="true" />
              <span><strong>Data &amp; consent:</strong> {rulesJson.dataConsentNote}</span>
            </p>
            {rulesJson.evaluationCriteria.length > 0 && (
              <>
                <h2 className="detail-h detail-h--spaced">Evaluation criteria</h2>
                <ol className="detail-criteria">
                  {rulesJson.evaluationCriteria.map((c) => <li key={c}>{c}</li>)}
                </ol>
              </>
            )}
          </article>
        </section>

        <section className="detail-final">
          <p>Ready to build {name}?</p>
          <button type="button" disabled={!canRegister} onClick={() => onNavigate({ page: 'register', slug: event.slug })} className="detail-cta">
            {registerText} <ArrowRight size={17} aria-hidden="true" />
          </button>
        </section>
      </div>
    </main>
  );
}
