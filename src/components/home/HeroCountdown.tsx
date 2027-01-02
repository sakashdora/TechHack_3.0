import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { HACKATHON_DATE_LABEL, HACKATHON_START } from '../../lib/academy';

const HACKATHON_TARGET_MS = Date.parse(HACKATHON_START);

interface TimeParts {
  days: string;
  hours: string;
  mins: string;
  secs: string;
  totalSeconds: number;
}

function getRemaining(target: number, nowMs: number): TimeParts {
  const totalSeconds = Math.max(0, Math.ceil((target - nowMs) / 1000));
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const mins = Math.floor((totalSeconds % 3_600) / 60);
  const secs = totalSeconds % 60;
  return {
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    mins: String(mins).padStart(2, '0'),
    secs: String(secs).padStart(2, '0'),
    totalSeconds,
  };
}

function PrismDigit({ char }: { char: string }) {
  const [slot, setSlot] = useState<{ curr: string; prev: string | null; rev: number }>({
    curr: char,
    prev: null,
    rev: 0,
  });

  if (slot.curr !== char) {
    setSlot({ curr: char, prev: slot.curr, rev: slot.rev + 1 });
  }

  return (
    <span className="hero-digit">
      {slot.prev !== null && (
        <span key={`out-${slot.rev}`} className="hero-digit-layer hero-digit-out" aria-hidden="true">
          {slot.prev}
        </span>
      )}
      <span
        key={`in-${slot.rev}`}
        className={slot.prev !== null ? 'hero-digit-layer hero-digit-in' : 'hero-digit-layer'}
      >
        {slot.curr}
      </span>
    </span>
  );
}

export function HeroCountdown({ registrationDeadline }: { registrationDeadline: number | null }) {
  const target = registrationDeadline ?? HACKATHON_TARGET_MS;
  const [now, setNow] = useState(Date.now);
  const cardRef = useRef<HTMLDivElement>(null);
  const remaining = getRemaining(target, now);
  const title = registrationDeadline === null ? 'Hackathon starts in' : 'Registration closes in';

  useEffect(() => {
    let timerId = 0;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      if (current >= target) return;
      const delay = 1000 - (current % 1000) + 8;
      timerId = window.setTimeout(tick, delay);
    };
    tick();
    return () => window.clearTimeout(timerId);
  }, [target]);

  const handlePointerMove = useCallback((event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    const card = cardRef.current;
    if (!card) return;
    for (const tile of card.querySelectorAll<HTMLElement>('.hero-prism')) {
      const rect = tile.getBoundingClientRect();
      tile.style.setProperty('--gx', `${event.clientX - rect.left}px`);
      tile.style.setProperty('--gy', `${event.clientY - rect.top}px`);
      tile.style.setProperty('--g-alpha', '1');
    }
  }, []);

  const handlePointerLeave = useCallback(() => {
    const card = cardRef.current;
    if (!card) return;
    for (const tile of card.querySelectorAll<HTMLElement>('.hero-prism')) {
      tile.style.setProperty('--g-alpha', '0');
    }
  }, []);

  const units = [
    { key: 'days', value: remaining.days, label: 'Days', isSeconds: false },
    { key: 'hours', value: remaining.hours, label: 'Hrs', isSeconds: false },
    { key: 'mins', value: remaining.mins, label: 'Mins', isSeconds: false },
    { key: 'secs', value: remaining.secs, label: 'Secs', isSeconds: true },
  ] as const;

  if (remaining.totalSeconds === 0) {
    return (
      <div className="hero-countdown hero-countdown--ended">
        <p className="hero-countdown-ended-pill">
          {registrationDeadline === null ? 'Hackathon start time has passed' : 'Registration deadline has passed'}
        </p>
      </div>
    );
  }

  return (
    <div
      className="hero-countdown"
      role="region"
      aria-label={`${registrationDeadline === null ? `Countdown to ${HACKATHON_DATE_LABEL}` : 'Time left to register'}: ${remaining.days} days, ${remaining.hours} hours, ${remaining.mins} minutes`}
    >
      <p className="hero-countdown-kicker">{title}</p>
      <div
        ref={cardRef}
        className="hero-countdown-card"
        aria-hidden="true"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        {units.map((unit) => (
          <div
            key={unit.key}
            className={`hero-countdown-unit hero-prism${unit.isSeconds ? ' is-seconds' : ''}`}
          >
            <span className="hero-countdown-value">
              {unit.value.split('').map((digit, pos) => (
                <PrismDigit key={`${unit.key}-${pos}`} char={digit} />
              ))}
            </span>
            <span className="hero-countdown-label">{unit.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
