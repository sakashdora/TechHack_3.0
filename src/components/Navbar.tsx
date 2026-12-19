import { ArrowUpRight, Menu, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { EVENT_BRAND } from '../lib/academy';
import srustiBrand from '../assets/srusti-brand.png';
import essplBrand from '../assets/esspl-brand.png';
import { KonarkWheel } from './home/KonarkWheel';
import { RollText } from './ui/RollText';

export type AppRoute =
  | { page: 'home'; hash?: string }
  | { page: 'event'; slug: string }
  | { page: 'register'; slug: string }
  | { page: 'track'; prefillCode?: string }
  | { page: 'admin' }
  | { page: 'volunteer' };

interface NavbarProps {
  route: AppRoute;
  onNavigate: (next: AppRoute) => void;
  defaultEventSlug: string;
}

/** One primary menu on every public page, so the site feels like a single hackathon portal. */
const primaryItems: { label: string; hash?: string; route?: AppRoute }[] = [
  { label: 'Problem statements', hash: 'tracks' },
  { label: 'How it works', hash: 'journey' },
  { label: 'Prizes', hash: 'prizes' },
  { label: 'FAQ', hash: 'faq' },
  { label: 'Track status', route: { page: 'track' } },
];

export function EventBrands() {
  return (
    <div className="event-brands">
      <img src={srustiBrand} width={408} height={87} alt="Srusti Academy of Management and Technology (Autonomous)" />
      <img src={essplBrand} width={185} height={49} alt="ESSPL" />
    </div>
  );
}

function BrandMark({ onClick, spinRef }: { onClick: () => void; spinRef: React.RefObject<HTMLSpanElement | null> }) {
  return (
    <button type="button" onClick={onClick} className="nav-mark" aria-label={`${EVENT_BRAND} home`}>
      <span className="nav-mark-spin" ref={spinRef}>
        <KonarkWheel className="nav-mark-wheel" />
      </span>
      <span className="nav-mark-text">
        <strong>TechHack 3.0</strong>
        <small>Srusti · Virasat Hack</small>
      </span>
    </button>
  );
}

export function Navbar({ route, onNavigate, defaultEventSlug }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const spinRef = useRef<HTMLSpanElement>(null);
  const [activeSection, setActiveSection] = useState('');
  const isHome = route.page === 'home';
  const registrationRoute: AppRoute = { page: 'register', slug: defaultEventSlug };

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
      if (reduce || frame) return;
      // The brand wheel turns with the page: one full turn every ~1,400px of scrolling.
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (spinRef.current) spinRef.current.style.transform = `rotate(${(window.scrollY * 0.26) % 360}deg)`;
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const desktop = window.matchMedia('(min-width: 1024px)');
    const priorOverflow = document.body.style.overflow;
    const onBreakpoint = () => {
      if (desktop.matches) setMobileOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setMobileOpen(false);
      menuButtonRef.current?.focus();
    };
    document.body.style.overflow = 'hidden';
    desktop.addEventListener('change', onBreakpoint);
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = priorOverflow;
      desktop.removeEventListener('change', onBreakpoint);
      window.removeEventListener('keydown', onKey);
    };
  }, [mobileOpen]);

  // Scroll-spy: highlight the menu item for the section you are reading.
  useEffect(() => {
    if (!isHome) {
      setActiveSection('');
      return;
    }
    const ids = primaryItems.flatMap((item) => (item.hash ? [item.hash] : []));
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = window.innerHeight * 0.38;
      let current = '';
      for (const id of ids) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= line && rect.bottom > line) current = id;
      }
      setActiveSection((prev) => (prev === current ? prev : current));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, [isHome]);

  useEffect(() => setMobileOpen(false), [route]);

  function navigate(next: AppRoute) {
    setMobileOpen(false);
    onNavigate(next);
  }

  return (
    <header className="no-print site-nav" data-home={isHome} data-scrolled={scrolled || !isHome} data-open={mobileOpen}>
      <div className="site-nav-inner">
        <BrandMark onClick={() => navigate({ page: 'home' })} spinRef={spinRef} />

        <nav aria-label="Primary" className="site-nav-links">
          {primaryItems.map((item) => {
            const active = item.route ? route.page === item.route.page : false;
            if (item.hash && isHome) {
              return (
                <a key={item.label} href={`#${item.hash}`} aria-current={activeSection === item.hash ? 'location' : undefined}>
                  <RollText>{item.label}</RollText>
                </a>
              );
            }
            return (
              <button
                key={item.label}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => navigate(item.route ?? { page: 'home', hash: item.hash })}
              >
                <RollText>{item.label}</RollText>
              </button>
            );
          })}
        </nav>

        <div className="site-nav-actions">
          {isHome ? (
            <a href="#tracks" className="nav-cta">
              <RollText>Register team</RollText> <ArrowUpRight size={15} aria-hidden="true" />
            </a>
          ) : (
            <button type="button" className="nav-cta" onClick={() => navigate(registrationRoute)}>
              <span className="nav-register-wide"><RollText>Register team</RollText></span>
              <span className="nav-register-short">Register</span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            className="nav-burger"
            ref={menuButtonRef}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>
      </div>

      <div id="mobile-navigation" className="mobile-menu" hidden={!mobileOpen}>
        <nav aria-label="Mobile navigation">
          {primaryItems.map((item, i) =>
            item.hash && isHome ? (
              <a key={item.label} href={`#${item.hash}`} onClick={() => setMobileOpen(false)} style={{ ['--i' as string]: i }}>
                {item.label}
              </a>
            ) : (
              <button
                key={item.label}
                type="button"
                aria-current={item.route && route.page === item.route.page ? 'page' : undefined}
                onClick={() => navigate(item.route ?? { page: 'home', hash: item.hash })}
                style={{ ['--i' as string]: i }}
              >
                {item.label}
              </button>
            )
          )}
          <button type="button" className="mobile-menu-staff" onClick={() => navigate({ page: 'volunteer' })} aria-current={route.page === 'volunteer' ? 'page' : undefined}>
            Volunteer check-in
          </button>
          <button type="button" className="mobile-menu-staff" onClick={() => navigate({ page: 'admin' })} aria-current={route.page === 'admin' ? 'page' : undefined}>
            Organiser desk
          </button>
        </nav>
        <button type="button" className="nav-cta mobile-menu-cta" onClick={() => navigate(registrationRoute)}>
          Register your team <ArrowUpRight size={16} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
