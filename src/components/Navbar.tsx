import { ArrowUpRight, Menu, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { EVENT_BRAND } from '../lib/academy';
import srustiBrand from '../assets/srusti-brand.png';
import essplBrand from '../assets/esspl-brand.png';
import { KonarkWheel } from './home/KonarkWheel';
import { RollText } from './ui/RollText';

export type AppRoute =
  | { page: 'home' }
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

const pageItems: { label: string; route: AppRoute }[] = [
  { label: 'Problem Statements', route: { page: 'home' } },
  { label: 'Track Status', route: { page: 'track' } },
  { label: 'Admin Desk', route: { page: 'admin' } },
];

const homeAnchors = [
  { label: 'Story', href: '#story' },
  { label: 'Tracks', href: '#tracks' },
  { label: 'Journey', href: '#journey' },
  { label: 'Prizes', href: '#prizes' },
  { label: 'FAQ', href: '#faq' },
];

export function EventBrands() {
  return (
    <div className="event-brands">
      <img src={srustiBrand} width={408} height={87} alt="Srusti Academy of Management and Technology (Autonomous)" />
      <img src={essplBrand} width={185} height={49} alt="ESSPL" />
    </div>
  );
}

function BrandMark({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="nav-mark" aria-label={`${EVENT_BRAND} home`}>
      <KonarkWheel className="nav-mark-wheel" />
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
  const isHome = route.page === 'home';
  const registrationRoute: AppRoute = { page: 'register', slug: defaultEventSlug };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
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

  useEffect(() => setMobileOpen(false), [route]);

  function navigate(next: AppRoute) {
    setMobileOpen(false);
    onNavigate(next);
  }

  return (
    <header className="no-print site-nav" data-home={isHome} data-scrolled={scrolled || !isHome} data-open={mobileOpen}>
      <div className="site-nav-inner">
        <BrandMark onClick={() => navigate({ page: 'home' })} />

        <nav aria-label="Primary" className="site-nav-links">
          {isHome
            ? homeAnchors.map((item) => (
                <a key={item.href} href={item.href}><RollText>{item.label}</RollText></a>
              ))
            : pageItems.map((item) => {
                const active = route.page === item.route.page;
                return (
                  <button
                    key={item.label}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => navigate(item.route)}
                  >
                    <RollText>{item.label}</RollText>
                  </button>
                );
              })}
        </nav>

        <div className="site-nav-actions">
          {isHome && (
            <button type="button" className="nav-ghost" onClick={() => navigate({ page: 'track' })}>
              <RollText>Track status</RollText>
            </button>
          )}
          {isHome ? (
            <a href="#tracks" className="nav-cta">
              <RollText>Register</RollText> <ArrowUpRight size={15} aria-hidden="true" />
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
          {isHome &&
            homeAnchors.map((item, i) => (
              <a key={item.href} href={item.href} onClick={() => setMobileOpen(false)} style={{ ['--i' as string]: i }}>
                {item.label}
              </a>
            ))}
          {pageItems.filter((item) => !isHome || item.route.page !== 'home').map((item, i) => (
            <button
              key={item.label}
              type="button"
              aria-current={route.page === item.route.page ? 'page' : undefined}
              onClick={() => navigate(item.route)}
              style={{ ['--i' as string]: i + (isHome ? homeAnchors.length : 0) }}
            >
              {item.label}
            </button>
          ))}
          <button type="button" onClick={() => navigate({ page: 'volunteer' })} aria-current={route.page === 'volunteer' ? 'page' : undefined}>
            Volunteer check-in
          </button>
        </nav>
        <button type="button" className="nav-cta mobile-menu-cta" onClick={() => navigate(registrationRoute)}>
          Register your team <ArrowUpRight size={16} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
