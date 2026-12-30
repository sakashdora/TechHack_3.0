import { useEffect, useRef, useState, type MouseEvent } from 'react';
import essplBrand from '../assets/esspl-brand.png';
import essplWordmarkLight from '../assets/esspl-wordmark-light.png';
import srustiBrandLight from '../assets/srusti-brand-light.webp';
import silhouette from '../assets/temple-silhouette.webp';
import techhackLogoLight from '../assets/techhack-logo-light-400.webp';
import srustiShield from '../assets/srusti-shield-281.webp';
import {
  ACADEMY_ADDRESS, ACADEMY_MAP_URL, DEFAULT_VENUE, EVENT_BRAND, HACKATHON_DATE_LABEL, ORGANIZER_LABEL,
} from '../lib/academy';
import { currentSchedule, registrationDeadlinePassed, registrationDeadlineTime, type CampusEvent } from '../lib/defaultEvents';
import { CONTACT_EMAIL, ORGANIZERS, WHATSAPP_GROUP_URL } from '../lib/eventInfo';
import { commonsPage, licenseUrl, ODISHA_PHOTOS } from '../lib/odishaPhotos';
import { FacebookIcon, InstagramIcon, LinkedInIcon, YouTubeIcon } from './footer/BrandIcons';
import type { River } from './footer/river';
import { HAS_GALLERY } from './home/PastGallery';
import { spaLinkProps, type AppRoute } from './Navbar';
import { scrollToOffset } from '../lib/smoothScroll';
import '../styles/footer.css';

interface SiteFooterProps {
  events: CampusEvent[];
  isHome: boolean;
  /** Uses the home page's dark navy style. */
  themed: boolean;
  /** Links only, without the river, under the registration form. */
  compact?: boolean;
  onNavigate: (next: AppRoute) => void;
}

const academySocials = [
  { name: 'Facebook', href: 'https://www.facebook.com/srustiacademyofmanagementandtechnology', icon: FacebookIcon },
  { name: 'Instagram', href: 'https://www.instagram.com/srustiacademy/', icon: InstagramIcon },
  { name: 'YouTube', href: 'https://www.youtube.com/watch?v=PuW-ZpoarRY', icon: YouTubeIcon },
  { name: 'LinkedIn', href: 'https://www.linkedin.com/company/srusti-academy-of-management-and-technology/', icon: LinkedInIcon },
];

const eventLinks = [
  ['prizes', 'Prizes and judging'],
  ['journey', 'How it works'],
  ['guidelines', 'Participation guidelines'],
  ['info-desk', 'Dates and venue'],
  ...(HAS_GALLERY ? [['techhack-2', 'TechHack 2.0']] : []),
  ['faq', 'FAQ'],
];

const newTab = { target: '_blank', rel: 'noopener noreferrer' };
const NewTabNote = () => <span className="sr-only"> (opens in a new tab)</span>;

function shortName(title: string) {
  return title.split(/\s+[—–-]\s+/)[0];
}

export function SiteFooter({ events, isHome, themed, compact, onNavigate }: SiteFooterProps) {
  const [paused, setPaused] = useState(false);
  const [floated, setFloated] = useState(0);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const river = useRef<River | null>(null);
  const credits = useRef<HTMLDivElement>(null);
  const still = useRef(paused);
  still.current = paused;

  useEffect(() => {
    const surface = canvas.current;
    if (!surface || !('IntersectionObserver' in window) || !('ResizeObserver' in window)) return;
    let cancelled = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      void import('./footer/river').then(({ mountRiver }) => {
        if (cancelled) return;
        river.current = mountRiver(surface, () => still.current);
        setSceneReady(true);
      }).catch(() => {
        // A static background keeps the footer legible if the optional scene fails to load.
      });
    }, { rootMargin: '240px 0px' });
    observer.observe(surface);
    return () => {
      cancelled = true;
      observer.disconnect();
      river.current?.destroy();
    };
  }, []);

  useEffect(() => {
    if (creditsOpen) credits.current?.scrollIntoView({ block: 'nearest' });
  }, [creditsOpen]);

  const floatLamp = (at?: { x: number; y: number }) => {
    if (river.current?.float(at)) setFloated((n) => n + 1);
  };

  // Anchor links work in place on the home page; elsewhere the app routes home and scrolls to the section.
  const goToSection = (id: string) => (e: MouseEvent) => {
    if (isHome) return;
    e.preventDefault();
    onNavigate({ page: 'home', hash: id });
  };

  const openEvents = events.filter((event) => event.isOpen && !event.registrationFull && !registrationDeadlinePassed(event));
  const registrationOpen = openEvents.length > 0;
  const deadlines = new Set(openEvents.map((event) => event.registrationDeadline));
  const [deadline] = deadlines;
  const firstEvent = events[0];
  const schedule = firstEvent && currentSchedule(firstEvent.slug, firstEvent.venueLabel, firstEvent.eventDateLabel);
  const convener = ORGANIZERS[0];

  return (
    <footer className="footer no-print" data-home={themed} data-scene={sceneReady} data-compact={compact}>
      <div className="footer-scene">
        {/* Decorative: the button below does the same thing for keyboard and screen reader users. */}
        {compact && <img className="footer-skyline" src={silhouette} alt="" loading="lazy" />}
        {!compact && <canvas ref={canvas} className="footer-river" aria-hidden="true" onClick={(e) => floatLamp({ x: e.clientX, y: e.clientY })} />}

        <div className="footer-wrap footer-top">
          {compact ? (
            <div className="footer-lead">
              <img className="footer-event-logo" src={techhackLogoLight} width={400} height={225} alt="Srusti TechHack 3.0" loading="lazy" />
              <p>{schedule?.eventDateLabel || HACKATHON_DATE_LABEL}<br />{schedule?.venueLabel || DEFAULT_VENUE}</p>
            </div>
          ) : <div className="footer-lead">
            {themed && <p className="footer-event-name">{EVENT_BRAND}</p>}
            <h2>{schedule?.eventDateLabel || HACKATHON_DATE_LABEL}</h2>
            <p>{schedule?.venueLabel || DEFAULT_VENUE}</p>
            <div className="footer-actions">
              <a className="footer-btn" href="/#tracks" onClick={goToSection('tracks')}>
                {registrationOpen ? 'Register your team' : 'See the problem statements'}
              </a>
              {deadlines.size === 1 && deadline && registrationDeadlineTime(deadline) !== null && <span>by {deadline}</span>}
            </div>
            <p className="footer-farewell"><span lang="or">ପୁଣି ଦେଖାହେବ</span> See you again</p>
          </div>}

          <nav aria-label="Take part">
            <h3>Take part</h3>
            <ul>
              {events.map((e) => (
                <li key={e.id}><a {...spaLinkProps({ page: 'event', slug: e.slug }, onNavigate)}>{shortName(e.title)}</a></li>
              ))}
              <li><a {...spaLinkProps({ page: 'track' }, onNavigate)}>Track your status</a></li>
              {!events.some((e) => e.statementLocked) && (
                <li><a href="/docs/srusti-techhack-3-problem-statements.pdf" {...newTab}>Problem statements (PDF)<NewTabNote /></a></li>
              )}
            </ul>
          </nav>

          <nav aria-label="Event">
            <h3>Event</h3>
            <ul>
              {eventLinks.map(([id, label]) => (
                <li key={id}><a href={`/#${id}`} onClick={goToSection(id)}>{label}</a></li>
              ))}
              <li><a {...spaLinkProps({ page: 'team' }, onNavigate)}>Organizers and coordinators</a></li>
            </ul>
          </nav>

          <div className="footer-contact">
            <h3>Contact</h3>
            <ul>
              <li><a href={`tel:+91${convener.phone}`}>{convener.name}, {convener.phone}</a></li>
              <li><a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></li>
              <li><a href={WHATSAPP_GROUP_URL} {...newTab}>Join the WhatsApp group<NewTabNote /></a></li>
              <li><a href={ACADEMY_MAP_URL} {...newTab}><address>{ACADEMY_ADDRESS}</address><NewTabNote /></a></li>
            </ul>
          </div>
        </div>

        {!compact && <div className="footer-lamp">
          <button type="button" disabled={!sceneReady} onClick={() => floatLamp()}>Float a lamp</button>
          <span role="status">
            {floated ? `You have floated ${floated} ${floated === 1 ? 'lamp' : 'lamps'}` : 'or tap anywhere on the water'}
          </span>
        </div>}
      </div>

      <div className="footer-base">
        <div className="footer-wrap">
          <div className="footer-row">
            <div className="footer-logos">
              {themed ? (
                <>
                  <img src={essplWordmarkLight} width={384} height={74} alt="ESSPL" loading="lazy" />
                  <img src={srustiBrandLight} width={408} height={87} alt="Srusti Academy of Management and Technology (Autonomous)" loading="lazy" />
                </>
              ) : (
                <>
                  <img src={srustiShield} width={281} height={294} alt="Srusti Academy of Management and Technology (Autonomous)" />
                  <img src={essplBrand} width={185} height={49} alt="ESSPL" />
                </>
              )}
            </div>
            <ul className="footer-socials" aria-label="Follow Srusti">
              {academySocials.map(({ name, href, icon: Icon }) => (
                <li key={name}><a href={href} {...newTab} aria-label={`${name} (opens in a new tab)`}><Icon /></a></li>
              ))}
            </ul>
          </div>

          <div className="footer-util">
            <p>© {new Date().getFullYear()} {EVENT_BRAND}. {ORGANIZER_LABEL}.</p>
            <nav aria-label="Footer, more">
              <button type="button" aria-expanded={creditsOpen} aria-controls="photo-credits" onClick={() => setCreditsOpen((o) => !o)}>Photo credits</button>
              <button type="button" onClick={() => onNavigate({ page: 'volunteer' })}>Volunteer check-in</button>
              <button type="button" onClick={() => onNavigate({ page: 'admin' })}>Admin desk</button>
              {!compact && <button type="button" className="footer-pause" onClick={() => setPaused((p) => !p)}>{paused ? 'Play animation' : 'Pause animation'}</button>}
              <button type="button" onClick={() => scrollToOffset(0)}>Back to top</button>
            </nav>
          </div>

          <div id="photo-credits" ref={credits} className="footer-credits" hidden={!creditsOpen}>
            {creditsOpen && <>
            <p>Photographs of Odisha from Wikimedia Commons. Some are cropped or tinted.</p>
            <ul>
              {ODISHA_PHOTOS.map((photo) => (
                <li key={photo.file}>
                  <a href={commonsPage(photo)} {...newTab}>{photo.alt}<NewTabNote /></a> by {photo.author},{' '}
                  <a href={licenseUrl(photo)} {...newTab}>{photo.license}<NewTabNote /></a>
                </li>
              ))}
            </ul>
            </>}
          </div>
        </div>
      </div>
    </footer>
  );
}
