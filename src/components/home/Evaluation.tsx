import { ArrowRight, FileText, Layers3, MonitorPlay } from 'lucide-react';
import templeSketch from '../../assets/temple-sketch.webp';
import { splitWeight, type CampusEvent } from '../../lib/defaultEvents';
import { spaLinkProps, type AppRoute } from '../Navbar';
import { PanelWave } from './PanelWave';

const PREPARE_ICONS = [Layers3, MonitorPlay];

export function Evaluation({ events, onNavigate }: { events: CampusEvent[]; onNavigate: (next: AppRoute) => void }) {
  const event = events[0];
  if (!event) return null;

  const signature = ({ rulesJson }: CampusEvent) => JSON.stringify([rulesJson.evaluationCriteria, rulesJson.deliverables]);
  const shared = events.every((track) => signature(track) === signature(event));

  return (
    <section className="landing-evaluation" aria-labelledby="evaluation-heading">
      <h3 id="evaluation-heading" className="landing-evaluation-label">Judging and preparation</h3>
      {(shared ? [event] : events).map((track) => (
        <div className="landing-evaluation-track" key={track.slug}>
          {!shared && <p className="landing-evaluation-name">{track.title}</p>}
          <div className="landing-evaluation-grid">
            <div>
              <h4>Evaluation <em>criteria</em></h4>
              <ul>
                {track.rulesJson.evaluationCriteria.map((criterion) => {
                  const [label, weight] = splitWeight(criterion);
                  return (
                    <li key={criterion}>
                      <span>{label}</span>
                      {weight !== null && <><i className="landing-bar" aria-hidden="true"><b style={{ width: `${Math.min(100, weight * 3)}%` }} /></i><strong>{weight}%</strong></>}
                    </li>
                  );
                })}
              </ul>
            </div>
            <div>
              <h4 className="is-mint">What to <em>prepare</em></h4>
              <dl>
                {track.rulesJson.deliverables.map(({ title, detail }, index) => {
                  const Icon = PREPARE_ICONS[index] ?? FileText;
                  return <div key={title}><Icon size={30} strokeWidth={1.75} aria-hidden="true" /><dt>{title}</dt><dd>{detail}</dd></div>;
                })}
              </dl>
              <a {...spaLinkProps({ page: 'event', slug: track.slug }, onNavigate)} className="landing-link">
                View challenge details <ArrowRight size={18} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      ))}
      <img className="landing-evaluation-temple" src={templeSketch} alt="" width={560} height={509} loading="lazy" decoding="async" />
      <PanelWave />
    </section>
  );
}
