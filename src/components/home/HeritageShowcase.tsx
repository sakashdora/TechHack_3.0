import { ArrowRight } from 'lucide-react';
import { useRef, type CSSProperties } from 'react';
import { useScrollProgress } from '../../lib/motion';
import { SlantStrip } from './SlantStrip';
import { GENBRIDGE_PHOTO, HERITAGE_PHOTO } from '../../lib/odishaPhotos';
import konarkDetail from '../../assets/heritage-wheel-384.webp';
import jagannathTemple from '../../assets/jagannath-ribbon-384.webp';
import odishaCoast from '../../assets/odisha-coast-ribbon-384.webp';
import dhauli from '../../assets/dhauli-ribbon-384.webp';
import rajarani from '../../assets/scatter/14-rajarani-temple-lawns.webp';
import lakeTemple from '../../assets/scatter/08-submerged-lake-temple.webp';
import chilika from '../../assets/scatter/10-chilika-flock-sunset.webp';
import torana from '../../assets/scatter/16-mukteswara-torana-sunset.webp';
import konarkDusk from '../../assets/scatter/13-konark-temple-dusk.webp';
import lingaraj from '../../assets/scatter/17-lingaraj-temple-daylight.webp';
import elephant from '../../assets/scatter/04-carved-stone-elephant.webp';
import jagannathNight from '../../assets/scatter/02-jagannath-temple-night-moon.webp';

const story = [
  { src: GENBRIDGE_PHOTO.src, alt: GENBRIDGE_PHOTO.photo.alt, title: 'Pattachitra, Raghurajpur', text: 'Each painting passes on skills and stories learned from other artists. GenBridge asks how communities can pass on living knowledge.' },
  { src: torana, alt: 'Stone gateway of Mukteswara Temple at sunset', title: 'Mukteswara Temple, Bhubaneswar', text: 'Temple stonework records the choices of craftspeople who built for generations.' },
  { src: konarkDusk, alt: 'Konark temple lit up at dusk', title: 'Konark Sun Temple', text: 'The temple lit from below at dusk.' },
  { src: elephant, alt: 'Elephant carved in temple stone', title: 'Carved stone elephant', text: 'Rain and salt air wear carving like this down. HeritagePulse asks how people can record early signs of damage to historic places.' },
  { src: lingaraj, alt: 'Towers of Lingaraj Temple in daylight', title: 'Lingaraj Temple, Bhubaneswar', text: 'Curved stone towers above the old town.' },
  { src: jagannathNight, alt: 'Jagannath Temple at night under a red moon', title: 'Jagannath Temple, Puri', text: 'Each challenge starts with the people who care for heritage like this.' },
];

const heritagePhotos = [
  { src: konarkDetail, alt: HERITAGE_PHOTO.photo.alt },
  { src: jagannathTemple, alt: 'Jagannath Temple in Puri' },
  { src: odishaCoast, alt: 'Sunrise on the Odisha coast' },
  { src: dhauli, alt: 'Dhauli Shanti Stupa near Bhubaneswar' },
  { src: chilika, alt: 'Birds over Chilika at sunset' },
  { src: rajarani, alt: 'Rajarani Temple and its lawns' },
  { src: lakeTemple, alt: 'Temple standing in the water of a lake' },
];

export function HeritageShowcase() {
  return (
    <section className="landing-shell landing-heritage" aria-labelledby="heritage-heading" data-reveal>
      <div className="landing-heritage-band">
        <div className="landing-heritage-copy">
          <h2 id="heritage-heading">The heritage you’re <em>building for.</em></h2>
          <p>Build technology that preserves Odisha’s crafts, stories, and historic places.</p>
          <a href="#tracks" className="landing-hero-guidelines">Explore the challenges <ArrowRight size={16} aria-hidden="true" /></a>
        </div>
        <SlantStrip label="Places in Odisha" photos={heritagePhotos} />
      </div>
    </section>
  );
}

/**
 * The section pins while the page scrolls: the text moves up on one side and the photos turn along a half circle on the
 * other. Everything follows --p in motion.css. Reduced motion and very short windows get a plain grid.
 */
export function HeritageStory() {
  const section = useRef<HTMLElement>(null);
  useScrollProgress(section);
  return (
    <section className="landing-story" ref={section} aria-labelledby="heritage-story-heading">
      <div className="story-pin" data-scroll="pin" style={{ '--last': story.length - 1 } as CSSProperties}>
        <div className="story-stage">
          <div className="landing-shell story-head">
            <h2 id="heritage-story-heading" className="display">What Odisha’s heritage carries</h2>
          </div>
          <span className="story-orbit" aria-hidden="true" />
          <ol className="landing-shell story-list">
            {story.map(({ src, alt, title, text }, i) => (
              <li key={src} style={{ '--i': i } as CSSProperties}>
                <img src={src} alt={alt} loading="lazy" decoding="async" />
                <div className="story-text"><h3>{title}</h3><p>{text}</p></div>
              </li>
            ))}
          </ol>
          <div className="landing-shell story-foot">
            <a href="#tracks" className="landing-link">Explore GenBridge and HeritagePulse <ArrowRight size={16} aria-hidden="true" /></a>
          </div>
        </div>
      </div>
    </section>
  );
}
