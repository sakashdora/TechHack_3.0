import { ArrowUpRight, Mail } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ACADEMY_FACTS, ACADEMY_PROGRAMMES, CONTACT_EMAIL, WHATSAPP_GROUP_URL } from '../lib/eventInfo';
import { prefersReducedMotion } from '../lib/motion';
import { initials, PassCard } from './coordinators/PassCard';
import { StarBackdrop } from './space/SpaceBackdrops';
import { EVERYONE, type Person } from './team/people';
import '../styles/organizers.css';

/** The strap, the stage light and the selected tile all take the group's colour. */
const GROUPS = [
  { title: 'Faculty', tone: 'gold', has: (p: Person) => p.kind === 'faculty' },
  { title: 'Event coordinators', tone: 'mint', has: (p: Person) => p.role === 'Event coordinator' },
  { title: 'Tech leads', tone: 'cyan', has: (p: Person) => p.role === 'Tech lead' },
  { title: 'PR leads', tone: 'violet', has: (p: Person) => p.role === 'PR lead' },
  { title: 'Developers', tone: 'blue', has: (p: Person) => p.kind === 'developer' },
].map((group) => ({ ...group, people: EVERYONE.filter(group.has) })).filter((group) => group.people.length > 0);

/** Everyone behind the event on one page: pick a person and their pass drops in on its lanyard. */
export function TeamView() {
  const pick = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(GROUPS[0].people[0]);
  const group = GROUPS.find(({ people }) => people.includes(active))!;

  // On phones the teams and the roster are sideways rows, so keep the chosen team and person in sight.
  useEffect(() => {
    for (const row of pick.current?.children ?? []) {
      const chosen = row.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (!chosen || row.scrollWidth <= row.clientWidth) continue;
      const offset = chosen.getBoundingClientRect().left - row.getBoundingClientRect().left;
      row.scrollTo({
        left: row.scrollLeft + offset - (row.clientWidth - chosen.clientWidth) / 2,
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      });
    }
  }, [active]);

  return (
    <main id="main-content" className="home landing org" tabIndex={-1}>
      <section className="org-stage" data-tone={group.tone} aria-labelledby="org-heading">
        <StarBackdrop />
        <div className="org-light" aria-hidden="true" />
        <div className="landing-shell org-grid">
          <header className="org-head">
            <h1 id="org-heading">Organizers and coordinators</h1>
            <p>Pick a person to see their pass. Pull it to make it swing, or turn it over for a QR code.</p>
          </header>

          <div className="org-hang">
            <PassCard key={`${active.kind}-${active.name}`} person={active} />
            <p className="sr-only" aria-live="polite">Showing {active.name}, {active.role}</p>
          </div>

          <div className="org-pick" ref={pick}>
            <div className="org-groups" role="group" aria-label="Jump to a team">
              {GROUPS.map(({ title, tone, people }) => (
                <button key={title} type="button" data-tone={tone} aria-pressed={title === group.title} onClick={() => setActive(people[0])}>{title}</button>
              ))}
            </div>
            <div className="org-roster">
              {GROUPS.map(({ title, tone, people }) => (
                <ul key={title} data-tone={tone} data-on={title === group.title} aria-label={title}>
                  {people.map((person) => (
                    <li key={person.name}>
                      <button type="button" aria-pressed={person === active} onClick={() => setActive(person)}>
                        <span className="org-face" aria-hidden="true">
                          {person.photo ? <img src={person.photo} alt="" loading="lazy" decoding="async" /> : initials(person.name)}
                        </span>
                        <span><strong>{person.name}</strong> <small>{person.role}</small></span>
                      </button>
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="landing-shell org-more">
        <div className="org-reach">
          <a className="landing-link" href={`mailto:${CONTACT_EMAIL}`}><Mail size={18} aria-hidden="true" /> {CONTACT_EMAIL}</a>
          <a className="landing-link" href={WHATSAPP_GROUP_URL} target="_blank" rel="noopener noreferrer">
            Join the WhatsApp group <ArrowUpRight size={18} aria-hidden="true" />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>
        <details>
          <summary>About Srusti Academy</summary>
          <p>
            Srusti Academy of Management and Technology (Autonomous), Bhubaneswar, has offered management and technology education for over two decades.
          </p>
          <dl>
            {ACADEMY_FACTS.map(({ term, detail }) => (
              <div key={term}><dt>{term}</dt><dd>{detail}</dd></div>
            ))}
            {ACADEMY_PROGRAMMES.map(({ level, courses }) => (
              <div key={level}><dt>{level}</dt><dd>{courses}</dd></div>
            ))}
          </dl>
        </details>
        <details>
          <summary>About ESSPL</summary>
          <p>
            Enterprise System Solutions Pvt. Ltd. (ESSPL), our collaborator, was founded in 1998 and is headquartered in Bhubaneswar. It specialises in supply chain management, logistics and enterprise technology.
          </p>
          <p>
            Its work spans artificial intelligence, intelligent automation, business analytics, enterprise integration and software engineering, with solutions for global organisations such as Maersk.
          </p>
        </details>
      </div>
    </main>
  );
}
