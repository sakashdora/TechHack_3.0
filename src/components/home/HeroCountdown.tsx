import { Fragment, useEffect, useState } from 'react';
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

function RollingDigit({ char }: { char: string }) {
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
  const remaining = getRemaining(target, now);
  const title = registrationDeadline === null ? 'Hackathon starts in' : 'Registration closes in';

  useEffect(() => {
    let timerId = 0;
    const tick = () => {
      const now = Date.now();
      setNow(now);
      if (now >= target) return;
      const delay = 1000 - (now % 1000) + 12;
      timerId = window.setTimeout(tick, delay);
    };
    tick();
    return () => window.clearTimeout(timerId);
  }, [target]);

  const units = [
    { key: 'days', value: remaining.days, label: 'Days', isSeconds: false },
    { key: 'hours', value: remaining.hours, label: 'Hours', isSeconds: false },
    { key: 'mins', value: remaining.mins, label: 'Mins', isSeconds: false },
    { key: 'secs', value: remaining.secs, label: 'Secs', isSeconds: true },
  ] as const;

  if (remaining.totalSeconds === 0) {
    return <p className="hero-countdown">{registrationDeadline === null ? 'Hackathon start time has passed' : 'Registration deadline has passed'}</p>;
  }

  return (
    <div
      className="hero-countdown"
      role="region"
      aria-label={`${registrationDeadline === null ? `Countdown to ${HACKATHON_DATE_LABEL}` : 'Time left to register'}: ${remaining.days} days, ${remaining.hours} hours, ${remaining.mins} minutes`}
    >
      <p className="hero-countdown-kicker">{title}</p>
      <div className="hero-countdown-card" aria-hidden="true">
        {units.map((unit, index) => (
          <Fragment key={unit.key}>
            {index > 0 && <span className="hero-countdown-colon">:</span>}
            <div className={`hero-countdown-unit${unit.isSeconds ? ' is-seconds' : ''}`}>
              <span className="hero-countdown-value">
                {unit.value.split('').map((digit, pos) => (
                  <RollingDigit key={`${unit.key}-${pos}`} char={digit} />
                ))}
              </span>
              <span className="hero-countdown-label">{unit.label}</span>
            </div>
          </Fragment>
        ))}
      </div>
    </div>
  );
}
