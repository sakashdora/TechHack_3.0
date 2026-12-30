import { DEVELOPERS } from '../../lib/academy';
import { ORGANIZERS, STUDENT_ORGANIZERS } from '../../lib/eventInfo';

export type PassKind = 'faculty' | 'student' | 'developer';

export interface Person {
  name: string;
  role: string;
  kind: PassKind;
  phone?: string;
  linkedin?: string;
  /** Portrait URL. The name fills the pass until there is one. */
  photo?: string;
}

/** Printed at the top of each pass. */
export const PASS_LABEL: Record<PassKind, string> = {
  faculty: 'Organizer',
  student: 'Student organizer',
  developer: 'Developer',
};

export const PASS_GROUPS: { kind: PassKind; short: string; people: Person[] }[] = [
  { kind: 'faculty', short: 'Organizers', people: ORGANIZERS.map((p) => ({ ...p, kind: 'faculty' })) },
  {
    kind: 'student',
    short: 'Students',
    // Teams are listed in the plural ("Tech leads"); a pass belongs to one person.
    people: STUDENT_ORGANIZERS.flatMap(({ role, names }) =>
      names.map((name): Person => ({ name, role: role.replace(/s$/, ''), kind: 'student' }))),
  },
  {
    kind: 'developer',
    short: 'Developers',
    people: DEVELOPERS.map((p) => ({ ...p, role: 'Website developer', kind: 'developer' })),
  },
];

/** Portraits in src/assets/people, found by the person's name: "Mr. Amit Ku. Muduli" is amit-ku-muduli.jpg. */
const PHOTOS = new Map(
  Object.entries(import.meta.glob<string>('../../assets/people/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' }))
    .map(([path, url]) => [path.split('/').pop()!.replace(/\.\w+$/, '').toLowerCase(), url]),
);

const slug = (name: string) => {
  const { lines } = nameLines(name);
  return lines.join(' ').toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
};

export const EVERYONE: Person[] = PASS_GROUPS.flatMap((group) => group.people);
EVERYONE.forEach((person) => { person.photo ??= PHOTOS.get(slug(person.name)); });

/** Splits a name for the pass: the title on its own, then one line per word. Initials stay with the word after them. */
export function nameLines(name: string): { title: string; lines: string[] } {
  const title = name.match(/^(Dr|Mr|Ms|Mrs|Prof)\.(?=\s)/)?.[0] ?? '';
  return { title, lines: name.slice(title.length).trim().split(/(?<!\.)\s+/) };
}
