import { ArrowRight, ArrowUp, ArrowUpRight, Facebook, Instagram, Linkedin, Youtube } from 'lucide-react';
import { useRef, type MouseEvent } from 'react';
import { ACADEMY_ADDRESS, ACADEMY_MAP_URL, EVENT_BRAND, ORGANIZER_LABEL } from '../lib/academy';
import type { CampusEvent } from '../lib/defaultEvents';
import { useScrollProgress } from '../lib/motion';
import { ODISHA_PHOTOS, commonsPage } from '../lib/odishaPhotos';
import { KonarkWheel } from './home/KonarkWheel';
import { EventBrands, type AppRoute } from './Navbar';
import { Marquee } from './ui/Marquee';
import { RollText } from './ui/RollText';
import '../styles/footer.css';

interface SiteFooterProps {
  events: CampusEvent[];
  isHome: boolean;
  onNavigate: (next: AppRoute) => void;
}

const academySocials = [
  { name: 'Facebook', href: 'https://www.facebook.com/srustiacademyofmanagementandtechnology', icon: Facebook },
  { name: 'Instagram', href: 'https://www.instagram.com/srustiacademy/', icon: Instagram },
  { name: 'YouTube', href: 'https://www.youtube.com/watch?v=PuW-ZpoarRY', icon: Youtube },
  { name: 'LinkedIn', href: 'https://www.linkedin.com/company/srusti-academy-of-management-and-technology/', icon: Linkedin },
];

function shortName(title: string) {
  return title.split(/\s+[—–-]\s+/)[0];
}

export function SiteFooter({ events, isHome, onNavigate }: SiteFooterProps) {
  const ref = useRef<HTMLElement>(null);
  useScrollProgress(ref);

  // Anchor links work in place on the home page; elsewhere we route home first, then scroll.
  const goToSection = (id: string) => (e: MouseEvent) => {
    if (isHome) return;
    e.preventDefault();
    onNavigate({ page: 'home' });
    window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 120);
  };

  return (
    <footer className="footer no-print" ref={ref}>
      <Marquee
        className="footer-marquee"
        variant="solid"
        items={['Code the past', 'Protect the future', 'Virasat Hack', 'Srusti TechHack 3.0']}
      />

      <div className="footer-cta">
        <div>
          <p className="footer-eyebrow">Ready when you are</p>
          <p className="footer-cta-title">Build something that remembers.</p>
        </div>
        <a href="/#tracks" onClick={goToSection('tracks')} className="footer-cta-btn">
          <RollText>Choose your track</RollText> <ArrowRight size={18} aria-hidden="true" />
        </a>
      </div>

      <div className="footer-grid">
        <div className="footer-brand">
          <div className="footer-logos"><EventBrands /></div>
          <p className="footer-tag">Virasat Hack — Code the Past. Protect the Future.</p>
          <p className="footer-muted">{ORGANIZER_LABEL}</p>
          <nav className="footer-socials" aria-label="Follow Srusti Academy">
            <p className="footer-h">Follow us</p>
            <div className="footer-social-links">
              {academySocials.map(({ name, href, icon: Icon }) => (
                <a key={name} href={href} target="_blank" rel="noopener noreferrer" aria-label={name}>
                  <Icon size={22} aria-hidden="true" />
                </a>
              ))}
            </div>
          </nav>
        </div>
        <nav className="footer-col" aria-label="Footer — event">
          <p className="footer-h">Event</p>
          {[
            ['story', 'Story'],
            ['tracks', 'Problem statements'],
            ['journey', 'How it works'],
            ['prizes', 'Prizes & judging'],
            ['faq', 'FAQ'],
          ].map(([id, label]) => (
            <a key={id} href={`/#${id}`} onClick={goToSection(id)}><RollText>{label}</RollText></a>
          ))}
        </nav>
        <nav className="footer-col" aria-label="Footer — participants">
          <p className="footer-h">Participants</p>
          {events.map((e) => (
            <button key={e.id} type="button" onClick={() => onNavigate({ page: 'event', slug: e.slug })}>
              <RollText>{shortName(e.title)}</RollText>
            </button>
          ))}
          <button type="button" onClick={() => onNavigate({ page: 'track' })}><RollText>Track status</RollText></button>
          <button type="button" onClick={() => onNavigate({ page: 'volunteer' })}><RollText>Volunteer check-in</RollText></button>
          <button type="button" onClick={() => onNavigate({ page: 'admin' })}><RollText>Admin desk</RollText></button>
        </nav>
        <div className="footer-col">
          <p className="footer-h">Venue</p>
          <p>{ACADEMY_ADDRESS}</p>
          <a href={ACADEMY_MAP_URL} target="_blank" rel="noopener noreferrer">
            <RollText>Open in Google Maps</RollText> <ArrowUpRight size={13} aria-hidden="true" />
          </a>
        </div>
      </div>

      <div className="footer-giant" data-scroll="through" aria-hidden="true">
        <KonarkWheel className="footer-giant-wheel" />
        <span className="footer-giant-text">TechHack 3.0</span>
      </div>

      <details className="footer-credits">
        <summary>Photo credits — Wikimedia Commons</summary>
        <ul>
          {ODISHA_PHOTOS.map((p) => (
            <li key={p.file}>
              <a href={commonsPage(p)} target="_blank" rel="noopener noreferrer">{p.alt}</a> · {p.author} · {p.license}
            </li>
          ))}
        </ul>
        <p>Illustrations: Srusti TechHack 3.0 artwork. Photos are shown unmodified except for cropping and effects applied on screen.</p>
      </details>

      <div className="footer-base">
        <p>© {new Date().getFullYear()} {EVENT_BRAND} · Srusti Academy of Management and Technology (Autonomous), Bhubaneswar.</p>
        <button type="button" className="footer-top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          Back to top <ArrowUp size={15} aria-hidden="true" />
        </button>
      </div>
    </footer>
  );
}
