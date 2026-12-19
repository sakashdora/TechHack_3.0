import { ArrowLeft, ArrowRight, Pause, Play } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../lib/motion';
import { commonsThumb, photoByFile } from '../../lib/odishaPhotos';

const SLIDES = [
  { photo: photoByFile('Stone wheel'), title: 'Konark Sun Temple', text: 'Its carved stone chariot wheels double as sundials — 13th-century engineering in stone.' },
  { photo: photoByFile('Lingaraj'), title: 'Kalinga architecture', text: 'Curved rekha deula towers that still define the skyline of Bhubaneswar.' },
  { photo: photoByFile('Gotipua'), title: 'Gotipua', text: 'A centuries-old dance tradition, and one of the roots of Odissi.' },
  { photo: photoByFile('Raghurajpur'), title: 'Pattachitra', text: 'Raghurajpur painters keep a cloth-painting tradition alive, one brushstroke at a time.' },
  { photo: photoByFile('Rath Yatra Puri'), title: 'Rath Yatra', text: 'Giant chariots roll down Puri’s Grand Road in one of the world’s great festivals.' },
  { photo: photoByFile('SandSculpture'), title: 'Sand art at Puri', text: 'Heritage reimagined on the beach — art that the next tide takes away.' },
  { photo: photoByFile('Udayagiri'), title: 'Udayagiri caves', text: 'Rock-cut chambers near Bhubaneswar, carved more than two thousand years ago.' },
].map((s) => ({ ...s, image: commonsThumb(s.photo, 960), fallback: s.photo.fallback }));

const AUTOPLAY_MS = 4800;

/** Scroll-snap gallery: swipe / drag on touch, buttons and dots everywhere, autoplay that pauses on interaction. */
export function HeritageCarousel() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [userStopped, setUserStopped] = useState(() => prefersReducedMotion());
  const wrapRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const running = inView && !paused && !hovering && !userStopped;

  useEffect(() => {
    const carousel = wrapRef.current;
    if (!carousel || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.intersectionRatio >= 0.3), { threshold: 0.3 });
    observer.observe(carousel);
    return () => observer.disconnect();
  }, []);

  const goTo = useCallback((index: number) => {
    const track = trackRef.current;
    if (!track) return;
    const n = SLIDES.length;
    const next = ((index % n) + n) % n;
    const slide = track.children[next] as HTMLElement | undefined;
    if (!slide) return;
    track.scrollTo({ left: slide.offsetLeft - track.offsetLeft - parseFloat(getComputedStyle(track).paddingLeft || '0'), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, []);

  // Track which slide is nearest the start edge.
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const pad = parseFloat(getComputedStyle(track).paddingLeft || '0');
        let best = 0;
        let bestDist = Infinity;
        Array.from(track.children).forEach((child, i) => {
          const dist = Math.abs((child as HTMLElement).offsetLeft - track.offsetLeft - pad - track.scrollLeft);
          if (dist < bestDist) {
            bestDist = dist;
            best = i;
          }
        });
        if (track.scrollLeft >= track.scrollWidth - track.clientWidth - 2) best = SLIDES.length - 1;
        setActive(best);
      });
    };
    track.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      track.removeEventListener('scroll', onScroll);
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => goTo(active + 1), AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [running, active, goTo]);

  return (
    <div
      className="carousel"
      ref={wrapRef}
      data-running={running}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHovering(true)}
      onPointerLeave={() => setHovering(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setPaused(false)}
      role="region"
      aria-roledescription="carousel"
      aria-label="Heritage gallery"
    >
      <div
        className="carousel-track"
        ref={trackRef}
        tabIndex={0}
        aria-live={running ? 'off' : 'polite'}
        onPointerDown={(event) => {
          if (event.pointerType !== 'mouse') setUserStopped(true);
        }}
      >
        {SLIDES.map((slide, i) => (
          <figure
            key={slide.title}
            className="carousel-slide"
            data-active={i === active}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${SLIDES.length}: ${slide.title}`}
          >
            <img
              src={slide.image}
              alt={slide.photo.alt}
              loading="lazy"
              draggable={false}
              onError={(e) => {
                const el = e.currentTarget;
                if (el.dataset.fb !== '1') {
                  el.dataset.fb = '1';
                  el.src = slide.fallback;
                }
              }}
            />
            <figcaption>
              <span className="carousel-n">{String(i + 1).padStart(2, '0')}</span>
              <strong>{slide.title}</strong>
              <span className="carousel-text">{slide.text}</span>
            </figcaption>
          </figure>
        ))}
      </div>

      <div className="carousel-controls">
        <div className="carousel-dots">
          {SLIDES.map((slide, i) => (
            <button
              key={slide.title}
              type="button"
              aria-label={`Go to slide ${i + 1}: ${slide.title}`}
              aria-current={i === active}
              onClick={() => goTo(i)}
            >
              {i === active && <span key={`${active}-${running}`} className="carousel-dot-fill" />}
            </button>
          ))}
        </div>
        <div className="carousel-buttons">
          <button
            type="button"
            onClick={() => setUserStopped((v) => !v)}
            aria-label={userStopped ? 'Play gallery' : 'Pause gallery'}
          >
            {userStopped ? <Play size={17} aria-hidden="true" /> : <Pause size={17} aria-hidden="true" />}
          </button>
          <button type="button" onClick={() => goTo(active - 1)} aria-label="Previous slide">
            <ArrowLeft size={18} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => goTo(active + 1)} aria-label="Next slide">
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
