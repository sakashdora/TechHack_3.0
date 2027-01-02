/* Drawings for the prize section. All decoration, so all hidden from screen readers. */

const LEAF = 'M0 0C5-8 15-8 21 0C15 8 5 8 0 0Z';

/** A curved stem with leaves on both sides. Angles are in SVG degrees: 90 is the bottom, 180 the left. */
function laurel(cx: number, cy: number, radius: number, from: number, to: number, count: number, leafSize = 1) {
  const point = (angle: number) => [cx + radius * Math.cos(angle * Math.PI / 180), cy + radius * Math.sin(angle * Math.PI / 180)];
  const [x1, y1] = point(from);
  const [x2, y2] = point(to);
  const leaves = Array.from({ length: count }, (_, i) => {
    const angle = from + ((to - from) * (i + 0.5)) / count;
    const [x, y] = point(angle);
    const size = leafSize * (1 - (i / count) * 0.4);
    return [-38, 38].map((lean) => `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(angle + 90 + lean).toFixed(1)}) scale(${size.toFixed(2)})`);
  }).flat();
  return { stem: `M${x1} ${y1}A${radius} ${radius} 0 0 1 ${x2} ${y2}`, leaves };
}

const CROWN_LAUREL = laurel(160, 78, 82, 112, 232, 7);
const RANK_LAUREL = laurel(40, 20, 27, 100, 245, 6, 0.55);

function Branch({ shape, colour, mirror }: { shape: ReturnType<typeof laurel>; colour: string; mirror?: number }) {
  return (
    <g transform={mirror ? `matrix(-1 0 0 1 ${mirror} 0)` : undefined} fill={colour}>
      <path d={shape.stem} fill="none" stroke={colour} strokeWidth="2" />
      {shape.leaves.map((transform) => <path d={LEAF} transform={transform} key={transform} />)}
    </g>
  );
}

const CONFETTI = [
  [22, 44, 24], [48, 96, -32], [12, 118, 50], [66, 20, -18], [82, 134, 14],
  [292, 38, -40], [276, 98, 28], [308, 122, -12], [252, 16, 36], [238, 132, -26],
];

/** The gold cup with its wreath, confetti and light, above first prize. */
export function PrizeCrown() {
  return (
    <svg className="prize-crown" viewBox="0 0 320 160" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="prize-gold" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#9a6710" />
          <stop offset=".32" stopColor="#ffd873" />
          <stop offset=".46" stopColor="#fff4c4" />
          <stop offset=".66" stopColor="#f5b82e" />
          <stop offset="1" stopColor="#8a5a0c" />
        </linearGradient>
        <radialGradient id="prize-halo">
          <stop offset="0" stopColor="#ffe49a" stopOpacity=".55" />
          <stop offset="1" stopColor="#ffe49a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="160" cy="84" rx="118" ry="80" fill="url(#prize-halo)" />
      {CONFETTI.map(([x, y, turn]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="9" height="6" rx="1" fill="url(#prize-gold)" transform={`rotate(${turn} ${x} ${y})`} />
      ))}
      <Branch shape={CROWN_LAUREL} colour="#d9a434" />
      <Branch shape={CROWN_LAUREL} colour="#d9a434" mirror={320} />
      <g transform="translate(100 12) scale(1.2)" fill="url(#prize-gold)">
        <path d="M31 20H17c-6 0-8 7-5 15 4 11 14 19 27 22l3-7c-10-3-18-9-21-17-2-5-1-6 2-6h10zM69 20h14c6 0 8 7 5 15-4 11-14 19-27 22l-3-7c10-3 18-9 21-17 2-5 1-6-2-6H67z" />
        <path d="M27 12h46v24c0 21-9 35-23 39-14-4-23-18-23-39z" />
        <rect x="23" y="7" width="54" height="9" rx="4" />
        <path d="M44 74h12l-3 18h-6z" />
        <ellipse cx="50" cy="93" rx="11" ry="4.5" />
        <path d="M33 111c2-11 8-16 17-16s15 5 17 16z" />
        <rect x="28" y="110" width="44" height="10" rx="2" />
        <path d="M34 18v17c0 15 5 26 12 31-5-11-6-23-6-48z" fill="#fff" opacity=".45" />
      </g>
    </svg>
  );
}

/** The silver or bronze medal with a star. */
export function PrizeMedal({ metal }: { metal: 'silver' | 'bronze' }) {
  const [light, mid, dark] = metal === 'silver' ? ['#f4f9ff', '#b9c9dd', '#6f829c'] : ['#ffdcae', '#d8925a', '#8a4f24'];
  const id = `prize-${metal}`;
  return (
    <svg className="prize-medal" viewBox="0 0 56 60" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset=".55" stopColor={mid} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
      </defs>
      <path d="M14 2h9l3 14-12 6zM42 2h-9l-3 14 12 6z" fill={dark} />
      <circle cx="28" cy="34" r="24" fill={`url(#${id})`} />
      <circle cx="28" cy="34" r="18" fill="none" stroke={dark} strokeWidth="1.5" />
      <path d="m28 22 3.5 7.4 8 1-5.9 5.6 1.5 8-7.1-3.9-7.1 3.9 1.5-8-5.9-5.6 8-1z" fill="#14243d" />
    </svg>
  );
}

/** The rank number, framed by leaves for first prize and by rules for the rest. */
export function PrizeRank({ rank }: { rank: number }) {
  return (
    <div className="prize-rank" aria-hidden="true">
      {rank === 1 ? (
        <svg viewBox="0 0 40 52" focusable="false"><Branch shape={RANK_LAUREL} colour="#37c99a" /></svg>
      ) : <i />}
      <b>{rank}</b>
      {rank === 1 ? (
        <svg viewBox="0 0 40 52" focusable="false"><Branch shape={RANK_LAUREL} colour="#37c99a" mirror={40} /></svg>
      ) : <i />}
    </div>
  );
}

const ribbon = (line: (i: number) => string) => Array.from({ length: 18 }, (_, i) => <path d={line(i)} key={i} />);

/** Flowing lines, dot grids and glass tiles behind the podium. */
export function PrizeBackdrop() {
  return (
    <div className="prize-backdrop" aria-hidden="true">
      <svg className="prize-wave prize-wave--left" viewBox="0 0 400 600" preserveAspectRatio="none" focusable="false">
        <defs>
          <linearGradient id="prize-wave-left" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#0084f4" />
            <stop offset=".55" stopColor="#00bfcb" />
            <stop offset="1" stopColor="#00e9a5" />
          </linearGradient>
        </defs>
        <g fill="none" stroke="url(#prize-wave-left)">
          {ribbon((i) => `M0 ${40 + i * 13}C${190 - i * 7} ${120 + i * 9} ${30 + i * 9} ${330 + i * 7} ${250 + i * 8} ${600 - i * 5}`)}
        </g>
      </svg>
      <svg className="prize-wave prize-wave--right" viewBox="0 0 400 600" preserveAspectRatio="none" focusable="false">
        <defs>
          <linearGradient id="prize-wave-right" x1="1" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#00e9a5" />
            <stop offset=".5" stopColor="#00bfcb" />
            <stop offset="1" stopColor="#0084f4" />
          </linearGradient>
        </defs>
        <g fill="none" stroke="url(#prize-wave-right)">
          {ribbon((i) => `M${400 - i * 2} ${i * 11}C${250 - i * 9} ${30 + i * 16} ${400 - i * 6} ${260 + i * 9} ${130 + i * 7} ${470 + i * 6}`)}
        </g>
      </svg>
      <span className="prize-dots prize-dots--left" />
      <span className="prize-dots prize-dots--right" />
      <span className="prize-tile prize-tile--1" />
      <span className="prize-tile prize-tile--2" />
      <span className="prize-tile prize-tile--3" />
    </div>
  );
}
