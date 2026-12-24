/**
 * Intro soundtrack on the Web Audio clock, with an HTMLAudioElement fallback.
 *
 * Browsers only allow unmuted sound without a gesture when prior site engagement or site
 * permissions allow it; otherwise audio stays muted until the first tap, swipe, click, or
 * key press. Adding `HTMLAudioElement` fallback + full touch/mouse gesture listeners lets
 * sound start automatically whenever the browser allows and join in-sync on first gesture.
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

  const htmlAudio = typeof Audio !== 'undefined' ? new Audio(url) : null;
  if (htmlAudio) {
    htmlAudio.preload = 'auto';
    htmlAudio.volume = VOLUME;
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
  let activeKind: 'none' | 'webaudio' | 'html' = 'none';
  let htmlTried = false;
  let fadeTimer = 0;

  const latency = () => (context ? context.outputLatency || context.baseLatency || 0 : 0);

  function tryStartWebAudio(): boolean {
    if (!context || !buffer || !getTime || source || ending || closed || context.state !== 'running') {
      return false;
    }
    if (activeKind === 'html') return true;
    const lead = 0.03;
    startedAt = context.currentTime + lead;
    offset = Math.max(0, getTime() + lead + latency());
    if (offset >= buffer.duration) return false;
    activeKind = 'webaudio';
    gain = context.createGain();
    // A short ramp hides the click when joining mid-track.
    gain.gain.setValueAtTime(offset < 0.15 ? VOLUME : 0, startedAt);
    gain.gain.linearRampToValueAtTime(VOLUME, startedAt + 0.05);
    source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(gain).connect(context.destination);
    source.start(startedAt, offset);
    return true;
  }

  function tryStartHtmlFallback() {
    if (!htmlAudio || htmlTried || !getTime || ending || closed || activeKind !== 'none') return;
    htmlTried = true;
    const pos = Math.max(0, getTime());
    try {
      htmlAudio.currentTime = pos;
    } catch {
      // Seek may throw before metadata loads; we re-sync once play resolves.
    }
    htmlAudio
      .play()
      .then(() => {
        if (closed || ending || activeKind !== 'none' || context?.state === 'running') {
          htmlAudio.pause();
          return;
        }
        activeKind = 'html';
        const target = Math.max(0, getTime?.() ?? pos);
        if (Math.abs(htmlAudio.currentTime - target) > 0.12) {
          try {
            htmlAudio.currentTime = target;
          } catch {
            // Ignore seek failure during buffering.
          }
        }
      })
      .catch(() => {
        // Autoplay blocked without a gesture; Web Audio will take over on first touch/click/key.
      });
  }

  function tryStart() {
    if (tryStartWebAudio()) return;
    if (context?.state !== 'running') tryStartHtmlFallback();
  }

  context?.addEventListener('statechange', tryStartWebAudio);

  const ready = (async () => {
    if (!context) return;
    try {
      const response = await fetch(url, { signal: abort.signal });
      buffer = await context.decodeAudioData(await response.arrayBuffer());
      tryStartWebAudio();
    } catch {
      // The intro still plays via HTMLAudioElement or as a silent film.
    }
  })();

  return {
    ready,
    unlock() {
      if (closed || ending || activeKind !== 'none') return;
      if (context) {
        if (context.state === 'running') tryStartWebAudio();
        else void context.resume().then(() => tryStartWebAudio()).catch(() => {});
      } else {
        tryStartHtmlFallback();
      }
    },
    follow(next) {
      getTime = next;
      tryStart();
    },
    time() {
      if (activeKind === 'webaudio') {
        if (!context || !source || context.state !== 'running') return null;
        const elapsed = context.currentTime - startedAt;
        return elapsed < 0 ? null : offset + elapsed - latency();
      }
      if (activeKind === 'html') {
        return htmlAudio && !htmlAudio.paused ? htmlAudio.currentTime : null;
      }
      return null;
    },
    pause() {
      if (activeKind === 'html') htmlAudio?.pause();
      if (context && !closed && context.state === 'running') void context.suspend().catch(() => {});
    },
    resume() {
      if (closed || ending) return;
      if (activeKind === 'html' && htmlAudio) {
        if (getTime) {
          try {
            htmlAudio.currentTime = Math.max(0, getTime());
          } catch {
            // Ignore seek failure.
          }
        }
        void htmlAudio.play().catch(() => {});
      }
      if (context) void context.resume().catch(() => {});
    },
    fadeOut(seconds) {
      ending = true;
      if (activeKind === 'webaudio' && context && gain && source) {
        const now = context.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(VOLUME, now);
        gain.gain.setTargetAtTime(0, now, seconds / 4);
        source.stop(now + seconds);
      } else if (activeKind === 'html' && htmlAudio) {
        const startVol = htmlAudio.volume;
        const startMs = performance.now();
        const totalMs = Math.max(100, seconds * 1000);
        window.clearInterval(fadeTimer);
        fadeTimer = window.setInterval(() => {
          const t = Math.min(1, (performance.now() - startMs) / totalMs);
          htmlAudio.volume = Math.max(0, startVol * (1 - t));
          if (t >= 1) {
            window.clearInterval(fadeTimer);
            htmlAudio.pause();
          }
        }, 25);
      }
    },
    dispose() {
      if (closed) return;
      closed = true;
      abort.abort();
      window.clearInterval(fadeTimer);
      if (htmlAudio) {
        htmlAudio.pause();
        htmlAudio.src = '';
      }
      context?.removeEventListener('statechange', tryStartWebAudio);
      void context?.close().catch(() => {});
    },
  };
}
