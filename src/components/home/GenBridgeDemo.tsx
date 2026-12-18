import { Check, Languages, Link2, Mic, Search, Tags } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { prefersReducedMotion, useInView } from '../../lib/motion';

const STEPS = [
  { key: 'capture', label: 'Capture', icon: Mic },
  { key: 'transcribe', label: 'Transcribe', icon: Languages },
  { key: 'organise', label: 'Organise', icon: Tags },
  { key: 'link', label: 'Link', icon: Link2 },
  { key: 'search', label: 'Search', icon: Search },
] as const;

const BARS = Array.from({ length: 36 }, (_, i) => 0.25 + Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)) * 0.75);

/**
 * Concept preview of the GenBridge flow (capture → transcribe → organise → link → search).
 * It is an illustration of what teams build, using sample content — it is clearly labelled as such.
 */
export function GenBridgeDemo() {
  const [active, setActive] = useState(0);
  const [touched, setTouched] = useState(false);
  const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.4 });
  const id = useId();

  useEffect(() => {
    if (!inView || touched || prefersReducedMotion()) return;
    const timer = window.setInterval(() => setActive((i) => (i + 1) % STEPS.length), 3400);
    return () => window.clearInterval(timer);
  }, [inView, touched]);

  const select = (index: number) => {
    setTouched(true);
    setActive(index);
  };

  const step = STEPS[active].key;

  return (
    <div className="demo demo--genbridge" ref={ref}>
      <div className="demo-head">
        <span className="demo-badge">Concept preview · sample content</span>
        <span className="demo-title">What a GenBridge entry looks like</span>
      </div>

      <div className="demo-tabs" role="tablist" aria-label="GenBridge flow">
        {STEPS.map(({ key, label, icon: Icon }, index) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`${id}-tab-${key}`}
            aria-selected={active === index}
            aria-controls={`${id}-panel`}
            tabIndex={active === index ? 0 : -1}
            onClick={() => select(index)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') select((index + 1) % STEPS.length);
              if (e.key === 'ArrowLeft') select((index - 1 + STEPS.length) % STEPS.length);
            }}
            className="demo-tab"
          >
            <Icon size={15} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
        <span className="demo-tab-ink" style={{ ['--x' as string]: active }} aria-hidden="true" />
      </div>

      <div
        className="demo-panel"
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-tab-${step}`}
        key={step}
      >
        {step === 'capture' && (
          <div className="gb-capture">
            <div className="gb-wave" aria-hidden="true">
              {BARS.map((h, i) => (
                <span key={i} style={{ ['--h' as string]: h, ['--i' as string]: i }} />
              ))}
            </div>
            <dl className="gb-meta">
              <div><dt>Format</dt><dd>Voice note · 02:14</dd></div>
              <div><dt>Shared by</dt><dd>Appliqué artisan, Pipili</dd></div>
              <div><dt>Topic</dt><dd>Craft technique</dd></div>
              <div><dt>Consent</dt><dd className="gb-ok"><Check size={14} aria-hidden="true" /> Recorded for sharing</dd></div>
            </dl>
          </div>
        )}

        {step === 'transcribe' && (
          <div className="gb-transcribe">
            <div className="gb-lang"><span>ଓଡ଼ିଆ</span><span aria-hidden="true">→</span><span>English</span></div>
            <p className="gb-typed">
              “First we cut the sun, then the moon, then the elephant. Every shape has its own colour, and the
              stitches must never show.”
            </p>
            <p className="gb-note">Speech-to-text in the speaker’s dialect, then translated into a second language.</p>
          </div>
        )}

        {step === 'organise' && (
          <div className="gb-tags">
            {['Craft', 'Appliqué', 'Pipili, Puri', 'Textile', 'Oral history', 'Technique'].map((tag, i) => (
              <span key={tag} style={{ ['--i' as string]: i }}>{tag}</span>
            ))}
            <p className="gb-note">Auto-tagged by category, place, people and practice.</p>
          </div>
        )}

        {step === 'link' && (
          <ul className="gb-graph">
            <li className="gb-node gb-node--root">Appliqué parasol</li>
            <li className="gb-node" style={{ ['--i' as string]: 0 }}>Tool · scissors &amp; needle</li>
            <li className="gb-node" style={{ ['--i' as string]: 1 }}>Material · dyed cotton</li>
            <li className="gb-node" style={{ ['--i' as string]: 2 }}>Contributor · the artisan</li>
            <li className="gb-node" style={{ ['--i' as string]: 3 }}>Festival · Rath Yatra</li>
          </ul>
        )}

        {step === 'search' && (
          <div className="gb-search">
            <div className="gb-searchbar">
              <Search size={16} aria-hidden="true" />
              <span className="gb-query">How is Pipili appliqué made?</span>
            </div>
            <article className="gb-result">
              <p className="gb-result-kicker">Best match · voice note · English &amp; ଓଡ଼ିଆ</p>
              <p className="gb-result-title">Cutting and stitching appliqué motifs</p>
              <p className="gb-note">Shared with consent by an artisan from Pipili · 3 linked entries</p>
            </article>
          </div>
        )}
      </div>
    </div>
  );
}
