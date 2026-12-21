import { ArrowRight, CloudRain, Languages, Mic, ScanLine, Search, Users } from 'lucide-react';
import konark from '../assets/finale-wheel-real.jpg';
import { GENBRIDGE_SLUG, HERITAGEPULSE_SLUG } from '../lib/defaultEvents';
import '../styles/problem-illustration.css';

const genBridgeSteps = [
  { icon: Mic, title: 'Capture', detail: 'Voice, photos and video' },
  { icon: Languages, title: 'Translate', detail: 'Turn speech into text in two languages' },
  { icon: Search, title: 'Find', detail: 'Search the community archive' },
];

function HeritageAssessment() {
  return (
    <figure className="heritage-assessment">
      <figcaption>
        <p className="heritage-assessment-label">Illustrative site assessment</p>
        <p className="heritage-assessment-question">Which heritage site needs attention first?</p>
      </figcaption>

      <div className="heritage-assessment-images" role="group" aria-label="Simulated comparison of the same temple over time">
        <div className="heritage-assessment-frame heritage-assessment-frame--archive">
          <img src={konark} alt="" width={1280} height={934} loading="lazy" decoding="async" />
          <span>Reference photo</span>
        </div>
        <div className="heritage-assessment-frame heritage-assessment-frame--current">
          <img src={konark} alt="" width={1280} height={934} loading="lazy" decoding="async" />
          <span>Simulated inspection</span>
          <div className="heritage-assessment-marker" aria-hidden="true" />
        </div>
      </div>

      <ul className="heritage-assessment-evidence" aria-label="Sample evidence">
        <li><ScanLine size={17} aria-hidden="true" /> New crack</li>
        <li><CloudRain size={17} aria-hidden="true" /> Monsoon exposure</li>
        <li><Users size={17} aria-hidden="true" /> Heavy footfall</li>
      </ul>

      <div className="heritage-assessment-result">
        <strong>High preservation priority</strong>
        <p>Inspect the crack and review visitor limits.</p>
      </div>
      <p className="heritage-assessment-task">Build an AI tool that compares site photos, explains each risk score and ranks sites by urgency.</p>
    </figure>
  );
}

export function ProblemIllustration({ slug }: { slug: string }) {
  if (slug === HERITAGEPULSE_SLUG) return <HeritageAssessment />;
  if (slug !== GENBRIDGE_SLUG) return null;
  return (
    <figure className="problem-illustration">
      <figcaption className="problem-illustration-label">What your team will build</figcaption>
      <ol className="problem-illustration-flow">
        {genBridgeSteps.map(({ icon: Icon, title, detail }, index) => (
          <li key={title}>
            <Icon className="problem-illustration-icon" size={21} aria-hidden="true" />
            {index < genBridgeSteps.length - 1 && <ArrowRight className="problem-illustration-arrow" size={15} aria-hidden="true" />}
            <strong>{title}</strong>
            <span>{detail}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}
