import { ArrowRight, ArrowUpRight, Plus } from 'lucide-react';
import archiveLogo from '../../assets/techhack-2-original.png';
import { spaLinkProps, type AppRoute } from '../Navbar';
import '../../styles/participant-guide.css';

interface HomeFaqProps {
  items: readonly { q: string; a: string }[];
  free: boolean;
  onNavigate: (next: AppRoute) => void;
}

export function HomeFaq({ items, free, onNavigate }: HomeFaqProps) {
  return (
    <section id="faq" className="participant-guide" aria-labelledby="faq-heading">
      <div className="guide-layout">
        <header className="guide-heading">
          <p>Participant guide</p>
          <h2 id="faq-heading">Questions,<br />answered<span>.</span></h2>
        </header>
        <div className="guide-links">
          <section id="guidelines" aria-labelledby="guidelines-heading">
            <h3 id="guidelines-heading">Participation guidelines</h3>
            <a href="#tracks">Challenge rules <ArrowUpRight /></a>
            <a href="#journey">Registration and check-in <ArrowUpRight /></a>
          </section>
          <section className="guide-status">
            <h3>Already registered?</h3>
            <p>{free ? 'Check your verification status or download your team’s check-in QR pass.' : 'Check verification, re-upload payment proof, or download your team’s check-in QR pass.'}</p>
            <a {...spaLinkProps({ page: 'track' }, onNavigate)}>Track status <ArrowRight /></a>
          </section>
        </div>
        <div className="guide-questions">
          {items.map(({ q, a }, index) => (
            <details key={q} name="participant-faq" open={index === 0}>
              <summary>{q}<Plus className="guide-toggle" aria-hidden="true" /></summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
        <a className="guide-archive" {...spaLinkProps({ page: 'legacy' }, onNavigate)}>
          <img src={archiveLogo} alt="Srusti TechHack 2.0" width="1080" height="600" loading="lazy" />
          <span className="guide-archive-caption"><small>Previous edition</small><strong>Explore the archive <ArrowUpRight /></strong></span>
        </a>
      </div>
    </section>
  );
}
