/**
 * Intro soundtrack on the Web Audio clock.
 *
 * Browsers only let a page make sound by itself when they already trust it; otherwise the context stays
 * suspended until the visitor's first tap, click, swipe or key press. `unlock()` is therefore called on
 * every gesture, and the music always joins at the position the picture has reached.
 */
export interface LoaderAudio {
  ready: Promise<void>;
  /** Try to get permission to play. Safe to call repeatedly. */
  unlock(): void;
  /** Start the track in step with the picture as soon as playing is allowed. */
  follow(getTime: () => number): void;
  /** Position of the sound that is being heard now, or null while silent. */
  time(): number | null;
  pause(): void;
  resume(): void;
  fadeOut(seconds: number): void;
  dispose(): void;
}

const VOLUME = 0.92;

export function createLoaderAudio(url: string): LoaderAudio {
  let context: AudioContext | null = null;
  try {
    // Lets iPhones play the intro even when the ring switch is on silent.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'playback';
    context = new AudioContext({ latencyHint: 'interactive' });
  } catch {
    context = null;
  }

  const abort = new AbortController();
  let buffer: AudioBuffer | null = null;
  let source: AudioBufferSourceNode | null = null;
  let gain: GainNode | null = null;
  let getTime: (() => number) | null = null;
  let startedAt = 0;
  let offset = 0;
  let closed = false;
  let ending = false;

  const latency = () => (context ? context.outputLatency || context.baseLatency || 0 : 0);

  function tryStart() {
    if (!context || !buffer || !getTime || source || ending || closed || context.state !== 'running') return;
    const lead = 0.03;
    startedAt = context.currentTime + lead;
    offset = Math.max(0, getTime() + lead + latency());
    if (offset >= buffer.duration) return;
    gain = context.createGain();
    // A short ramp hides the click when joining mid-track.
    gain.gain.setValueAtTime(offset < 0.15 ? VOLUME : 0, startedAt);
    gain.gain.linearRampToValueAtTime(VOLUME, startedAt + 0.05);
    source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(gain).connect(context.destination);
    source.start(startedAt, offset);
  }

  context?.addEventListener('statechange', tryStart);

  const ready = (async () => {
    if (!context) return;
    try {
      const response = await fetch(url, { signal: abort.signal });
      buffer = await context.decodeAudioData(await response.arrayBuffer());
      tryStart();
    } catch {
      // The intro still plays as a silent film.
    }
  })();

  return {
    ready,
    unlock() {
      if (!context || closed || ending) return;
      if (context.state === 'running') tryStart();
      else void context.resume().catch(() => {});
    },
    follow(next) {
      getTime = next;
      tryStart();
    },
    time() {
      if (!context || !source || context.state !== 'running') return null;
      const elapsed = context.currentTime - startedAt;
      return elapsed < 0 ? null : offset + elapsed - latency();
    },
    pause() {
      if (context && !closed && context.state === 'running') void context.suspend().catch(() => {});
    },
    resume() {
      if (context && !closed && !ending) void context.resume().catch(() => {});
    },
    fadeOut(seconds) {
      ending = true;
      if (!context || !gain || !source) return;
      const now = context.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(VOLUME, now);
      gain.gain.setTargetAtTime(0, now, seconds / 4);
      source.stop(now + seconds);
    },
    dispose() {
      if (closed) return;
      closed = true;
      abort.abort();
      context?.removeEventListener('statechange', tryStart);
      void context?.close().catch(() => {});
    },
  };
}
