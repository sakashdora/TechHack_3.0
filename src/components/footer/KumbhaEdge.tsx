/** The stepped temple-spire (kumbha) border. */
export function KumbhaEdge() {
  return (
    <svg className="footer-edge" aria-hidden="true">
      <defs>
        <pattern id="weave-kumbha" width="24" height="36" patternUnits="userSpaceOnUse">
          <rect width="24" height="36" fill="#140d0b" />
          <path fill="#f6efe2" d="M0 36v-6h3v-6h3v-6h3v-6h6v6h3v6h3v6h3v6z" />
          <path style={{ fill: 'var(--kumbha, #93150f)' }} d="M6 36v-6h3v-6h6v6h3v6z" />
          <path fill="#f7bc2e" d="M0 3h24v4H0z" />
        </pattern>
      </defs>
      <rect x="-24" width="200%" height="36" fill="url(#weave-kumbha)" className="footer-edge-strip" />
    </svg>
  );
}
