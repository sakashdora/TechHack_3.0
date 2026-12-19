import { useEffect, useRef } from 'react';
import konarkSunWheel from '../../assets/konark-sun-wheel.webp';

export function HeroWheel() {
  const mount = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = mount.current;
    if (!container) return;

    let cancelled = false;
    let dispose: (() => void) | undefined;
    void import('./renderHeroWheel').then(({ renderHeroWheel }) => {
      if (!cancelled) dispose = renderHeroWheel(container);
    }).catch((error: unknown) => {
      if (!cancelled) console.warn('Unable to load the Konark hero wheel.', error);
    });

    return () => {
      cancelled = true;
      dispose?.();
    };
  }, []);

  return (
    <div ref={mount} className="hero-wheel-model">
      <img className="hero-wheel-preview" src={konarkSunWheel} width={960} height={960} alt="" />
    </div>
  );
}
