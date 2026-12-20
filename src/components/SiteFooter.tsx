import { ArrowRight, ArrowUp, ArrowUpRight } from 'lucide-react';
import { useRef, type MouseEvent } from 'react';
import { ACADEMY_ADDRESS, ACADEMY_MAP_URL, EVENT_BRAND, EVENT_THEME, ORGANIZER_LABEL } from '../lib/academy';
import type { CampusEvent } from '../lib/defaultEvents';
import { useScrollProgress } from '../lib/motion';
import { ODISHA_PHOTOS, commonsPage } from '../lib/odishaPhotos';
import { FacebookIcon, InstagramIcon, LinkedInIcon, YouTubeIcon } from './footer/BrandIcons';
import { KonarkWheel } from './home/KonarkWheel';
import { EventBrands, type AppRoute } from './Navbar';
import '../styles/footer.css';

interface SiteFooterProps {
  events: CampusEvent[];
  isHome: boolean;
  onNavigate: (next: AppRoute) => void;
}

const academySocials = [
  { name: 'Facebook', key: 'fb', href: 'https://www.facebook.com/srustiacademyofmanagementandtechnology', icon: FacebookIcon },
  { name: 'Instagram', key: 'ig', href: 'https://www.instagram.com/srustiacademy/', icon: InstagramIcon },
  { name: 'YouTube', key: 'yt', href: 'https://www.youtube.com/watch?v=PuW-ZpoarRY', icon: YouTubeIcon },
  { name: 'LinkedIn', key: 'li', href: 'https://www.linkedin.com/company/srusti-academy-of-management-and-technology/', icon: LinkedInIcon },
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

  const rowArrow = <ArrowRight size={18} aria-hidden="true" />;

  return (
    <footer className="footer no-print" ref={ref}>
      <div className="footer-bgwheel" data-scroll="through" aria-hidden="true">
        <KonarkWheel className="footer-bgwheel-svg" />
      </div>

      <div className="footer-main">
        <div className="footer-hero">
          <div className="footer-venue">
            <p className="footer-kicker">
              <b>Come say hello</b>
              <span lang="or">ଭୁବନେଶ୍ୱର</span>
            </p>
            <h2 className="footer-title">
              Find us in <em>Bhubaneswar.</em>
            </h2>
            <address className="footer-address">{ACADEMY_ADDRESS}</address>
            <a className="footer-maps" href={ACADEMY_MAP_URL} target="_blank" rel="noopener noreferrer">
              Open in Google Maps <ArrowUpRight size={16} aria-hidden="true" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </div>

          <nav className="footer-index" aria-label="Footer">
            <h3 className="footer-h">Around the event</h3>
            <div className="footer-rows">
              {sections.map(([id, label]) => (
                <a key={id} className="footer-row" href={`/#${id}`} onClick={goToSection(id)}>
                  {label}
                  {rowArrow}
                </a>
              ))}
              {events.map((e) => (
                <button key={e.id} type="button" className="footer-row" onClick={() => onNavigate({ page: 'event', slug: e.slug })}>
                  {shortName(e.title)}
                  {rowArrow}
                </button>
              ))}
              <button type="button" className="footer-row" onClick={() => onNavigate({ page: 'track' })}>
                Track your status
                {rowArrow}
              </button>
            </div>
          </nav>
        </div>

        <div className="footer-mid">
          <div className="footer-logos"><EventBrands /></div>
          <div className="footer-follow">
            <p>Follow Srusti</p>
            <ul className="footer-socials">
              {academySocials.map(({ name, key, href, icon: Icon }) => (
                <li key={key}>
                  <a className={`footer-soc footer-soc--${key}`} href={href} target="_blank" rel="noopener noreferrer" aria-label={`${name} (opens in a new tab)`}>
                    <Icon />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="footer-base">
        <div className="footer-base-inner">
          <div className="footer-brandline">
            <div className="footer-brand">
              <KonarkWheel className="footer-brand-wheel" />
              <div>
                <strong>{EVENT_BRAND}</strong>
                <span>{EVENT_THEME}</span>
              </div>
            </div>
            <button type="button" className="footer-top" onClick={() =>
                window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
              }>
              Back to top <ArrowUp size={16} aria-hidden="true" />
            </button>
          </div>

          <div className="footer-legal">
            <p>
              <b>© {new Date().getFullYear()} {EVENT_BRAND}.</b> Organised by the {ORGANIZER_LABEL}, Bhubaneswar.
            </p>
            <nav aria-label="Footer, staff">
              <button type="button" onClick={() => onNavigate({ page: 'volunteer' })}>Volunteer check-in</button>
              <button type="button" onClick={() => onNavigate({ page: 'admin' })}>Admin desk</button>
            </nav>
          </div>

          <details className="footer-credits">
            <summary>Photo credits (Wikimedia Commons)</summary>
            <ul>
              {ODISHA_PHOTOS.map((p) => (
                <li key={p.file}>
                  <a href={commonsPage(p)} target="_blank" rel="noopener noreferrer">{p.alt}</a> · {p.author} · {p.license}
                </li>
              ))}
            </ul>
            <p>Illustrations: Srusti TechHack 3.0 artwork. Photos are shown unmodified except for cropping and effects applied on screen.</p>
          </details>
        </div>
      </div>
    </footer>
  );
}
