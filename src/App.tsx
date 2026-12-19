import { lazy, startTransition, Suspense, useCallback, useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeView } from './components/HomeView';
import { Navbar, type AppRoute } from './components/Navbar';
import { SiteFooter } from './components/SiteFooter';
import './styles/ui.css';
import { DEFAULT_EVENTS, type CampusEvent } from './lib/defaultEvents';
import { useSmoothScroll } from './lib/smoothScroll';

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
  if (path === '/admin' || path === '/admin/') {
    return { page: 'admin' };
  }
  if (path === '/volunteer' || path === '/volunteer/') {
    return { page: 'volunteer' };
  }
  return { page: 'home', hash: window.location.hash.slice(1) || undefined };
}

function routeToPath(route: AppRoute): string {
  switch (route.page) {
    case 'event':
      return `/events/${route.slug}`;
    case 'register':
      return `/register/${route.slug}`;
    case 'track':
      return route.prefillCode ? `/track?code=${encodeURIComponent(route.prefillCode)}` : '/track';
    case 'admin':
      return '/admin';
    case 'volunteer':
      return '/volunteer';
    default:
      return route.page === 'home' && route.hash ? `/#${route.hash}` : '/';
  }
}

function PageLoading() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-4 text-sm text-slate-600" role="status">
      <span className="size-8 animate-spin rounded-full border-2 border-slate-200 border-t-[#c9400c]" aria-hidden="true" />
      Loading…
    </div>
  );
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => parseLocationRoute());
  const [events, setEvents] = useState<CampusEvent[]>(DEFAULT_EVENTS);
  const [loadingEvents, setLoadingEvents] = useState(true);

  const refreshEvents = useCallback(async () => {
    try {
      const res = await fetch('/api/events', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.events) && json.events.length > 0) {
          setEvents(json.events);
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

  const eventRouteSlug = route.page === 'event' || route.page === 'register' ? route.slug : null;
  useEffect(() => {
    void refreshEvents();
  }, [eventRouteSlug, refreshEvents]);

  useEffect(() => {
    const onPopState = () => startTransition(() => setRoute(parseLocationRoute()));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const suffix = 'Srusti TechHack 3.0 | SAMT';
    const event = 'slug' in route ? events.find((e) => e.slug === route.slug) : undefined;
    const name = event ? event.title : '';
    const titles: Record<AppRoute['page'], string> = {
      home: suffix,
      event: `${name || 'Problem Statement'} | ${suffix}`,
      register: `Team Registration${name ? ' — ' + name : ''} | ${suffix}`,
      track: `Track Registration | ${suffix}`,
      admin: `Admin Desk | ${suffix}`,
      volunteer: `Check-in Desk | ${suffix}`,
    };
    document.title = titles[route.page];
    let robots = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (route.page === 'admin' || route.page === 'volunteer') {
      if (!robots) {
        robots = document.createElement('meta');
        robots.name = 'robots';
        document.head.appendChild(robots);
      }
      robots.content = 'noindex, nofollow';
    } else if (robots) {
      robots.remove();
    }
  }, [route, events]);

  const navigate = useCallback((next: AppRoute) => {
    const nextPath = routeToPath(next);
    if (window.location.pathname + window.location.search !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    startTransition(() => setRoute(next));
    // Home deep links (/#tracks) are scrolled into place by HomeView once it has rendered.
    if (!(next.page === 'home' && next.hash)) window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  useSmoothScroll(route.page !== 'admin' && route.page !== 'volunteer');

  const publicPage = route.page === 'home' || route.page === 'event' || route.page === 'register' || route.page === 'track';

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
          {route.page === 'home' && <HomeView events={events} loading={loadingEvents} onNavigate={navigate} />}
          {route.page !== 'home' && (
          <div className="route-view" key={'slug' in route ? `${route.page}-${route.slug}` : route.page}>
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
                    onClick={() => navigate({ page: 'home' })}
                  >
                    View tracks
                  </button>
                </div>
              </main>
            ))}
          {route.page === 'track' && <TrackStatusView prefillCode={route.prefillCode} onNavigate={navigate} />}
          {route.page === 'admin' && <AdminDashboardView onEventsUpdated={refreshEvents} onNavigate={navigate} />}
          {route.page === 'volunteer' && <VolunteerDashboardView onNavigate={navigate} />}
          </div>
          )}
        </Suspense>
      </ErrorBoundary>

      {publicPage && <SiteFooter events={events} isHome={route.page === 'home'} onNavigate={navigate} />}
    </div>
  );
}
