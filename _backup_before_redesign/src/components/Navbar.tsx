import { ArrowUpRight, Landmark, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { EVENT_BRAND } from '../lib/academy';
import srustiBrand from '../assets/srusti-brand.png';
import essplBrand from '../assets/esspl-brand.png';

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

const navigationItems: { label: string; route: AppRoute }[] = [
  { label: 'Problem Statements', route: { page: 'home' } },
  { label: 'Track Status', route: { page: 'track' } },
  { label: 'Admin Desk', route: { page: 'admin' } },
];

export function EventBrands() {
  return (
    <div className="event-brands">
      <img src={srustiBrand} width={381} height={75} alt="Srusti Academy of Management and Technology" />
      <img src={essplBrand} width={185} height={49} alt="ESSPL" />
    </div>
  );
}

export function Navbar({ route, onNavigate, defaultEventSlug }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const registrationRoute: AppRoute = { page: 'register', slug: defaultEventSlug };

  function navigate(next: AppRoute) {
    setMobileOpen(false);
    onNavigate(next);
  }

  if (route.page === 'home') {
    return (
      <header className="no-print event-header">
        <EventBrands />
        <nav aria-label="Primary">
          <a href="#about">About</a>
          <a href="#how-it-works">How it works</a>
        </nav>
      </header>
    );
  }

  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-slate-50/95 backdrop-blur">
      <div className="mx-auto flex min-h-[4.5rem] max-w-7xl items-center justify-between gap-4 px-4 sm:px-8">
        <button
          type="button"
          onClick={() => navigate({ page: 'home' })}
          className="inline-flex min-h-11 items-center gap-2.5 text-left font-bold tracking-tight text-slate-900"
        >
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-[#e8c78e]">
            <Landmark size={19} aria-hidden="true" />
          </span>
          <span className="text-base sm:text-lg">{EVENT_BRAND}</span>
        </button>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {navigationItems.map((item) => {
            const active = route.page === item.route.page;
            return (
              <button
                key={item.label}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => navigate(item.route)}
                className={`min-h-10 rounded-md px-3 text-sm font-medium transition-colors ${
                  active ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(registrationRoute)}
            className="hidden min-h-10 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-slate-800 sm:inline-flex"
          >
            Register Team <ArrowUpRight size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-slate-200 text-slate-700 hover:bg-slate-100 md:hidden"
          >
            {mobileOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav id="mobile-navigation" aria-label="Mobile navigation" className="border-t border-slate-200 bg-slate-50 md:hidden">
          <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-3">
            {navigationItems.map((item) => {
              const active = route.page === item.route.page;
              return (
                <button
                  key={item.label}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => navigate(item.route)}
                  className={`min-h-10 rounded-md px-3 text-left text-sm font-medium ${
                    active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => navigate(registrationRoute)}
              className="mt-2 min-h-10 rounded-md bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 sm:hidden"
            >
              Register Team
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
