import { ChevronLeft, ChevronRight, Phone } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import lion from '../../assets/journey/lion.webp';
import { HACKATHON_DATE_LABEL } from '../../lib/academy';
import { scrollToOffset } from '../../lib/smoothScroll';
import { LinkedInIcon } from '../footer/BrandIcons';
import { EVERYONE, nameLines, PASS_GROUPS, PASS_LABEL, type Person } from './people';

const LAST = EVERYONE.length - 1;
const TURN = 360 / EVERYONE.length;
/** Same condition as the circle in team.css. */
const RING_QUERY = '(min-height: 520px) and (prefers-reduced-motion: no-preference)';

function PassFace({ person }: { person: Person }) {
  const { name, role, kind, phone, linkedin, photo } = person;
  const { title, lines } = nameLines(name);
  return (
    <article className="pass-face" data-photo={photo ? true : undefined}>
      <span className="pass-sheen" aria-hidden="true" />
      <p className="pass-head"><span>TechHack 3.0</span> <span>{PASS_LABEL[kind]}</span></p>
      {photo && <img className="pass-photo" src={photo} alt="" loading="lazy" decoding="async" />}
      <h2 className="pass-name" aria-label={name} style={{ '--lines': lines.length, '--total': lines.join(' ').length } as CSSProperties}>
        {title && <small>{title}</small>}
        {/* Each line is set as wide as the pass allows, so a short name prints larger. */}
        {lines.map((line) => <span key={line} style={{ '--chars': line.length } as CSSProperties}>{line}</span>)}
      </h2>
      <div className="pass-foot">
        <p>{role}</p>
        {phone && <a href={`tel:+91${phone}`} aria-label={`Call ${name}, ${phone}`}><Phone aria-hidden="true" /> {phone}</a>}
        {linkedin && (
          <a href={linkedin} target="_blank" rel="noopener noreferrer" aria-label={`${name} on LinkedIn (opens in a new tab)`}>
            <LinkedInIcon /> LinkedIn
          </a>
        )}
      </div>
    </article>
  );
}

/**
 * Everyone's pass hangs from the lion's headphone cable, which runs in a circle around it. The section pins and scrolling
 * turns the circle one pass at a time. Reduced motion and very short windows get a plain wall of passes.
 */
export function OrganizerRing() {
  const pin = useRef<HTMLElement>(null);
  const circle = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);

  // Writes only to the parts that move, and hides passes behind the lion or off screen, so a scroll frame stays cheap.
  // React hears about it only when another pass comes to the front.
  useLayoutEffect(() => {
    const node = pin.current;
    const list = circle.current;
    if (!node || !list) return;
    const ring = window.matchMedia(RING_QUERY);
    const passes = Array.from(list.children, (item) => ({
      item: item as HTMLElement,
      pass: item.querySelector<HTMLElement>('.pass')!,
      face: item.querySelector<HTMLElement>('.pass-face')!,
      back: item.querySelector<HTMLElement>('.pass-back')!,
      sheen: item.querySelector<HTMLElement>('.pass-sheen')!,
    }));
    let frame = 0;
    let drawn = -1;

    const update = () => {
      frame = 0;
      if (!ring.matches) {
        drawn = -1;
        for (const { item, pass, face, back } of passes) {
          item.style.visibility = pass.style.transform = face.style.opacity = back.style.opacity = '';
        }
        return;
      }
      const travel = Math.max(1, node.offsetHeight - window.innerHeight);
      const raw = Math.min(1, Math.max(0, -node.getBoundingClientRect().top / travel)) * LAST;
      if (raw === drawn) return;
      drawn = raw;
      const swing = Math.sin(raw * Math.PI * 2);
      const turned = raw - swing * 0.13; // settles on each pass before moving to the next
      const reach = window.innerWidth < 900 ? 50 : 130;
      list.style.transform = `rotateY(${(-turned * TURN).toFixed(3)}deg)`;
      passes.forEach(({ item, pass, face, back, sheen }, i) => {
        const away = i - turned;
        const angle = Math.abs(((away * TURN + 540) % 360) - 180);
        const shown = angle <= reach;
        item.style.visibility = shown ? '' : 'hidden';
        if (!shown) return;
        // Passes sink into the night as they turn away.
        const light = (1 - (1 - Math.cos((angle * Math.PI) / 180)) * 0.6).toFixed(2);
        if (angle < 100) face.style.opacity = light;
        if (angle > 80) back.style.opacity = light;
        pass.style.transform = angle < 60 ? `rotateZ(${(swing * 2.2).toFixed(2)}deg)` : '';
        sheen.style.transform = `translateX(${(Math.max(-1, Math.min(1.3, away)) * 330).toFixed(1)}%) skewX(-16deg)`;
      });
      setActive(Math.round(raw));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    ring.addEventListener('change', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      ring.removeEventListener('change', onScroll);
    };
  }, []);

  const goTo = (index: number) => {
    const node = pin.current;
    // The plain wall is not pinned, so there is nothing to turn.
    if (!node || !window.matchMedia(RING_QUERY).matches) return;
    const to = Math.min(LAST, Math.max(0, index));
    const top = node.getBoundingClientRect().top + window.scrollY + (to / LAST) * (node.offsetHeight - window.innerHeight);
    scrollToOffset(top);
  };

  return (
      <section className="ring" ref={pin} style={{ '--n': EVERYONE.length } as CSSProperties} aria-labelledby="team-heading">
        <div className="ring-stage">
          <h1 id="team-heading"><span>Meet the</span> <span>organizers</span></h1>
          <div className="ring-view">
            <div className="ring-tilt">
              <img className="ring-lion" src={lion} width={476} height={480} alt="" />
              <ul className="ring-turn" ref={circle}>
                {EVERYONE.map((person, i) => (
                  <li
                    key={`${person.kind}-${person.name}`}
                    data-kind={person.kind}
                    data-front={i === active}
                    style={{ '--i': i } as CSSProperties}
                    onClick={() => i !== active && goTo(i)}
                    onFocus={() => i !== active && goTo(i)}
                  >
                    <svg className="pass-cable" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">
                      <path d="M-1 6C25 6 25 18 50 18S75 6 101 6" vectorEffect="non-scaling-stroke" />
                    </svg>
                    <div className="pass">
                      <span className="pass-clip" aria-hidden="true" />
                      <PassFace person={person} />
                      <div className="pass-back" aria-hidden="true"><strong>3.0</strong><span>{HACKATHON_DATE_LABEL}</span></div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="ring-controls">
            <button type="button" className="ring-step" onClick={() => goTo(active - 1)} disabled={active === 0} aria-label="Previous pass"><ChevronLeft aria-hidden="true" /></button>
            {PASS_GROUPS.map(({ kind, short, people }) => (
              <button key={kind} type="button" className="ring-group" aria-pressed={EVERYONE[active].kind === kind} onClick={() => goTo(EVERYONE.indexOf(people[0]))}>{short}</button>
            ))}
            <button type="button" className="ring-step" onClick={() => goTo(active + 1)} disabled={active === LAST} aria-label="Next pass"><ChevronRight aria-hidden="true" /></button>
          </div>
        </div>
      </section>
  );
}
