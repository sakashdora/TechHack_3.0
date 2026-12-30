import { ArrowUpRight, BookOpen, Code2, FileCheck2, Layers3, ScanLine, Users } from 'lucide-react';

const stepIcons = [Layers3, Users, FileCheck2, BookOpen, ScanLine, Code2];

interface Step {
  title: string;
  text: string;
  deadline?: string;
  href?: string;
  action?: string;
  download?: boolean;
}

export function Journey({ steps }: { steps: Step[] }) {
  return (
    <section id="journey" className="landing-journey" aria-labelledby="journey-heading">
      <div className="landing-shell">
        <h2 id="journey-heading" className="display" data-reveal>From registration to the <em>live demo</em></h2>
        <ol data-reveal data-stagger>
          {steps.map(({ title, text, deadline, href, action, download }, index) => {
            const Icon = stepIcons[index] ?? FileCheck2;
            return (
              <li key={title}>
                <div className="landing-step-head">
                  <span className="landing-step"><Icon aria-hidden="true" /></span>
                  <span className="landing-step-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                </div>
                <h3>{title}</h3>
                {deadline && <p className="landing-step-date">{deadline}</p>}
                <p>{text}</p>
                {href && action && (
                  <a className="landing-link" href={href} download={download}>{action}<ArrowUpRight size={14} aria-hidden="true" /></a>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
