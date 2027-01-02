import { useState, type MouseEvent } from 'react';
import essplWordmarkLight from '../assets/esspl-wordmark-light.png';
import srustiBrandLight from '../assets/srusti-brand-light.webp';
import silhouette from '../assets/temple-silhouette.webp';
import techhackLogoLight from '../assets/techhack-logo-light-400.webp';
import {
  ACADEMY_ADDRESS, ACADEMY_MAP_URL, DEFAULT_VENUE, EVENT_BRAND, HACKATHON_DATE_LABEL, ORGANIZER_LABEL,
} from '../lib/academy';
import { currentSchedule, type CampusEvent } from '../lib/defaultEvents';
import { CONTACT_EMAIL, ORGANIZERS, WHATSAPP_GROUP_URL } from '../lib/eventInfo';
import { academySocials, newTab, NewTabNote, PhotoCredits, shortName } from './footer/common';
import { DuskFooter } from './footer/DuskFooter';
import { spaLinkProps, type AppRoute } from './Navbar';
import { scrollToOffset } from '../lib/smoothScroll';
import '../styles/footer.css';

interface SiteFooterProps {
  events: CampusEvent[];
  isHome: boolean;
  /** Links only, without the river, under the registration form. */
  compact?: boolean;
  onNavigate: (next: AppRoute) => void;
}

const eventLinks = [
  ['prizes', 'Prizes and judging'],
  ['journey', 'How it works'],
  ['guidelines', 'Participation guidelines'],
  ['info-desk', 'Dates and venue'],
  ['faq', 'FAQ'],
];

export function SiteFooter({ compact, ...props }: SiteFooterProps) {
  return compact ? <CompactFooter {...props} /> : <DuskFooter {...props} />;
}

function CompactFooter({ events, isHome, onNavigate }: Omit<SiteFooterProps, 'compact'>) {
  const [creditsOpen, setCreditsOpen] = useState(false);

  // Anchor links work in place on the home page; elsewhere the app routes home and scrolls to the section.
  const goToSection = (id: string) => (e: MouseEvent) => {
    if (isHome) return;
    e.preventDefault();
    onNavigate({ page: 'home', hash: id });
  };

  const firstEvent = events[0];
  const schedule = firstEvent && currentSchedule(firstEvent.slug, firstEvent.venueLabel, firstEvent.eventDateLabel);
  const convener = ORGANIZERS[0];

  return (
    <footer className="footer no-print" data-home data-compact>
      <div className="footer-scene">
        <img className="footer-skyline" src={silhouette} alt="" loading="lazy" />
        <div className="footer-wrap footer-top">
          <div className="footer-lead">
            <img className="footer-event-logo" src={techhackLogoLight} width={400} height={225} alt="Srusti TechHack 3.0" loading="lazy" />
            <p>{schedule?.eventDateLabel || HACKATHON_DATE_LABEL}<br />{schedule?.venueLabel || DEFAULT_VENUE}</p>
          </div>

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
              <li><a {...spaLinkProps({ page: 'legacy' }, onNavigate)}>Lineage: TechHack 2.0</a></li>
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

      </div>

      <div className="footer-base">
        <div className="footer-wrap">
          <div className="footer-row">
            <div className="footer-logos">
              <img src={essplWordmarkLight} width={384} height={74} alt="ESSPL" loading="lazy" />
              <img src={srustiBrandLight} width={408} height={87} alt="Srusti Academy of Management and Technology (Autonomous)" loading="lazy" />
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
              <button type="button" onClick={() => scrollToOffset(0)}>Back to top</button>
            </nav>
          </div>

          <PhotoCredits open={creditsOpen} />
        </div>
      </div>
    </footer>
  );
}
