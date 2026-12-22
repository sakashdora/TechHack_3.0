import '../../src/index.css';
import { createRoot } from 'react-dom/client';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import essplBrand from '../../src/assets/esspl-brand.png';
import srustiShield from '../../src/assets/srusti-shield.png';
import { ACADEMY_ADDRESS, ACADEMY_MAP_URL, DEVELOPERS, EVENT_BRAND, ORGANIZER_LABEL } from '../../src/lib/academy';
import type { CampusEvent } from '../../src/lib/defaultEvents';
import { FacebookIcon, InstagramIcon, LinkedInIcon, YouTubeIcon } from '../../src/components/footer/BrandIcons';
import { KumbhaEdge } from '../../src/components/footer/KumbhaEdge';
import { mountRiver } from './river-next';
import type { AppRoute } from '../../src/components/Navbar';
import '../../src/styles/footer.css';

interface SiteFooterProps {
  events: CampusEvent[];
  isHome: boolean;
  onNavigate: (next: AppRoute) => void;
}

const academySocials = [
  { name: 'Facebook', href: 'https://www.facebook.com/srustiacademyofmanagementandtechnology', icon: FacebookIcon },
  { name: 'Instagram', href: 'https://www.instagram.com/srustiacademy/', icon: InstagramIcon },
  { name: 'YouTube', href: 'https://www.youtube.com/watch?v=PuW-ZpoarRY', icon: YouTubeIcon },
  { name: 'LinkedIn', href: 'https://www.linkedin.com/company/srusti-academy-of-management-and-technology/', icon: LinkedInIcon },
];

const sections = [
  ['story', 'Story'],
  ['tracks', 'Problem statements'],
  ['journey', 'How it works'],
  ['prizes', 'Prizes and judging'],
  ['faq', 'FAQ'],
];

function shortName(title: string) {
  return title.split(/\s+[—–-]\s+/)[0];
}

function River({ paused }: { paused: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const still = useRef(paused);
  still.current = paused;
  useEffect(() => mountRiver(canvas.current!, () => still.current), []);
  return <canvas ref={canvas} className="footer-river" role="img" aria-label="Boita Bandana: sailing boats and floating lamps under a full moon" />;
}

export function SiteFooter({ events, isHome, onNavigate }: SiteFooterProps) {
  const [paused, setPaused] = useState(false);

  // Anchor links work in place on the home page; elsewhere we route home first, then scroll.
  const goToSection = (id: string) => (e: MouseEvent) => {
    if (isHome) return;
    e.preventDefault();
    onNavigate({ page: 'home' });
    window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 120);
  };

  return (
    <footer className="footer no-print">
      <style>{'.footer-head{justify-content:center;text-align:center;padding-block:2.5rem 2rem}'}</style>
      <div className="footer-top-edge"><KumbhaEdge /></div>

      <div className="footer-wrap footer-head">
        <p className="footer-farewell" lang="or">ପୁଣି ଦେଖାହେବ</p>
      </div>

      <div className="footer-wrap footer-cols">
        <div>
          <h3>Find us</h3>
          <address>{ACADEMY_ADDRESS}</address>
          <a className="footer-link" href={ACADEMY_MAP_URL} target="_blank" rel="noopener noreferrer">
            Open in Google Maps<span className="sr-only"> (opens in a new tab)</span>
          </a>
          <h3 style={{ marginTop: '1.75rem' }}>Contact the organisers</h3>
          <p>Email address to be added<br />Phone number to be added</p>
        </div>
        <nav aria-label="Footer">
          <h3>Explore</h3>
          <ul className="footer-links">
            {sections.filter(([id]) => id !== 'story').map(([id, label]) => (
              <li key={id}><a href={`/#${id}`} onClick={goToSection(id)}>{label}</a></li>
            ))}
            <li><button type="button" onClick={() => onNavigate({ page: 'track' })}>Track your status</button></li>
          </ul>
        </nav>
        <div>
          <h3>Follow Srusti</h3>
          <ul className="footer-socials">
            {academySocials.map(({ name, href, icon: Icon }) => (
              <li key={name}>
                <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`${name} (opens in a new tab)`}><Icon /></a>
              </li>
            ))}
          </ul>
          <div className="footer-logos">
            <img src={srustiShield} width={281} height={294} alt="Srusti Academy of Management and Technology (Autonomous)" />
            <span aria-hidden="true">×</span>
            <img src={essplBrand} width={185} height={49} alt="ESSPL" />
          </div>
        </div>
      </div>

      <River paused={paused} />

      <div className="footer-base">
        <div className="footer-wrap">
          <section className="footer-team" aria-labelledby="footer-team">
            <h3 id="footer-team">Developer team</h3>
            <ul>
              {DEVELOPERS.map((d) => (
                <li key={d.name}><b>{d.name}</b></li>
              ))}
            </ul>
          </section>
          <div className="footer-util">
            <p>© {new Date().getFullYear()} {EVENT_BRAND}. {ORGANIZER_LABEL}.</p>
            <nav aria-label="Footer, staff">
              <button type="button" className="footer-link" onClick={() => onNavigate({ page: 'volunteer' })}>Volunteer check-in</button>
              <button type="button" className="footer-link" onClick={() => onNavigate({ page: 'admin' })}>Admin desk</button>
              <a className="footer-link">Photo credits</a>
              <button type="button" className="footer-link footer-pause" onClick={() => setPaused((p) => !p)}>
                {paused ? 'Play animation' : 'Pause animation'}
              </button>
              <button type="button" className="footer-link" onClick={() =>
                  window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
                }>
                Back to top
              </button>
            </nav>
          </div>
        </div>
      </div>
    </footer>
  );
}

createRoot(document.getElementById('root')!).render(<SiteFooter events={[]} isHome onNavigate={() => {}} />);
