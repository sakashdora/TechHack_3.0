import { Phone, RotateCw } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import shield from '../../assets/srusti-shield-281.webp';
import { DEFAULT_VENUE, EVENT_BRAND, HACKATHON_DATE_LABEL } from '../../lib/academy';
import { WHATSAPP_GROUP_URL } from '../../lib/eventInfo';
import { prefersReducedMotion } from '../../lib/motion';
import { LinkedInIcon } from '../footer/BrandIcons';
import { nameLines, type Person } from '../team/people';

export function initials(name: string) {
  const words = nameLines(name).lines.join(' ').split(' ');
  return words[0][0] + words[words.length - 1][0];
}

/** One printed pass on a lanyard. It can be pulled aside and swings back. The back carries a QR code. */
export function PassCard({ person }: { person: Person }) {
  const hang = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const pull = useRef({ from: 0, moved: false, held: false, angle: 0, speed: 0, frame: 0 });
  const [turned, setTurned] = useState(false);
  const { name, role, phone, linkedin, photo } = person;

  const setAngle = (angle: number) => {
    pull.current.angle = angle;
    hang.current?.style.setProperty('--swing', `${angle.toFixed(2)}deg`);
  };
  useEffect(() => () => cancelAnimationFrame(pull.current.frame), []);

  const grab = (event: PointerEvent) => {
    if (event.button !== 0 || (event.target as Element).closest('a, button')) return;
    const state = pull.current;
    cancelAnimationFrame(state.frame);
    Object.assign(state, { from: event.clientX, moved: false, held: true });
  };
  const drag = (event: PointerEvent<HTMLDivElement>) => {
    const state = pull.current;
    if (!state.held) return;
    const by = event.clientX - state.from;
    if (!state.moved && Math.abs(by) < 6) return;
    if (!state.moved) {
      state.moved = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      rest();
    }
    if (!prefersReducedMotion()) setAngle(Math.max(-38, Math.min(38, -by * 0.16)));
  };
  /** A damped pendulum from wherever the pass was let go. */
  const release = () => {
    const state = pull.current;
    if (!state.held) return;
    state.held = false;
    if (!state.moved) return;
    state.speed = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      state.speed += (-34 * state.angle - 1.9 * state.speed) * dt;
      const angle = state.angle + state.speed * dt;
      const done = Math.abs(angle) < 0.05 && Math.abs(state.speed) < 0.2;
      setAngle(done ? 0 : angle);
      if (!done) state.frame = requestAnimationFrame(step);
    };
    state.frame = requestAnimationFrame(step);
  };

  // The card leans toward the pointer and its foil catches the light there.
  const lean = (event: PointerEvent) => {
    const node = card.current;
    if (!node || event.pointerType !== 'mouse' || pull.current.moved && pull.current.held || prefersReducedMotion()) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    node.style.setProperty('--rx', `${((0.5 - y) * 12).toFixed(2)}deg`);
    node.style.setProperty('--ry', `${((x - 0.5) * 16).toFixed(2)}deg`);
    node.style.setProperty('--lx', `${(x * 100).toFixed(1)}%`);
    node.style.setProperty('--ly', `${(y * 100).toFixed(1)}%`);
  };
  const rest = () => ['--rx', '--ry'].forEach((key) => card.current?.style.removeProperty(key));
  const turn = (event: MouseEvent) => {
    if (!pull.current.moved && !(event.target as Element).closest('a, button')) setTurned((t) => !t);
  };

  const qr = phone
    ? { value: `tel:+91${phone}`, title: `QR code to call ${name}`, label: 'Scan to call' }
    : linkedin
      ? { value: linkedin, title: `QR code for ${name} on LinkedIn`, label: 'Scan for LinkedIn' }
      : { value: WHATSAPP_GROUP_URL, title: 'QR code for the WhatsApp group', label: 'Scan for event updates' };

  const turnButton = (label: string) => (
    <button type="button" className="idc-turn" onClick={() => setTurned((t) => !t)} aria-label={`${label}: ${name}`}>
      <RotateCw size={17} aria-hidden="true" />
    </button>
  );

  return (
    <div className="idc" ref={hang} onPointerDown={grab} onPointerMove={drag} onPointerUp={release} onPointerCancel={release}>
      <span className="idc-strap" aria-hidden="true"><i /></span>
      <div className="idc-tilt" ref={card} onPointerMove={lean} onPointerLeave={rest} onClick={turn}>
        <div className="idc-body" data-turned={turned}>
          <article className="idc-face idc-front" inert={turned}>
            <header>
              <img src={shield} width={281} height={294} alt="" />
              <span>{EVENT_BRAND}</span>
            </header>
            <div className="idc-photo">
              {photo ? <img src={photo} alt="" loading="lazy" decoding="async" /> : <span aria-hidden="true">{initials(name)}</span>}
            </div>
            <div className="idc-who">
              <h2>{name}</h2>
              <p>{role}</p>
            </div>
            <footer>
              {phone
                ? <a href={`tel:+91${phone}`} aria-label={`Call ${name}, ${phone}`}><Phone size={16} aria-hidden="true" /> {phone}</a>
                : linkedin
                  ? <a href={linkedin} target="_blank" rel="noopener noreferrer" aria-label={`${name} on LinkedIn (opens in a new tab)`}><LinkedInIcon /> LinkedIn</a>
                  : <span>{HACKATHON_DATE_LABEL}</span>}
              {turnButton('Turn card over')}
            </footer>
          </article>
          <div className="idc-face idc-back" inert={!turned}>
            <span className="idc-stripe" aria-hidden="true" />
            <div className="idc-qr">
              {turned && (
                <QRCodeSVG value={qr.value} level="M" marginSize={2}
                  title={qr.title} />
              )}
            </div>
            <div className="idc-info">
              <strong>{qr.label}</strong>
              <p>{HACKATHON_DATE_LABEL}</p>
              <p>{DEFAULT_VENUE}</p>
            </div>
            {turnButton('Turn card back')}
          </div>
        </div>
      </div>
    </div>
  );
}
