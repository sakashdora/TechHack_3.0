import { useEffect, useRef, useState, type MouseEvent } from 'react';
import essplMark from '../../assets/footer/esspl-mono.webp';
import sceneTallMap from '../../assets/footer/scene-tall-map.webp';
import sceneTall from '../../assets/footer/scene-tall.webp';
import sceneWideMap from '../../assets/footer/scene-wide-map.webp';
import sceneWide from '../../assets/footer/scene-wide.webp';
import shieldMark from '../../assets/footer/srusti-shield-mono.webp';
import { ACADEMY_MAP_URL, DEFAULT_VENUE } from '../../lib/academy';
import { registrationDeadlinePassed, type CampusEvent } from '../../lib/defaultEvents';
import { CONTACT_EMAIL, ORGANIZERS, WHATSAPP_GROUP_URL } from '../../lib/eventInfo';
import { loadNightFonts } from '../../lib/nightFonts';
import { spaLinkProps, type AppRoute } from '../Navbar';
import { newTab, NewTabNote, PhotoCredits } from './common';
import type { DuskWater, Still } from './duskWater';
import '../../styles/dusk-footer.css';

interface DuskFooterProps {
  events: CampusEvent[];
  isHome: boolean;
  onNavigate: (next: AppRoute) => void;
}

// The still is composed twice: wide, and tall for phones. The same query picks the picture in CSS.
const TALL = '(max-width: 600px)';
const WIDE_STILL: Still = { map: sceneWideMap, moon: [0.688, 0.279], waterTop: 0.84, temple: 0.43 };
const TALL_STILL: Still = { map: sceneTallMap, moon: [0.687, 0.286], waterTop: 0.76, temple: 0.55 };

function Wheel() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="2.6" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => <path key={angle} d="M12 12V3" transform={`rotate(${angle} 12 12)`} />)}
    </svg>
  );
}

export function DuskFooter({ events, isHome, onNavigate }: DuskFooterProps) {
  const [paused, setPaused] = useState(false);
  const [floated, setFloated] = useState(0);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [moving, setMoving] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const picture = useRef<HTMLImageElement>(null);
  const water = useRef<DuskWater | null>(null);
  const stopped = useRef(paused);
  stopped.current = paused;

  // Fonts and the animation are fetched only as the footer comes near. The still picture is enough on its own.
  useEffect(() => {
    const surface = canvas.current, img = picture.current;
    if (!surface || !img) return;
    let cancelled = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      loadNightFonts();
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      void import('./duskWater').then(async ({ mountWater }) => {
        if (cancelled) return;
        const mounted = await mountWater(surface, img, () => (window.matchMedia(TALL).matches ? TALL_STILL : WIDE_STILL), () => stopped.current);
        if (cancelled) return mounted.destroy();
        water.current = mounted;
        setMoving(true);
      }).catch(() => {
        // Without WebGL the still picture behind the canvas stays as it is.
      });
    }, { rootMargin: '400px 0px' });
    observer.observe(img);
    return () => {
      cancelled = true;
      observer.disconnect();
      water.current?.destroy();
      water.current = null;
    };
  }, []);

  useEffect(() => {
    water.current?.refresh();
  }, [paused]);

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
    <footer className="dusk no-print">
      <div className="dusk-wrap dusk-cols">
        <div className="dusk-brand">
          <a className="dusk-mark" {...spaLinkProps({ page: 'home' }, onNavigate)}><Wheel />TechHack 3.0</a>
          <p className="dusk-odia" lang="or">ବିରାସତ<span className="sr-only" lang="en"> (Virasat, heritage)</span></p>
          <address>{DEFAULT_VENUE}, Chandaka Industrial Estate, Bhubaneswar 751024</address>
        </div>

        <nav aria-label="Take part">
          <h2>Take part</h2>
          <ul>
            {registrationOpen && section('tracks', 'Register your team')}
            <li><a {...spaLinkProps({ page: 'track' }, onNavigate)}>Track status</a></li>
            {section('tracks', 'Problem tracks')}
            {statementsOpen && (
              <li><a href="/docs/srusti-techhack-3-problem-statements.pdf" {...newTab}>Problem statements (PDF)<NewTabNote /></a></li>
            )}
            {section('guidelines', 'Guidelines')}
            {section('faq', 'FAQ')}
          </ul>
        </nav>

        <nav aria-label="The event">
          <h2>The event</h2>
          <ul>
            {section('journey', 'Voyage and schedule')}
            <li><a href={ACADEMY_MAP_URL} {...newTab}>Venue map<NewTabNote /></a></li>
            <li><a href="/pre-event-workshop.ics" download title="Add the workshop to your calendar">Pre-event workshop</a></li>
            <li><button type="button" aria-expanded={creditsOpen} aria-controls="photo-credits" onClick={() => setCreditsOpen((o) => !o)}>Photo credits</button></li>
          </ul>
        </nav>

        <nav aria-label="People">
          <h2>People</h2>
          <ul>
            <li><a {...spaLinkProps({ page: 'team' }, onNavigate)}>The Guild</a></li>
            <li><a {...spaLinkProps({ page: 'legacy' }, onNavigate)}>Lineage</a></li>
            <li><a {...spaLinkProps({ page: 'admin' }, onNavigate)}>Staff portal</a></li>
          </ul>
        </nav>

        <div>
          <h2>Contact</h2>
          <ul>
            <li><span className="dusk-name">{convener.name}, Convener</span></li>
            <li><a href={`tel:+91${convener.phone}`}>{convener.phone}</a></li>
            <li><a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></li>
            <li><a href={WHATSAPP_GROUP_URL} {...newTab}>WhatsApp group<NewTabNote /></a></li>
          </ul>
        </div>
      </div>

      <div className="dusk-wrap dusk-credits">
        <PhotoCredits open={creditsOpen} />
      </div>

      <div className="dusk-scene">
        <picture>
          <source media={TALL} srcSet={sceneTall} />
          <img ref={picture} src={sceneWide} width={2880} height={1200} loading="lazy" decoding="async"
            alt="A moonlit river with a lamp-lit temple inspired by Tara Tarini, palm trees and boats" />
        </picture>
        {/* Decorative: the button does the same thing for keyboard and screen reader users. */}
        <canvas ref={canvas} aria-hidden="true" onClick={(e) => floatLamp({ x: e.clientX, y: e.clientY })} />

        {moving && <button type="button" className="dusk-float" onClick={() => floatLamp()}>Float a lamp</button>}
        <span className="sr-only" role="status">
          {floated ? `You have floated ${floated} ${floated === 1 ? 'lamp' : 'lamps'}` : ''}
        </span>

        <div className="dusk-wrap dusk-end">
          <div className="dusk-partners">
            <img className="dusk-shield" src={shieldMark} width={107} height={112} alt="" loading="lazy" />
            <span className="dusk-academy">Srusti Academy</span>
            <span aria-hidden="true">×</span>
            <img className="dusk-esspl" src={essplMark} width={384} height={74} alt="ESSPL" loading="lazy" />
          </div>
          <p>© {year} Srusti Academy of Management and Technology</p>
          <div className="dusk-tools">
            {moving && (
              <button type="button" className="dusk-pause" aria-label={paused ? 'Play animation' : 'Pause animation'} title={paused ? 'Play animation' : 'Pause animation'} onClick={() => setPaused((p) => !p)}>
                <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                  {paused ? <path d="M4 2.5v11l9-5.500z" /> : <path d="M3.500 2.500h3v11h-3zM9.500 2.500h3v11h-3z" />}
                </svg>
              </button>
            )}
            <a {...spaLinkProps({ page: 'admin' }, onNavigate)}>Staff portal</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
