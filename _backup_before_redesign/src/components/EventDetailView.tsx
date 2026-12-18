import { ArrowLeft, ArrowRight, CheckCircle2, Trophy } from 'lucide-react';
import type { CampusEvent } from '../lib/defaultEvents';
import type { AppRoute } from './Navbar';

interface EventDetailViewProps {
  event: CampusEvent;
  allEvents: CampusEvent[];
  onNavigate: (next: AppRoute) => void;
}

export function EventDetailView({ event, allEvents, onNavigate }: EventDetailViewProps) {
  const { rulesJson } = event;

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <button
          type="button"
          onClick={() => onNavigate({ page: 'home' })}
          className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Tracks
        </button>

        <div className="flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-white p-1">
          {allEvents.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate({ page: 'event', slug: item.slug })}
              className={`min-h-9 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                item.slug === event.slug ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.trackTitle}
            </button>
          ))}
        </div>
      </div>

      {/* Overview & Summary Card */}
      <section className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-8">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{event.trackTitle}</p>
          <h1 className="event-page-heading mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">{event.title}</h1>
          <p className="mt-2 text-sm font-medium text-slate-700">{event.subtitle}</p>

          <div className="mt-5 space-y-4 border-t border-slate-100 pt-5 text-sm text-slate-700">
            <div>
              <h2 className="text-xs font-semibold text-slate-500 uppercase">Problem Background</h2>
              <p className="mt-1 leading-relaxed">{rulesJson.problemBackground}</p>
            </div>
            <div>
              <h2 className="text-xs font-semibold text-slate-500 uppercase">Hackathon Challenge</h2>
              <p className="mt-1 leading-relaxed">{rulesJson.challengeSummary}</p>
            </div>
            <div>
              <h2 className="text-xs font-semibold text-slate-500 uppercase">Success Vision</h2>
              <p className="mt-1 leading-relaxed">{rulesJson.successVision}</p>
            </div>
          </div>
        </div>

        <aside className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4">
          <div className="space-y-3 text-sm">
            <div className="border-b border-slate-100 pb-3">
              <div className="text-xs text-slate-500">Prize Pool</div>
              <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                ₹{event.prizePoolTotal.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-slate-500">Team Size</span>
              <span className="text-right font-medium text-slate-900">2–5 Members</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-slate-500">Capacity</span>
              <span className="font-mono font-medium text-slate-900">{event.maxTeams} teams</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-slate-500">Base Fee</span>
              <span className="font-mono font-medium text-slate-900">₹{event.baseFee} / team</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-slate-500">Optional Lunch</span>
              <span className="font-mono font-medium text-slate-900">+₹{event.lunchFee} / team</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-slate-500">Schedule</span>
              <span className="text-right text-slate-800">{event.eventDateLabel}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-slate-500">Venue</span>
              <span className="text-right text-slate-800">{event.venueLabel}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={!event.isOpen || event.registrationFull}
            onClick={() => onNavigate({ page: 'register', slug: event.slug })}
            className="mt-6 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {event.registrationFull
              ? 'All Slots Full'
              : event.isOpen
                ? 'Register Team Now'
                : 'Registrations Closed'}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </aside>
      </section>

      {/* Functional Requirements & Deliverables */}
      <section className="mt-8 grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <h2 className="text-lg font-bold text-slate-900">Functional Requirements</h2>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
            {rulesJson.functionalRequirements.map((req) => (
              <li key={req} className="flex items-start gap-2.5 rounded-lg border border-slate-100 bg-slate-50 p-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>{req}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-bold text-slate-900">Expected Deliverables</h2>
            <ol className="mt-4 space-y-3 text-sm">
              {rulesJson.deliverables.map((item, idx) => (
                <li key={item.title} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                  <div className="font-semibold text-slate-900">
                    {idx + 1}. {item.title}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-600">{item.detail}</div>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-bold text-slate-900">Prize Distribution</h2>
            <div className="mt-3 divide-y divide-slate-100">
              {event.prizeBreakdown.map((tier) => (
                <div key={tier.position} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <div>
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                      <Trophy className="h-4 w-4 text-slate-500" aria-hidden="true" />
                      {tier.position}
                    </div>
                    <div className="text-xs text-slate-500">{tier.award}</div>
                  </div>
                  <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    ₹{tier.cashPrize.toLocaleString('en-IN')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Stages, Guidelines & Data Consent */}
      <section className="mt-8 grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold text-slate-900">Hackathon Flow</h2>
          <div className="mt-4 space-y-3">
            {rulesJson.stages.map((stage) => (
              <div key={stage.stageNumber} className="rounded-lg border border-slate-100 bg-slate-50 p-3.5 text-sm">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold text-slate-900">
                    {stage.stageNumber}. {stage.name}
                  </span>
                  <span className="text-xs text-slate-500">{stage.formatAndTeams}</span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{stage.advancement}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold text-slate-900">Guidelines &amp; Data Consent</h2>
          <ul className="mt-4 space-y-2 text-sm text-slate-700">
            {rulesJson.specialRules.map((rule) => (
              <li key={rule} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs leading-relaxed">
                {rule}
              </li>
            ))}
          </ul>
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <strong>Data &amp; Consent Note:</strong> {rulesJson.dataConsentNote}
          </div>
        </div>
      </section>
    </main>
  );
}
