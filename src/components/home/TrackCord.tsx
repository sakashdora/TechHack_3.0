import { useLayoutEffect, useRef, useState } from 'react';
import { useInView } from '../../lib/motion';

interface Run {
  width: number;
  height: number;
  /** Where the hero's cord crosses into this section. */
  from: number;
  /** Middle of each jack. */
  jacks: number[];
  /** Foot of the heading, when the cord has to go round it; otherwise 0. */
  clear: number;
}

/** Every path is one line and two curves, so the browser can move the cord from one jack to the other. */
function cordPath({ from, height, clear }: Run, to: number) {
  const end = height - 34;
  if (clear) {
    const turn = clear + (end - clear) * 0.1;
    const mid = (from + to) / 2;
    const y = (turn + end) / 2 - 8;
    return `M${from} 0L${from} ${turn}C${from} ${y} ${from + 8} ${y} ${mid} ${y}C${to} ${y} ${to} ${y} ${to} ${end}`;
  }
  const side = to - from > 120 ? -1 : 1;
  const reach = Math.min(170, height * 0.75);
  return `M${from} 0L${from} 6C${from} ${end * 0.5} ${to + side * reach} ${end * 0.08} ${to + side * reach} ${end * 0.52}C${to + side * reach} ${end * 0.92} ${to} ${end * 0.6} ${to} ${end}`;
}

/** The hero lion's headphone cord comes down into this section and plugs into the chosen statement. */
export function TrackCord({ chosen, count }: { chosen: number; count: number }) {
  const svg = useRef<SVGSVGElement>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.3 });

  useLayoutEffect(() => {
    const section = svg.current?.closest('section');
    if (!section) return;
    const measure = () => {
      const box = section.getBoundingClientRect();
      const tabs = section.querySelector('[role="tablist"]');
      const head = section.querySelector('header');
      if (!tabs || !head) return;
      const top = tabs.getBoundingClientRect().top - box.top;
      const cord = [...document.querySelectorAll('.hero-cord')].map((el) => el.getBoundingClientRect()).find((r) => r.width > 0);
      const narrow = window.matchMedia('(max-width: 899px)').matches;
      const from = cord ? cord.left - box.left + cord.width * (narrow ? 0.05 : 0.6) : box.width * 0.4;
      const text = [...head.querySelectorAll('h2, p, a')].map((el) => el.getBoundingClientRect());
      const right = Math.max(...text.map((r) => r.right)) - box.left;
      const bottom = Math.max(...text.map((r) => r.bottom)) - box.top;
      const jacks = [...tabs.querySelectorAll('.tracks-jack')].map((el) => {
        const r = el.getBoundingClientRect();
        return r.left - box.left + r.width / 2;
      });
      setRun({ width: box.width, height: top, from, jacks, clear: narrow || from < right + 10 ? bottom : 0 });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(section);
    void document.fonts?.ready.then(measure);
    return () => observer.disconnect();
  }, [count]);

  const to = run?.jacks[chosen];
  return (
    <div className="tracks-cord" ref={ref} data-in={inView} aria-hidden="true">
      <svg ref={svg} width={run?.width} height={run?.height}>
        {run && to !== undefined && (
          <>
            {/* The tip disappears into the jack. */}
            <clipPath id="tracks-plug-clip"><rect x={-30} y={-90} width={60} height={83} /></clipPath>
            <path className="tracks-wire" d={cordPath(run, to)} />
            <g className="tracks-plug" style={{ transform: `translate(${to}px, ${run.height}px)` }}>
              <g clipPath="url(#tracks-plug-clip)">
              {/* A new key replays the pull-out and push-in for every choice. */}
              <g key={chosen}>
                <path className="plug-tip" d="M-4 -12H4V8L0 13L-4 8Z" />
                <rect className="plug-collar" x={-10} y={-17} width={20} height={9} rx={2} />
                <path className="plug-grip" d="M-6 -58H6L12 -44V-17H-12V-44Z" />
                <path className="plug-ridges" d="M-6 -37H6M-6 -31H6M-6 -25H6" />
              </g>
              </g>
            </g>
          </>
        )}
      </svg>
    </div>
  );
}
