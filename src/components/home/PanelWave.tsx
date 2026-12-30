import { useId } from 'react';

/** The blue to mint wave along the foot of a light panel. */
export function PanelWave() {
  const id = useId();
  return (
    <svg className="panel-wave" viewBox="0 0 860 100" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id}><stop stopColor="#0084f4" stopOpacity=".35" /><stop offset=".55" stopColor="#00bfcb" stopOpacity=".45" /><stop offset="1" stopColor="#00e9a5" /></linearGradient>
      </defs>
      <path d="M0 100C190 78 260 52 420 56S640 92 860 8V100Z" fill={`url(#${id})`} opacity=".45" />
      <path d="M170 100C330 62 440 62 560 78S760 60 860 22V100Z" fill={`url(#${id})`} />
    </svg>
  );
}
