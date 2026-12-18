import { useId, useState } from 'react';
import { useInView } from '../../lib/motion';
import konark from '../../assets/konark.webp';

const SITES = [
  { name: 'Sandstone temple', score: 78, level: 'High', evidence: 'Crack growth · monsoon exposure · 1.8× safe visitors' },
  { name: 'Laterite shrine', score: 54, level: 'Medium', evidence: 'Vegetation growth · damp walls' },
  { name: 'Riverside ghat', score: 31, level: 'Low', evidence: 'Minor discolouration · steady footfall' },
];

/**
 * Concept preview of HeritagePulse: drag to compare an "archive" and a "current" view with
 * simulated detections, plus an explainable priority ranking. Sample data only, labelled as such.
 */
export function HeritagePulseDemo() {
  const [split, setSplit] = useState(52);
  const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.35 });
  const id = useId();

  return (
    <div className="demo demo--pulse" ref={ref} data-live={inView}>
      <div className="demo-head">
        <span className="demo-badge">Concept preview · sample data</span>
        <span className="demo-title">Compare, detect, prioritise</span>
      </div>

      <div className="hp-compare" style={{ ['--split' as string]: `${split}%` }}>
        <img src={konark} alt="Painted illustration of the Konark Sun Temple, used as a sample site" width={470} height={320} loading="lazy" />
        <div className="hp-current" aria-hidden="true">
          <img src={konark} alt="" width={470} height={320} loading="lazy" />
          <svg viewBox="0 0 470 320" preserveAspectRatio="none" className="hp-marks">
            <path d="M232 92 l6 14 -5 9 8 15 -4 11" />
            <path d="M298 138 l-7 12 4 10 -6 13" />
            <path d="M160 210 l9 6 4 12 10 4" />
            <rect x="214" y="80" width="44" height="64" rx="4" className="hp-box" />
            <rect x="140" y="196" width="58" height="44" rx="4" className="hp-box hp-box--veg" />
            <rect x="280" y="128" width="38" height="52" rx="4" className="hp-box" />
          </svg>
          <span className="hp-chip" style={{ left: '46%', top: '20%' }}>Crack · 0.82</span>
          <span className="hp-chip hp-chip--veg" style={{ left: '27%', top: '57%' }}>Vegetation · 0.74</span>
        </div>
        <span className="hp-label hp-label--left">Archive photo</span>
        <span className="hp-label hp-label--right">Current photo</span>
        <span className="hp-handle" aria-hidden="true" />
        <label htmlFor={`${id}-split`} className="sr-only">Compare archive and current photo</label>
        <input
          id={`${id}-split`}
          type="range"
          min={0}
          max={100}
          value={split}
          onChange={(e) => setSplit(Number(e.target.value))}
          className="hp-range"
        />
      </div>

      <ol className="hp-rank" aria-label="Sample preservation priority ranking">
        {SITES.map((site, i) => (
          <li key={site.name} data-level={site.level.toLowerCase()} style={{ ['--i' as string]: i, ['--s' as string]: site.score / 100 }}>
            <div className="hp-rank-row">
              <span className="hp-rank-n">{i + 1}</span>
              <span className="hp-rank-name">{site.name}</span>
              <span className="hp-rank-score">{site.score}<small>/100 · {site.level}</small></span>
            </div>
            <div className="hp-bar" aria-hidden="true"><span /></div>
            <p className="hp-why">Why: {site.evidence}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
