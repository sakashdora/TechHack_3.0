import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { CoverCarousel } from '../ui/CoverCarousel';

const files = import.meta.glob('../../assets/techhack-2/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', {
  eager: true, query: '?url', import: 'default',
}) as Record<string, string>;

function caption(path: string) {
  const words = path.split('/').pop()!.replace(/\.\w+$/, '').replace(/^\d+[-_ ]*/, '').replace(/[-_]+/g, ' ').trim();
  return words ? words[0].toUpperCase() + words.slice(1) : 'TechHack 2.0';
}

const PHOTOS = Object.entries(files)
  .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
  .map(([path, src]) => ({ src, title: caption(path) }));

export const HAS_GALLERY = PHOTOS.length > 0;

const LABEL = 'TechHack 2.0 photos';
/** Same white as .landing-past: the lens glow adds light, so only pure white hides its edges. */
const BACKGROUND = '#ffffff';

// three.js and gsap are only fetched when a visitor gets close to the gallery.
const loadGlass = () => import('../ui/liquid-glass-carousel');
const LiquidGlassCarousel = lazy(() => loadGlass().then((module) => ({ default: module.LiquidGlassCarousel })));

/** A gallery that cannot load must not take the page down with it. */
class GalleryBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export function PastGallery() {
  const stage = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    if (!stage.current) return;
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      loadGlass().catch(() => { /* the boundary shows the plain carousel */ });
    }, { rootMargin: '900px 0px' });
    // The rise-and-grow intro starts when it can be watched.
    const inView = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      inView.disconnect();
      setSeen(true);
    }, { threshold: 0.25 });
    near.observe(stage.current);
    inView.observe(stage.current);
    return () => { near.disconnect(); inView.disconnect(); };
  }, []);

  if (!HAS_GALLERY) return null;
  const plain = <CoverCarousel label={LABEL} slides={PHOTOS} />;

  return (
    <section id="techhack-2" className="landing-past" aria-labelledby="past-heading">
      <div className="landing-shell past-head">
        <h2 id="past-heading" className="display">TechHack 2.0 in photos</h2>
        <p>The teams, the hall and the prizes from last time. Select a photo to open it.</p>
      </div>
      <div className="past-stage" ref={stage}>
        {seen && (
          <GalleryBoundary fallback={plain}>
            <Suspense fallback={null}>
              <LiquidGlassCarousel items={PHOTOS} label={LABEL} fallback={plain} background={BACKGROUND} panelHeight={360} />
            </Suspense>
          </GalleryBoundary>
        )}
      </div>
    </section>
  );
}
