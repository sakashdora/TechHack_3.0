import { ArrowRight, CloudRain, Languages, Mic, ScanLine, Search, Users } from 'lucide-react';
import artisan from '../assets/genbridge-artisan.webp';
import konark from '../assets/konark.webp';
import { GENBRIDGE_SLUG, HERITAGEPULSE_SLUG } from '../lib/defaultEvents';
import '../styles/problem-illustration.css';

const genBridge = {
  image: artisan,
  alt: 'An artisan shows a student how to stitch Pipili appliqué while the student records her explanation.',
  problem: 'Local knowledge can disappear when it goes unrecorded.',
  steps: [
    { icon: Mic, title: 'Capture', detail: 'Voice, photos and video' },
    { icon: Languages, title: 'Translate', detail: 'Turn speech into text in two languages' },
    { icon: Search, title: 'Find', detail: 'Search the community archive' },
  ],
};

function HeritageAssessment() {
  return (
    <figure className="heritage-assessment">
      <figcaption>
        <p className="heritage-assessment-label">Illustrative site assessment</p>
        <p className="heritage-assessment-question">Which heritage site needs attention first?</p>
      </figcaption>

      <div className="heritage-assessment-images" role="group" aria-label="Simulated comparison of the same temple over time">
        <div className="heritage-assessment-frame heritage-assessment-frame--archive">
          <img src={konark} alt="" width={470} height={320} loading="lazy" decoding="async" />
          <span>Archive view</span>
        </div>
        <div className="heritage-assessment-frame heritage-assessment-frame--current">
          <img src={konark} alt="" width={470} height={320} loading="lazy" decoding="async" />
          <span>Current view</span>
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
  const visual = genBridge;

  return (
    <figure className="problem-illustration">
      <div className="problem-illustration-art">
        <img src={visual.image} alt={visual.alt} width={720} height={420} loading="lazy" decoding="async" />
        <p>{visual.problem}</p>
      </div>
      <figcaption>
        <p className="problem-illustration-label">What your team will build</p>
        <ol className="problem-illustration-flow">
          {visual.steps.map(({ icon: Icon, title, detail }, index) => (
            <li key={title}>
              <Icon className="problem-illustration-icon" size={21} aria-hidden="true" />
              {index < visual.steps.length - 1 && <ArrowRight className="problem-illustration-arrow" size={15} aria-hidden="true" />}
              <strong>{title}</strong>
              <span>{detail}</span>
            </li>
          ))}
        </ol>
      </figcaption>
    </figure>
  );
}
