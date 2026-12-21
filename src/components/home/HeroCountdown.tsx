import { Fragment, useEffect, useState } from 'react';

/** Srusti TechHack 3.0 kickoff: 4 February 2027, 09:00 AM IST. */
const HACKATHON_TARGET_MS = Date.parse('2027-02-04T09:00:00+05:30');
export const HACKATHON_DATE_LABEL = '04 Feb 2027';

interface TimeParts {
  days: string;
  hours: string;
  mins: string;
  secs: string;
  totalSeconds: number;
}

function getRemaining(nowMs: number): TimeParts {
  const totalSeconds = Math.max(0, Math.floor((HACKATHON_TARGET_MS - nowMs) / 1000));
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

export function HeroCountdown() {
  const [remaining, setRemaining] = useState<TimeParts>(() => getRemaining(Date.now()));

  useEffect(() => {
    let timerId = 0;
    const tick = () => {
      const now = Date.now();
      setRemaining(getRemaining(now));
      const delay = 1000 - (now % 1000) + 12;
      timerId = window.setTimeout(tick, delay);
    };
    const initialDelay = 1000 - (Date.now() % 1000) + 12;
    timerId = window.setTimeout(tick, initialDelay);
    return () => window.clearTimeout(timerId);
  }, []);

  const units = [
    { key: 'days', value: remaining.days, label: 'Days', isSeconds: false },
    { key: 'hours', value: remaining.hours, label: 'Hours', isSeconds: false },
    { key: 'mins', value: remaining.mins, label: 'Mins', isSeconds: false },
    { key: 'secs', value: remaining.secs, label: 'Secs', isSeconds: true },
  ] as const;

  return (
    <div
      className="hero-countdown"
      role="region"
      aria-label={`Countdown to ${HACKATHON_DATE_LABEL}: ${remaining.days} days, ${remaining.hours} hours, ${remaining.mins} minutes`}
    >
      <p className="hero-countdown-kicker">Countdown to {HACKATHON_DATE_LABEL}</p>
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
