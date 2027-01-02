/** The serif and sans used by the dark footer and the Lineage page, fetched only when one of them needs it. */
const NIGHT_FONTS = 'https://fonts.googleapis.com/css2?family=Geist:wght@400;600&family=Instrument+Serif&display=swap';

export function loadNightFonts() {
  if (document.querySelector(`link[href="${NIGHT_FONTS}"]`)) return;
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: NIGHT_FONTS }));
}
