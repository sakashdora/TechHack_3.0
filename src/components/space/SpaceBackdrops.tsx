import { useEffect, useRef } from 'react';
import cosmicHero from '../../assets/virasat-cosmic-hero.webp';
import cosmicHeroSmall from '../../assets/virasat-cosmic-hero-800.webp';
import { useReducedMotion } from '../../lib/motion';
import { artGeometry, mountLight, mountSky, type SceneHandle } from './spaceScene';

/** Runs the scenes returned by `mount`. Nothing is mounted for reduced motion. */
function useScenes(mount: () => SceneHandle[]) {
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    const scenes = mount();
    return () => scenes.forEach((scene) => scene.destroy());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);
  return reduced;
}

/** The Virasat artwork with live light on it and stars in front of it. */
export function CosmicHeroBackdrop() {
  const scene = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const light = useRef<HTMLCanvasElement>(null);
  const sky = useRef<HTMLCanvasElement>(null);
  const reduced = useScenes(() => {
    const img = image.current!;
    return [
      mountLight(light.current!, img, scene.current!.closest('section')!),
      mountSky(sky.current!, () => {
        const art = artGeometry(img);
        const top = scene.current!.parentElement!.offsetTop;
        return { x: art.x, y: art.y + top, avoid: { ...art.figure, y: art.figure.y + top } };
      }),
    ];
  });

  return (
    <>
      <div className="landing-hero-art">
        <div className="hero-scene" ref={scene}>
          <picture>
            <source media="(max-width: 740px)" srcSet={cosmicHeroSmall} />
            <img ref={image} src={cosmicHero} srcSet={`${cosmicHeroSmall} 800w, ${cosmicHero} 1600w`}
              sizes="100vw" alt="" width={1600} height={900} fetchPriority="high" />
          </picture>
          {!reduced && <canvas ref={light} className="hero-light" aria-hidden="true" />}
        </div>
      </div>
      {!reduced && <canvas ref={sky} className="space-sky" aria-hidden="true" />}
    </>
  );
}

/** Stars alone, for dark sections without artwork. */
export function StarBackdrop() {
  const sky = useRef<HTMLCanvasElement>(null);
  const reduced = useScenes(() => [mountSky(sky.current!, (w, h) => ({ x: w / 2, y: h * 0.3 }))]);
  return reduced ? null : <canvas ref={sky} className="space-sky" aria-hidden="true" />;
}
