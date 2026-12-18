interface KonarkWheelProps {
  className?: string;
  /** Draws the spokes in sequence (used by the loader). */
  draw?: boolean;
}

const MAJOR = Array.from({ length: 8 }, (_, i) => i * 45);
const MINOR = Array.from({ length: 8 }, (_, i) => i * 45 + 22.5);
const BEADS = Array.from({ length: 48 }, (_, i) => i * 7.5);

/**
 * Stylised Konark Sun Temple chariot wheel — eight major and eight minor spokes.
 * The real wheels are sundials, which is why the site uses it as its "time" motif.
 */
export function KonarkWheel({ className, draw = false }: KonarkWheelProps) {
  return (
    <svg
      viewBox="-110 -110 220 220"
      className={`konark-wheel${draw ? ' konark-wheel--draw' : ''}${className ? ` ${className}` : ''}`}
      aria-hidden="true"
      focusable="false"
    >
      <circle r="104" className="kw-rim" />
      <circle r="92" className="kw-rim kw-rim--inner" />
      {BEADS.map((deg) => (
        <circle key={deg} r="2.1" cx="0" cy="-98" transform={`rotate(${deg})`} className="kw-bead" />
      ))}
      {MAJOR.map((deg, i) => (
        <g key={`M${deg}`} transform={`rotate(${deg})`} style={{ ['--i' as string]: i }}>
          <path d="M-7 -20 L-5.5 -88 L5.5 -88 L7 -20 Z" className="kw-spoke" />
          <circle cy="-56" r="9" className="kw-medallion" />
          <circle cy="-56" r="4" className="kw-medallion-core" />
        </g>
      ))}
      {MINOR.map((deg, i) => (
        <g key={`m${deg}`} transform={`rotate(${deg})`} style={{ ['--i' as string]: i + 8 }}>
          <path d="M-1.8 -22 L-1.4 -88 L1.4 -88 L1.8 -22 Z" className="kw-spoke kw-spoke--minor" />
          <circle cy="-70" r="3" className="kw-bead" />
        </g>
      ))}
      <circle r="22" className="kw-hub" />
      <circle r="12" className="kw-hub-ring" />
      <circle r="4" className="kw-axle" />
    </svg>
  );
}
