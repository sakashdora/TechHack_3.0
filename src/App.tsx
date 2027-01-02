import { lazy, startTransition, Suspense, useCallback, useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeView } from './components/HomeView';
import { Navbar, routeToPath, type AppRoute } from './components/Navbar';
import { DuskFooter } from './components/footer/DuskFooter';
import './styles/ui.css';
import { DEFAULT_EVENTS, type CampusEvent } from './lib/defaultEvents';
import { jumpToTop, scrollToOffset, scrollToSection, useSectionLinks, useSmoothScroll } from './lib/smoothScroll';

const AdminDashboardView = lazy(() =>
  import('./components/AdminDashboardView').then((module) => ({ default: module.AdminDashboardView }))
);
const VolunteerDashboardView = lazy(() => import('./components/VolunteerDashboardView'));
const EventDetailView = lazy(() =>
  import('./components/EventDetailView').then((module) => ({ default: module.EventDetailView }))
);
const RegisterView = lazy(() =>
  import('./components/RegisterView').then((module) => ({ default: module.RegisterView }))
);
const TrackStatusView = lazy(() =>
  import('./components/TrackStatusView').then((module) => ({ default: module.TrackStatusView }))
);

const TeamView = lazy(() => import('./components/TeamView').then((module) => ({ default: module.TeamView })));
const LineageView = lazy(() => import('./components/LineageView').then((module) => ({ default: module.LineageView })));

function parseLocationRoute(): AppRoute {
  const path = window.location.pathname;
  const search = new URLSearchParams(window.location.search);
  if (path.startsWith('/events/')) {
    return { page: 'event', slug: path.replace('/events/', '').split('/')[0] };
  }
  if (path.startsWith('/register/')) {
    return { page: 'register', slug: path.replace('/register/', '').split('/')[0] };
  }
  if (path === '/track' || path === '/track/') {
    return { page: 'track', prefillCode: search.get('code') || undefined };
  }
  // Organizers and coordinators share one page; /coordinators is its old address.
  if (/^\/(team|coordinators)\/?$/.test(path)) {
    return { page: 'team' };
  }
  if (/^\/legacy\/?$/.test(path)) {
    return { page: 'legacy' };
  }
  if (path === '/admin' || path === '/admin/') {
    return { page: 'admin' };
  }
  if (path === '/volunteer' || path === '/volunteer/') {
    return { page: 'volunteer' };
  }
  return { page: 'home', hash: window.location.hash.slice(1) || undefined };
}

function PageLoading() {
  return (
    <div className="page-loading" role="status">
      <span className="sr-only">Loading</span>
    </div>
  );
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => parseLocationRoute());
  const [events, setEvents] = useState<CampusEvent[]>(DEFAULT_EVENTS);
  const [loadingEvents, setLoadingEvents] = useState(true);

  const loadEvents = useCallback(async (url: string) => {
    try {
      // A server that never answers must not leave the page waiting.
      const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.events) && json.events.length > 0) {
          // Same data keeps the same object, so the regular refresh does not re-render the page.
          setEvents((current) => (JSON.stringify(current) === JSON.stringify(json.events) ? current : json.events));
          return json.events as CampusEvent[];
        }
      }
    } catch {
      // Keep default/cached tracks if offline.
    } finally {
      setLoadingEvents(false);
    }
    return null;
  }, []);
  // Page loads and the regular refresh may use the copy at the CDN edge; after a change, ask the server itself.
  const refreshCached = useCallback(() => loadEvents('/api/events?cdn=1'), [loadEvents]);
  const refreshEvents = useCallback(() => loadEvents('/api/events'), [loadEvents]);

  const eventRouteSlug = route.page === 'event' || route.page === 'register' ? route.slug : null;
  useEffect(() => {
    void refreshCached();
  }, [eventRouteSlug, refreshCached]);

  // Open pages pick up unlocked statements and closed registration without a reload.
  useEffect(() => {
    const refresh = () => document.visibilityState === 'visible' && void refreshCached();
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [refreshCached]);

  useEffect(() => {
    const onPopState = () => startTransition(() => setRoute(parseLocationRoute()));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const siteOrigin = 'https://www.srustitechhack.in';
    const suffix = 'Srusti TechHack 3.0 | SAMT';
    const event = 'slug' in route ? events.find((e) => e.slug === route.slug) : undefined;
    const name = event ? event.title : '';
    const titles: Record<AppRoute['page'], string> = {
      home: 'Srusti TechHack 3.0 (SrustiTechHack) | Virasat Hack · SAMT Bhubaneswar',
      event: `${name || 'Problem Statement'} | ${suffix}`,
      register: `Team Registration${name ? ' — ' + name : ''} | ${suffix}`,
      track: `Track Registration | ${suffix}`,
      team: `Organizers and Coordinators | ${suffix}`,
      legacy: `TechHack 2.0 and 3.0 | ${suffix}`,
      admin: `Admin Desk | ${suffix}`,
      volunteer: `Check-in Desk | ${suffix}`,
    };
    const descriptions: Record<AppRoute['page'], string> = {
      home: 'Srusti TechHack 3.0 (SrustiTechHack) — Virasat Hack: Code the Past, Protect the Future. Free-registration IT hackathon at Srusti Academy of Management and Technology (SAMT), Bhubaneswar & ESSPL.',
      event: event?.subtitle || 'The two heritage challenges, prizes and judging criteria for Srusti TechHack 3.0 at SAMT Bhubaneswar.',
      register: `Register your team of 3–5 student members for ${name || 'Srusti TechHack 3.0'} at SAMT Bhubaneswar.`,
      track: 'Check your Srusti TechHack 3.0 team verification status and download your campus check-in QR pass.',
      team: 'Meet the faculty coordinators, student organizers and developers of Srusti TechHack 3.0 at SAMT Bhubaneswar, with phone numbers for questions.',
      legacy: 'Photographs from TechHack 2.0, and what comes next: Virasat, the heritage and technology edition of Srusti TechHack at SAMT Bhubaneswar.',
      admin: 'Organizer administration desk for Srusti TechHack 3.0.',
      volunteer: 'Volunteer QR check-in desk for Srusti TechHack 3.0.',
    };
    const canonicalPaths: Record<AppRoute['page'], string> = {
      home: '/',
      event: 'slug' in route ? `/events/${route.slug}` : '/events/genbridge',
      register: 'slug' in route ? `/register/${route.slug}` : '/register/genbridge',
      track: '/track',
      team: '/team',
      legacy: '/legacy',
      admin: '/admin',
      volunteer: '/volunteer',
    };

    const pageTitle = titles[route.page];
    const pageDescription = descriptions[route.page];
    const canonicalUrl = `${siteOrigin}${canonicalPaths[route.page]}`;
    document.title = pageTitle;

    const setMeta = (selector: string, attr: 'name' | 'property', key: string, content: string) => {
      let tag = document.head.querySelector<HTMLMetaElement>(selector);
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(attr, key);
        document.head.appendChild(tag);
      }
      tag.content = content;
    };

    setMeta('meta[name="description"]', 'name', 'description', pageDescription);
    setMeta('meta[property="og:title"]', 'property', 'og:title', pageTitle);
    setMeta('meta[property="og:description"]', 'property', 'og:description', pageDescription);
    setMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', pageTitle);
    setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', pageDescription);

    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;

    setMeta(
      'meta[name="robots"]',
      'name',
      'robots',
      route.page === 'admin' || route.page === 'volunteer'
        ? 'noindex, nofollow'
        : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    );

    // Emit route-specific BreadcrumbList JSON-LD on public sub-routes; remove on home/staff views.
    const existingLd = document.head.querySelector<HTMLScriptElement>('script[data-route-schema="1"]');
    if (route.page === 'event' || route.page === 'register' || route.page === 'track' || route.page === 'team' || route.page === 'legacy') {
      const crumbs: Array<{ name: string; item: string }> = [{ name: 'Srusti TechHack 3.0', item: `${siteOrigin}/` }];
      if (route.page === 'event' || route.page === 'register') {
        const slug = route.slug;
        const trackLabel = name || slug;
        crumbs.push({ name: trackLabel, item: `${siteOrigin}/events/${slug}` });
        if (route.page === 'register') {
          crumbs.push({ name: 'Team Registration', item: `${siteOrigin}/register/${slug}` });
        }
      } else if (route.page === 'team') {
        crumbs.push({ name: 'Organizers and coordinators', item: `${siteOrigin}/team` });
      } else if (route.page === 'legacy') {
        crumbs.push({ name: 'Lineage', item: `${siteOrigin}/legacy` });
      } else {
        crumbs.push({ name: 'Track Status', item: `${siteOrigin}/track` });
      }
      const schema = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: crumbs.map((c, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: c.name,
          item: c.item,
        })),
      };
      const script = existingLd ?? document.createElement('script');
      script.type = 'application/ld+json';
      script.dataset.routeSchema = '1';
      script.textContent = JSON.stringify(schema);
      if (!existingLd) document.head.appendChild(script);
    } else if (existingLd) {
      existingLd.remove();
    }
  }, [route, events]);

  const navigate = useCallback((next: AppRoute) => {
    const nextPath = routeToPath(next);
    const switchingChallenge = next.page === 'register' && window.location.pathname.startsWith('/register/');
    const { pathname, search, hash } = window.location;
    const alreadyHome = next.page === 'home' && pathname === '/' && document.getElementById('home-top') !== null;
    if (pathname + search + hash !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    startTransition(() => setRoute(next));
    if (alreadyHome) {
      if (!next.hash || !scrollToSection(next.hash)) scrollToOffset(0);
      return;
    }
    // Home deep links (/#tracks) are scrolled into place by HomeView once it has rendered.
    if (!(next.page === 'home' && next.hash) && !switchingChallenge) jumpToTop();
  }, []);

  useSectionLinks();
  useSmoothScroll(route.page !== 'admin' && route.page !== 'volunteer');
  const publicPage = route.page !== 'admin' && route.page !== 'volunteer';

  const defaultSlug = events[0]?.slug || 'genbridge';
  const activeEvent =
    route.page === 'event' ? events.find((e) => e.slug === route.slug) || events[0] : events[0];
  const registrationEvent =
    route.page === 'register' ? events.find((event) => event.slug === route.slug) : undefined;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {route.page !== 'volunteer' && <Navbar route={route} onNavigate={navigate} defaultEventSlug={defaultSlug} />}

      <ErrorBoundary key={route.page}>
        <Suspense fallback={<PageLoading />}>
          {route.page === 'home' && <HomeView events={events} onNavigate={navigate} />}
          {route.page !== 'home' && (
          <div className="route-view" key={route.page === 'event' ? `event-${route.slug}` : route.page}>
          {route.page === 'event' && activeEvent && (
            <EventDetailView event={activeEvent} allEvents={events} onNavigate={navigate} />
          )}
          {route.page === 'register' &&
            (registrationEvent ? (
              <RegisterView
                events={events}
                event={registrationEvent}
                onNavigate={navigate}
                onRefreshEvents={refreshEvents}
              />
            ) : loadingEvents ? (
              <PageLoading />
            ) : (
              <main className="mx-auto max-w-3xl px-4 py-12">
                <div className="rounded-xl border border-slate-200 bg-white p-6">
                  <h1 className="text-xl font-bold text-slate-900">Track unavailable</h1>
                  <p className="mt-2 text-sm text-slate-600">Choose a problem statement track from the homepage to register.</p>
                  <button
                    type="button"
                    className="mt-5 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                    onClick={() => navigate({ page: 'home', hash: 'tracks' })}
                  >
                    View tracks
                  </button>
                </div>
              </main>
            ))}
          {route.page === 'track' && <TrackStatusView prefillCode={route.prefillCode} onNavigate={navigate} />}
          {route.page === 'team' && <TeamView />}
          {route.page === 'legacy' && <LineageView events={events} onNavigate={navigate} />}
          {route.page === 'admin' && <AdminDashboardView onEventsUpdated={refreshEvents} onNavigate={navigate} />}
          {route.page === 'volunteer' && <VolunteerDashboardView onNavigate={navigate} />}
          </div>
          )}
        </Suspense>
      </ErrorBoundary>

      {publicPage && <DuskFooter key={String(route.page === 'register')} compact={route.page === 'register'} events={events} isHome={route.page === 'home'} onNavigate={navigate} />}
    </div>
  );
}
