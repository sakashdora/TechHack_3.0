import { KonarkWheel } from '../home/KonarkWheel';

interface MarqueeProps {
  items: string[];
  reverse?: boolean;
  variant?: 'outline' | 'solid' | 'ghost';
  speed?: number;
  className?: string;
}

/** Endless decorative text band (two identical groups translated by -50%). Hidden from assistive tech. */
export function Marquee({ items, reverse = false, variant = 'outline', speed = 42, className }: MarqueeProps) {
  return (
    <div
      className={`marquee marquee--${variant}${reverse ? ' marquee--reverse' : ''}${className ? ` ${className}` : ''}`}
      style={{ ['--speed' as string]: `${speed}s` }}
      aria-hidden="true"
    >
      <div className="marquee-track">
        {[0, 1].map((group) => (
          <div className="marquee-group" key={group}>
            {items.map((item, i) => (
              <span className="marquee-item" key={`${group}-${i}`}>
                <span>{item}</span>
                <KonarkWheel className="marquee-wheel" />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
