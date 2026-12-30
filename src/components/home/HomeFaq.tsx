import { ArrowRight, IdCard } from 'lucide-react';
import wheelMark from '../../assets/journey/wheel-ink.svg';
import { spaLinkProps, type AppRoute } from '../Navbar';

interface HomeFaqProps {
  items: readonly { q: string; a: string }[];
  free: boolean;
  onNavigate: (next: AppRoute) => void;
}

export function HomeFaq({ items, free, onNavigate }: HomeFaqProps) {
  return (
    <section id="faq" className="faq" aria-labelledby="faq-heading">
      <div className="faq-grid">
        <header className="faq-head" data-reveal>
          <h2 id="faq-heading" className="display">Questions, answered.</h2>
          <section id="guidelines" className="landing-guidelines" aria-labelledby="guidelines-heading">
            <h3 id="guidelines-heading">Participation guidelines</h3>
            <div className="landing-guidelines-links">
              <a href="#tracks" className="landing-link">Challenge rules <ArrowRight size={15} aria-hidden="true" /></a>
              <a href="#journey" className="landing-link">Registration and check-in <ArrowRight size={15} aria-hidden="true" /></a>
            </div>
          </section>
          <div className="status-card">
            <IdCard aria-hidden="true" />
            <h3>Already registered?</h3>
            <p>{free ? 'Check your verification status or download your team’s check-in QR pass.' : 'Check verification, re-upload payment proof, or download your team’s check-in QR pass.'}</p>
            <div className="status-actions">
              <a {...spaLinkProps({ page: 'track' }, onNavigate)} className="landing-button landing-button--light">
                Track status <ArrowRight size={16} aria-hidden="true" />
              </a>
            </div>
          </div>
          <img className="landing-faq-art" src={wheelMark} width={112} height={112} alt="" loading="lazy" />
        </header>
        <div className="faq-list">
          {items.map((item) => (
            <details key={item.q} name="faq">
              <summary>
                <span>{item.q}</span>
                <span className="faq-icon" aria-hidden="true" />
              </summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
