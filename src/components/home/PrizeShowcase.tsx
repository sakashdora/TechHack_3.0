import { useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { splitWeight, type CampusEvent } from '../../lib/defaultEvents';
import { STATEMENT_RELEASE_LABEL } from '../../lib/statementRelease';
import { PrizeCircuit } from './PrizeCircuit';
import { SplitText } from '../ui/SplitText';
import '../../styles/prizes.css';

const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];

/** The prize pool as a live circuit, standing on the panel that holds the scoring and the hand-in list. */
export function PrizeShowcase({ events }: { events: CampusEvent[] }) {
  const [chosen, setChosen] = useState('');
  const tabs = useRef<HTMLDivElement>(null);
  const id = useId();
  const event = events.find((e) => e.slug === chosen) || events[0];
  if (!event) return <section id="prizes" className="prizes" aria-label="Prizes and judging" />;

  const tiers = event.prizeBreakdown.filter((tier) => tier.cashPrize > 0);
  const total = tiers.reduce((sum, tier) => sum + tier.cashPrize, 0);
  const criteria = event.rulesJson.evaluationCriteria.map(splitWeight);
  const locked = Boolean(event.statementLocked);
  const tabbed = events.length > 1 && !locked;
  const weighted = criteria.every(([, weight]) => weight);

  const onKeyDown = (e: KeyboardEvent, index: number) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (index + step + events.length) % events.length;
    setChosen(events[next].slug);
    tabs.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };

  return (
    <section id="prizes" className="prizes" aria-labelledby="prizes-heading">
      <div className="prizes-wrap">
        <div className="prizes-top" data-reveal>
          <div className="prizes-copy">
            <h2 id="prizes-heading" className="display">
              <SplitText text={`${COUNT[tiers.length] ?? tiers.length} ${tiers.length === 1 ? 'prize' : 'prizes'}.\n${rupees(total)} in all.`} accent={[rupees(total)]} />
            </h2>
            <p>One pool for the whole event. Every team competes for the same prizes, whichever problem statement it picks.</p>
          </div>
          <PrizeCircuit tiers={tiers} />
        </div>

        <div className="cloth">
          <div className="cloth-body">
            <div className="scoring" data-reveal>
              <h3>How you are scored</h3>
              {weighted && <p>Each block is 1% of your score.</p>}
              <ul>
                {criteria.map(([name, weight], i) => (
                  <li key={name} style={{ '--w': weight ?? 0, '--i': i } as CSSProperties}>
                    <span>{name}</span>
                    {weight && <b>{weight}%</b>}
                    {weight && <i className="blocks" aria-hidden="true" />}
                  </li>
                ))}
              </ul>
            </div>

            <div className="handin" data-reveal>
              <div className="handin-head">
                <h3>{locked ? 'What to prepare' : 'What you hand in'}</h3>
                {tabbed && (
                  <div className="handin-tabs" role="tablist" aria-label="Problem statement" ref={tabs}>
                    {events.map((e, index) => (
                      <button
                        key={e.id}
                        type="button"
                        role="tab"
                        id={`${id}-${e.slug}`}
                        aria-selected={e.slug === event.slug}
                        aria-controls={`${id}-panel`}
                        tabIndex={e.slug === event.slug ? 0 : -1}
                        onClick={() => setChosen(e.slug)}
                        onKeyDown={(ev) => onKeyDown(ev, index)}
                      >
                        {e.title.split(/\s+[—–-]\s+/)[0]}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div
                id={`${id}-panel`}
                key={event.slug}
                className="handin-list"
                {...(tabbed && { role: 'tabpanel', 'aria-labelledby': `${id}-${event.slug}` })}
              >
                <ul>
                  {event.rulesJson.deliverables.map((d) => (
                    <li key={d.title}><strong>{d.title}</strong><span>{d.detail}</span></li>
                  ))}
                  {locked && <li><strong>The full list</strong><span>Released with the problem statements on {STATEMENT_RELEASE_LABEL}.</span></li>}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
