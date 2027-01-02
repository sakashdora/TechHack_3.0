import { useEffect, useRef, useState, type MouseEvent } from 'react';
import essplLogo from '../../assets/esspl-wordmark-light.png';
import sceneMap from '../../assets/footer/scene-wide-map.webp';
import scene from '../../assets/footer/scene-wide.webp';
import srustiLogo from '../../assets/srusti-brand-light.webp';
import { ACADEMY_MAP_URL, DEFAULT_VENUE } from '../../lib/academy';
import { registrationDeadlinePassed, type CampusEvent } from '../../lib/defaultEvents';
import { CONTACT_EMAIL, ORGANIZERS, WHATSAPP_GROUP_URL } from '../../lib/eventInfo';
import { loadNightFonts } from '../../lib/nightFonts';
import { spaLinkProps, type AppRoute } from '../Navbar';
import { academySocials, newTab, NewTabNote, PhotoCredits } from './common';
import type { DuskWater, Still } from './duskWater';
import '../../styles/dusk-footer.css';

interface DuskFooterProps {
  events: CampusEvent[];
  isHome: boolean;
  /** Without the picture, under the registration form. */
  compact?: boolean;
  onNavigate: (next: AppRoute) => void;
}

const STILL: Still = { map: sceneMap, moon: [0.688, 0.279], waterTop: 0.84, temple: 0.43 };

function Wheel() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="2.6" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => <path key={angle} d="M12 12V3" transform={`rotate(${angle} 12 12)`} />)}
    </svg>
  );
}

export function DuskFooter({ events, isHome, compact, onNavigate }: DuskFooterProps) {
  const [floated, setFloated] = useState(0);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [moving, setMoving] = useState(false);
  const footer = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const picture = useRef<HTMLImageElement>(null);
  const water = useRef<DuskWater | null>(null);

  // Fonts and the animation are fetched only as the footer comes near. The still picture is enough on its own.
  useEffect(() => {
    const root = footer.current;
    if (!root) return;
    let cancelled = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      loadNightFonts();
      const surface = canvas.current, img = picture.current;
      // Phones and reduced motion keep the still picture.
      if (!surface || !img || window.matchMedia('(prefers-reduced-motion: reduce), (max-width: 640px)').matches) return;
      void import('./duskWater').then(async ({ mountWater }) => {
        if (cancelled) return;
        const mounted = await mountWater(surface, img, () => STILL, () => false);
        if (cancelled) return mounted.destroy();
        water.current = mounted;
        setMoving(true);
      }).catch(() => {
        // Without WebGL the still picture behind the canvas stays as it is.
      });
    }, { rootMargin: '400px 0px' });
    observer.observe(root);
    return () => {
      cancelled = true;
      observer.disconnect();
      water.current?.destroy();
      water.current = null;
    };
  }, []);

  const floatLamp = (at?: { x: number; y: number }) => {
    if (water.current?.float(at)) setFloated((n) => n + 1);
  };

  // Anchor links work in place on the home page; elsewhere the app routes home and scrolls to the section.
  const section = (id: string, label: string) => (
    <li>
      <a href={`/#${id}`} onClick={(e: MouseEvent) => {
        if (isHome) return;
        e.preventDefault();
        onNavigate({ page: 'home', hash: id });
      }}>{label}</a>
    </li>
  );

  const registrationOpen = events.some((e) => e.isOpen && !e.registrationFull && !registrationDeadlinePassed(e));
  const statementsOpen = !events.some((e) => e.statementLocked);
  const convener = ORGANIZERS[0];
  const year = new Date().getFullYear();

  return (
    <footer ref={footer} className="dusk no-print">
      <div className="dusk-stage">
        {!compact && (
          <div className="dusk-art">
            <div className="dusk-scene">
              <img ref={picture} src={scene} width={2880} height={1200} loading="lazy" decoding="async"
                alt="A moonlit river with a lamp-lit temple inspired by Tara Tarini, palm trees and boats" />
              {/* Decorative: the button does the same thing for keyboard and screen reader users. */}
              <canvas ref={canvas} aria-hidden="true" onClick={(e) => floatLamp({ x: e.clientX, y: e.clientY })} />
            </div>
            {moving && <button type="button" className="dusk-float" onClick={() => floatLamp()}>Float a lamp</button>}
            <span className="sr-only" role="status">
              {floated ? `You have floated ${floated} ${floated === 1 ? 'lamp' : 'lamps'}` : ''}
            </span>
          </div>
        )}
        <div className="dusk-wrap dusk-main">
          <div className="dusk-brand">
            <a className="dusk-mark" {...spaLinkProps({ page: 'home' }, onNavigate)}><Wheel />TechHack 3.0</a>
            <p className="dusk-odia" lang="or">ବିରାସତ<span className="sr-only" lang="en"> (Virasat, heritage)</span></p>
            <address>{DEFAULT_VENUE}, Chandaka Industrial Estate, Bhubaneswar 751024</address>
          </div>

          <nav className="dusk-nav" aria-label="Footer">
            <h2>Quick links</h2>
            <ul className="dusk-links">
              {section('tracks', registrationOpen ? 'Register your team' : 'Problem tracks')}
              <li><a {...spaLinkProps({ page: 'track' }, onNavigate)}>Track status</a></li>
              {section('journey', 'Timeline')}
              {section('guidelines', 'Guidelines')}
              {section('faq', 'FAQ')}
              <li><a {...spaLinkProps({ page: 'team' }, onNavigate)}>Coordinators</a></li>
              <li><a {...spaLinkProps({ page: 'legacy' }, onNavigate)}>Lineage</a></li>
              <li><a href={ACADEMY_MAP_URL} {...newTab}>Venue map<NewTabNote /></a></li>
              {statementsOpen && (
                <li><a href="/docs/srusti-techhack-3-problem-statements.pdf" {...newTab}>Statements (PDF)<NewTabNote /></a></li>
              )}
            </ul>
          </nav>

          <div className="dusk-contact">
            <h2>Contact</h2>
            <ul>
              <li className="dusk-name">{convener.name}, Convener</li>
              <li><a href={`tel:+91${convener.phone}`}>{convener.phone}</a></li>
              <li><a href={WHATSAPP_GROUP_URL} {...newTab}>WhatsApp group<NewTabNote /></a></li>
              <li className="dusk-mail"><a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></li>
            </ul>
          </div>

        </div>

        <div className="dusk-wrap dusk-end">
          <div className="dusk-partners">
            <img className="dusk-srusti" src={srustiLogo} width={408} height={87} alt="Srusti Academy of Management and Technology (Autonomous)" loading="lazy" />
            <span aria-hidden="true">×</span>
            <img className="dusk-esspl" src={essplLogo} width={384} height={74} alt="ESSPL" loading="lazy" />
          </div>
          <p>© {year} Srusti Academy of Management and Technology</p>
          <div className="dusk-tools">
            <ul className="dusk-socials" aria-label="Follow Srusti">
              {academySocials.map(({ name, href, icon: Icon }) => (
                <li key={name}><a href={href} {...newTab} aria-label={`${name} (opens in a new tab)`}><Icon /></a></li>
              ))}
            </ul>
            <button type="button" aria-expanded={creditsOpen} aria-controls="photo-credits" onClick={() => setCreditsOpen((o) => !o)}>Photo credits</button>
            <a {...spaLinkProps({ page: 'admin' }, onNavigate)}>Staff portal</a>
          </div>
        </div>
      </div>

      <div className="dusk-wrap dusk-credits">
        <PhotoCredits open={creditsOpen} />
      </div>
    </footer>
  );
}
