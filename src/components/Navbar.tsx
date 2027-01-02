import { ArrowUpRight, Menu, X } from 'lucide-react';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { EVENT_BRAND } from '../lib/academy';
import { scrollToSection } from '../lib/smoothScroll';
import { MobileDock } from './MobileDock';
import techhackLogoLight from '../assets/techhack-logo-light-400.webp';
import srustiBrand from '../assets/srusti-brand.png';
import srustiBrandLight from '../assets/srusti-brand-light.webp';
import essplBrand from '../assets/esspl-brand.png';
import essplWordmarkLight from '../assets/esspl-wordmark-light.png';

export type AppRoute =
  | { page: 'home'; hash?: string }
  | { page: 'event'; slug: string }
  | { page: 'register'; slug: string }
  | { page: 'track'; prefillCode?: string }
  | { page: 'team' }
  | { page: 'legacy' }
  | { page: 'admin' }
  | { page: 'volunteer' };

interface NavbarProps {
  route: AppRoute;
  onNavigate: (next: AppRoute) => void;
  defaultEventSlug: string;
}

interface NavItem {
  label: string;
  hash?: string;
  route?: AppRoute;
  href: string;
}

const primaryItems: NavItem[] = [
  { label: 'Problem statements', hash: 'tracks', href: '/#tracks' },
  { label: 'Prizes', hash: 'prizes', href: '/#prizes' },
  { label: 'Organizers', route: { page: 'team' }, href: '/team' },
  { label: 'Lineage', route: { page: 'legacy' }, href: '/legacy' },
  { label: 'Track status', route: { page: 'track' }, href: '/track' },
];

const homeItems: NavItem[] = [
  { label: 'Home', hash: 'home-top', href: '/#home-top' },
  primaryItems[0],
  { label: 'Guidelines', hash: 'guidelines', href: '/#guidelines' },
  { label: 'Timeline', hash: 'journey', href: '/#journey' },
  { label: 'FAQ', hash: 'faq', href: '/#faq' },
  { label: 'Organizers', route: { page: 'team' }, href: '/team' },
  { label: 'Lineage', route: { page: 'legacy' }, href: '/legacy' },
];

function isModifiedClick(event: MouseEvent<HTMLAnchorElement>): boolean {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;
}

export function routeToPath(route: AppRoute): string {
  switch (route.page) {
    case 'event':
      return `/events/${route.slug}`;
    case 'register':
      return `/register/${route.slug}`;
    case 'track':
      return route.prefillCode ? `/track?code=${encodeURIComponent(route.prefillCode)}` : '/track';
    case 'team':
      return '/team';
    case 'legacy':
      return '/legacy';
    case 'admin':
      return '/admin';
    case 'volunteer':
      return '/volunteer';
    default:
      return route.page === 'home' && route.hash ? `/#${route.hash}` : '/';
  }
}

/** Returns native href + SPA click handler so internal navigation stays crawlable for search engines without changing UI. */
export function spaLinkProps(next: AppRoute, onNavigate: (route: AppRoute) => void) {
  return {
    href: routeToPath(next),
    onClick: (event: MouseEvent<HTMLAnchorElement>) => {
      if (isModifiedClick(event)) return;
      event.preventDefault();
      onNavigate(next);
    },
  };
}

export function EventBrands() {
  return (
    <div className="event-brands">
      <img src={srustiBrand} width={408} height={87} alt="Srusti Academy of Management and Technology (Autonomous)" />
      <span className="event-brands-x" aria-hidden="true">
        <X size={15} strokeWidth={2.2} />
      </span>
      <img src={essplBrand} width={185} height={49} alt="ESSPL" />
    </div>
  );
}

export function Navbar({ route, onNavigate, defaultEventSlug }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileMounted, setMobileMounted] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hiddenOnScroll, setHiddenOnScroll] = useState(false);
  const [activeSection, setActiveSection] = useState('');

  // The header or the bottom bar button that opened the menu; focus goes back to it.
  const menuOpenerRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const sheetPanelRef = useRef<HTMLDivElement>(null);
  const lastScrollY = useRef(0);
  const wasMobileOpen = useRef(false);

  const isHome = route.page === 'home';
  const hasDock = route.page !== 'admin' && route.page !== 'volunteer';
  const navigationItems = isHome ? homeItems : primaryItems;
  const registrationRoute: AppRoute = { page: 'register', slug: defaultEventSlug };
  const registrationHref = `/register/${defaultEventSlug}`;

  // Scroll elevation + hide-on-scroll-down / show-on-scroll-up
  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    lastScrollY.current = window.scrollY;
    let frame = 0;

    const update = () => {
      frame = 0;
      const y = window.scrollY;
      setScrolled(y > 20);

      if (isHome || reduceMotion.matches || mobileOpen) {
        setHiddenOnScroll(false);
        lastScrollY.current = y;
        return;
      }

      const delta = y - lastScrollY.current;
      if (y <= 64) {
        setHiddenOnScroll(false);
      } else if (y > 120 && delta > 7) {
        setHiddenOnScroll(true);
      } else if (delta < -5) {
        setHiddenOnScroll(false);
      }
      lastScrollY.current = y;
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
  }, [isHome, mobileOpen]);

  // Mobile Sheet: scroll lock, focus trap, Escape handling, and focus restoration
  useEffect(() => {
    if (!mobileOpen) {
      if (wasMobileOpen.current) {
        wasMobileOpen.current = false;
        menuOpenerRef.current?.focus();
      }
      return;
    }

    wasMobileOpen.current = true;
    const desktop = window.matchMedia('(min-width: 1024px)');
    const priorOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    const onBreakpoint = () => {
      if (desktop.matches) setMobileOpen(false);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileOpen(false);
        return;
      }

      if (event.key !== 'Tab' || !sheetPanelRef.current) return;
      const focusable = Array.from(
        sheetPanelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not(:disabled), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null);

      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    desktop.addEventListener('change', onBreakpoint);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(focusTimer);
      document.body.style.overflow = priorOverflow;
      desktop.removeEventListener('change', onBreakpoint);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  // Scroll-spy: highlight the active homepage section
  useEffect(() => {
    if (!isHome) {
      setActiveSection('');
      return;
    }
    const ids = homeItems.flatMap((item) => (item.hash ? [item.hash] : []));
    let frame = 0;

    const update = () => {
      frame = 0;
      const line = window.innerHeight * 0.36;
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

  function handleAnchorNavigation(event: MouseEvent<HTMLAnchorElement>, hash: string, fromSheet = false) {
    if (isModifiedClick(event)) return;
    event.preventDefault();

    if (!isHome) {
      navigate({ page: 'home', hash });
      return;
    }

    if (fromSheet) {
      wasMobileOpen.current = false; // Avoid pulling focus back to burger after jumping to section
      document.body.style.overflow = '';
      setMobileOpen(false);
      requestAnimationFrame(() => {
        scrollToSection(hash);
        window.history.replaceState({}, '', `#${hash}`);
      });
      return;
    }

    scrollToSection(hash);
    window.history.replaceState({}, '', `#${hash}`);
  }

  function handleRouteNavigation(event: MouseEvent<HTMLAnchorElement>, next: AppRoute, fromSheet = false) {
    if (isModifiedClick(event)) return;
    event.preventDefault();
    if (fromSheet) wasMobileOpen.current = false;
    navigate(next);
  }

  function toggleMenu(event: MouseEvent<HTMLButtonElement>) {
    menuOpenerRef.current = event.currentTarget;
    setMobileMounted(true);
    setMobileOpen((prev) => !prev);
  }

  const sheetPortal =
    mobileMounted && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="nav-sheet-root no-print"
            data-home="true"
            data-state={mobileOpen ? 'open' : 'closed'}
            aria-hidden={!mobileOpen}
            inert={!mobileOpen ? true : undefined}
          >
            <div className="nav-sheet-backdrop" onClick={() => setMobileOpen(false)} />
            <div
              id="mobile-navigation"
              ref={sheetPanelRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="mobile-nav-title"
              className="nav-sheet-panel"
            >
              <div className="nav-sheet-head">
                <a
                  href="/"
                  id="mobile-nav-title"
                  className="nav-sheet-brand"
                  aria-label={`${EVENT_BRAND} — Home`}
                  onClick={(e) => handleRouteNavigation(e, { page: 'home' }, true)}
                >
                  <img
                    src={techhackLogoLight}
                    width={400}
                    height={225}
                    alt="Srusti TechHack 3.0 — IT Hackathon"
                    className="nav-mark-logo"
                  />
                </a>
                <button
                  ref={closeButtonRef}
                  type="button"
                  className="nav-sheet-close"
                  aria-label="Close navigation menu"
                  onClick={() => setMobileOpen(false)}
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>

              <div className="nav-sheet-body" data-lenis-prevent>
                <nav aria-label="Mobile navigation" className="nav-sheet-primary">
                  {navigationItems.map((item, i) => {
                    const active = item.hash
                      ? isHome && activeSection === item.hash
                      : Boolean(item.route && route.page === item.route.page);
                    const current = item.hash ? (active ? 'location' : undefined) : active ? 'page' : undefined;

                    return (
                      <a
                        key={item.label}
                        href={item.href}
                        aria-current={current}
                        style={{ ['--i' as string]: i }}
                        onClick={(e) =>
                          item.hash
                            ? handleAnchorNavigation(e, item.hash, true)
                            : handleRouteNavigation(e, item.route ?? { page: 'home' }, true)
                        }
                      >
                        <span>{item.label}</span>
                        {active && <span className="nav-sheet-dot" aria-hidden="true" />}
                      </a>
                    );
                  })}
                </nav>
              </div>

              <div className="nav-sheet-foot">
                <a
                  href={isHome ? '#tracks' : registrationHref}
                  className="nav-cta nav-sheet-cta"
                  onClick={(e) =>
                    isHome
                      ? handleAnchorNavigation(e, 'tracks', true)
                      : handleRouteNavigation(e, registrationRoute, true)
                  }
                >
                  <span>Register your team</span>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      {isHome && (
        <a className="landing-skip-link" href="#main-content"
          onClick={() => document.getElementById('main-content')?.focus({ preventScroll: true })}>
          Skip to main content
        </a>
      )}
      <header
        className="no-print site-nav"
        data-home="true"
        data-flow={!isHome && route.page !== 'team' && route.page !== 'legacy'}
        data-scrolled={scrolled || !isHome}
        data-hidden={hiddenOnScroll}
        data-open={mobileOpen}
        data-dock={hasDock}
      >
        <div className="site-nav-inner">
          <a
            href="/"
            className="nav-mark"
            aria-label={`${EVENT_BRAND} — Go to homepage`}
            onClick={(e) => handleRouteNavigation(e, { page: 'home' })}
          >
            <img src={techhackLogoLight} width={400} height={225} alt="Srusti TechHack 3.0 — IT Hackathon" className="nav-event-logo" />
            <span className="nav-partners">
              <img src={essplWordmarkLight} width={384} height={74} alt="ESSPL" />
              <img src={srustiBrandLight} width={408} height={87} alt="Srusti Academy of Management and Technology (Autonomous)" />
            </span>
          </a>

          <nav aria-label="Primary" className="site-nav-links">
            {navigationItems.map((item) => {
              const active = item.hash
                ? isHome && activeSection === item.hash
                : Boolean(item.route && route.page === item.route.page);
              const current = item.hash ? (active ? 'location' : undefined) : active ? 'page' : undefined;

              return (
                <a
                  key={item.label}
                  href={item.href}
                  aria-current={current}
                  onClick={(e) =>
                    item.hash
                      ? handleAnchorNavigation(e, item.hash)
                      : handleRouteNavigation(e, item.route ?? { page: 'home' })
                  }
                >
                  <span className="nav-link-dot" aria-hidden="true" />
                  <span>{item.label}</span>
                </a>
              );
            })}
          </nav>

          <div className="site-nav-actions">
            <a
              href={isHome ? '#tracks' : registrationHref}
              className="nav-cta"
              onClick={(e) =>
                isHome ? handleAnchorNavigation(e, 'tracks') : handleRouteNavigation(e, registrationRoute)
              }
            >
              <span className="nav-register-wide">{isHome ? 'Register now' : 'Register team'}</span>
              <span className="nav-register-short">Register</span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </a>

            <button
              type="button"
              className="nav-burger"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              aria-controls={mobileMounted ? 'mobile-navigation' : undefined}
              onClick={toggleMenu}
            >
              {mobileOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>
      {hasDock && (
        <MobileDock
          home={{
            href: '/',
            active: isHome && activeSection !== 'tracks',
            onClick: (e) => handleRouteNavigation(e, { page: 'home' }),
          }}
          tracks={{
            href: '/#tracks',
            active: route.page === 'event' || (isHome && activeSection === 'tracks'),
            onClick: (e) => handleAnchorNavigation(e, 'tracks'),
          }}
          register={{
            href: registrationHref,
            active: route.page === 'register',
            onClick: (e) => {
              // Tapping it again must not swap the problem statement picked on the form.
              if (route.page === 'register' && !isModifiedClick(e)) e.preventDefault();
              else handleRouteNavigation(e, registrationRoute);
            },
          }}
          status={{
            href: '/track',
            active: route.page === 'track',
            onClick: (e) => handleRouteNavigation(e, { page: 'track' }),
          }}
          menuOpen={mobileOpen}
          menuControls={mobileMounted ? 'mobile-navigation' : undefined}
          onMenu={toggleMenu}
        />
      )}
      {sheetPortal}
    </>
  );
}
