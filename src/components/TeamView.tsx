import { ArrowUpRight, Mail, Phone } from 'lucide-react';
import { DEVELOPERS } from '../lib/academy';
import {
  ACADEMY_FACTS, ACADEMY_PROGRAMMES, CONTACT_EMAIL, ORGANIZERS, STUDENT_ORGANIZERS, WHATSAPP_GROUP_URL,
} from '../lib/eventInfo';
import '../styles/team.css';

/** Everyone behind the event, laid out like the organisers page of the printed brochure. */
export function TeamView() {
  return (
    <main className="team">
      <header className="team-head">
        <div className="team-wrap">
          <h1>Meet the organisers</h1>
          <p>The faculty and students of the Department of MCA who run Srusti TechHack 3.0.</p>
        </div>
      </header>

      <div className="team-wrap team-body">
        <section aria-labelledby="team-faculty">
          <h2 id="team-faculty">Organisers</h2>
          <ul className="team-faculty">
            {ORGANIZERS.map(({ name, role, phone }) => (
              <li key={phone}>
                <h3>{name}</h3>
                <p>{role}</p>
                <a href={`tel:+91${phone}`} aria-label={`Call ${name}, ${phone}`}>
                  <Phone size={16} aria-hidden="true" /> {phone}
                </a>
              </li>
            ))}
          </ul>
          <div className="team-reach">
            <a href={`mailto:${CONTACT_EMAIL}`}><Mail size={16} aria-hidden="true" /> {CONTACT_EMAIL}</a>
            <a href={WHATSAPP_GROUP_URL} target="_blank" rel="noopener noreferrer">
              Join the WhatsApp group <ArrowUpRight size={16} aria-hidden="true" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </div>
        </section>

        <section aria-labelledby="team-students">
          <h2 id="team-students">Student organisers</h2>
          <div className="team-students">
            {STUDENT_ORGANIZERS.map(({ role, names }) => (
              <div key={role}>
                <h3>{role}</h3>
                <ul>{names.map((name) => <li key={name}>{name}</li>)}</ul>
              </div>
            ))}
            <div>
              <h3>Website developers</h3>
              <ul>
                {DEVELOPERS.map(({ name, linkedin }) => (
                  <li key={name}>
                    <a href={linkedin} target="_blank" rel="noopener noreferrer" aria-label={`${name} on LinkedIn (opens in a new tab)`}>
                      {name} <ArrowUpRight size={14} aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="team-about" aria-label="About the organising institutions">
          <div>
            <h2>About Srusti</h2>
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
          </div>
          <div>
            <h2>About ESSPL</h2>
            <p>
              Enterprise System Solutions Pvt. Ltd. (ESSPL), our collaborator, was founded in 1998 and is headquartered in Bhubaneswar. It specialises in supply chain management, logistics and enterprise technology.
            </p>
            <p>
              Its work spans artificial intelligence, intelligent automation, business analytics, enterprise integration and software engineering, with solutions for global organisations such as Maersk.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
