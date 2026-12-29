import { DEFAULT_VENUE, HACKATHON_DATE_LABEL, REGISTRATION_DEADLINE_LABEL } from './academy.js';

export interface PrizeTier {
  position: string;
  cashPrize: number;
  award: string;
}

export interface HackathonStage {
  stageNumber: string;
  name: string;
  formatAndTeams: string;
  advancement: string;
}

export interface DeliverableItem {
  title: string;
  detail: string;
}

export interface EventRulesConfig {
  codePrefix: string;
  teamSizeLabel: string;
  eligibilitySummary: string;
  innovationFocus: string;
  problemBackground: string;
  challengeSummary: string;
  functionalRequirements: string[];
  deliverables: DeliverableItem[];
  successVision: string;
  dataConsentNote: string;
  stages: HackathonStage[];
  specialRules: string[];
  evaluationCriteria: string[];
}

/** The parts of a track that make up its problem statement. */
export type StatementRules = Pick<
  EventRulesConfig,
  | 'innovationFocus' | 'problemBackground' | 'challengeSummary' | 'functionalRequirements' | 'deliverables'
  | 'successVision' | 'dataConsentNote' | 'stages' | 'specialRules'
>;

export interface CampusEvent {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  trackTitle: string;
  eventType: 'hackathon_team' | 'team' | 'solo';
  maxTeams: number;
  baseFee: number;
  lunchFee: number;
  prizePoolTotal: number;
  prizeBreakdown: PrizeTier[];
  qrImageUrl: string;
  upiVpa: string;
  upiPayeeName: string;
  eventDateLabel: string;
  registrationDeadline: string;
  venueLabel: string;
  isOpen: boolean;
  registrationFull?: boolean;
  /** True until the full problem statement is released; rulesJson then holds only the brochure teaser. */
  statementLocked?: boolean;
  rulesJson: EventRulesConfig;
}

export const GENBRIDGE_SLUG = 'genbridge';
export const HERITAGEPULSE_SLUG = 'heritagepulse';

export function hasRegistrationCapacityLimit(slug: string): boolean {
  return slug === GENBRIDGE_SLUG || slug === HERITAGEPULSE_SLUG;
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

/** End of the deadline day in IST, or null when the label has no full date ("Open until slots fill"). */
export function registrationDeadlineTime(label: string): number | null {
  const match = /(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/.exec(label || '');
  const month = match && match[2].length >= 3 ? MONTHS.findIndex((name) => name.startsWith(match[2].toLowerCase())) : -1;
  if (!match || month < 0) return null;
  return Date.UTC(Number(match[3]), month, Number(match[1]) + 1) - 330 * 60_000;
}

/** Registration closes by itself once the deadline day is over. Organisers extend it by changing the date. */
export function registrationDeadlinePassed(event: Pick<CampusEvent, 'registrationDeadline'>, now = Date.now()): boolean {
  const closes = registrationDeadlineTime(event.registrationDeadline);
  return closes !== null && now >= closes;
}

export const EVENT_DATE_LABEL = 'Dates to be announced';

const SHARED_ELIGIBILITY =
  'Open to all college students in teams of 3 to 5 members, including the team leader. Individual participation is not allowed, and female participants are not mandatory for team formation. A valid College/Institution ID card is mandatory at campus check-in.';

/** The brochure lists one set of prizes for the whole event, not one per track. */
export const EVENT_PRIZE_POOL = 35000;
const EVENT_PRIZES: PrizeTier[] = [
  { position: '1st Prize', cashPrize: 15000, award: 'With internship' },
  { position: '2nd Prize', cashPrize: 13000, award: '' },
  { position: '3rd Prize', cashPrize: 7000, award: '' },
];

const JUDGING_CRITERIA = [
  'Innovation (20%)',
  'Technical Implementation (20%)',
  'Economic Feasibility (20%)',
  'Impact and Practical Usefulness (15%)',
  'User Experience and Interface (10%)',
  'Data Security and Privacy (10%)',
  'Responsible AI (5%)',
];

/** What the brochure makes public before the full statements are released. */
function teaserRules(trackTitle: string, teaser: string): StatementRules {
  return {
    innovationFocus: '',
    problemBackground: teaser,
    challengeSummary: teaser,
    functionalRequirements: [],
    deliverables: [
      { title: 'A prototype', detail: 'Build it together as a team, and show how it solves a heritage challenge.' },
      { title: 'A live demo (7–10 minutes)', detail: 'Follow one example from start to finish.' },
    ],
    successVision: '',
    dataConsentNote: '',
    stages: [
      {
        stageNumber: '01',
        name: 'Team Registration & Verification',
        formatAndTeams: trackTitle,
        advancement: 'Register your team for free and receive your Team Check-in QR once the organisers verify it.',
      },
      {
        stageNumber: '02',
        name: 'Pre-event Workshop',
        formatAndTeams: '29 January 2027',
        advancement: 'The full problem statements are released.',
      },
      {
        stageNumber: '03',
        name: 'Hackathon & Live Demo',
        formatAndTeams: '7–10 minute live demonstration per team',
        advancement: 'Build your prototype and follow one example from start to finish.',
      },
    ],
    specialRules: ['All participants must carry a valid College/Institution photo ID card to campus check-in.'],
  };
}

/** Built-in tracks as visitors may see them before release. The full statements live in server/problemStatements.ts. */
export const DEFAULT_EVENTS: CampusEvent[] = [
  {
    id: 'evt-genbridge',
    slug: GENBRIDGE_SLUG,
    title: 'GenBridge — Knowledge That Must Not Disappear',
    subtitle: 'Living heritage: skills, stories and local expressions can fade when fewer young people learn from artisans and elders.',
    trackTitle: 'Problem Statement 1',
    eventType: 'hackathon_team',
    maxTeams: 30,
    baseFee: 0,
    lunchFee: 0,
    prizePoolTotal: EVENT_PRIZE_POOL,
    prizeBreakdown: EVENT_PRIZES,
    qrImageUrl: '',
    upiVpa: '',
    upiPayeeName: 'Srusti Academy of Management and Technology',
    eventDateLabel: HACKATHON_DATE_LABEL,
    registrationDeadline: REGISTRATION_DEADLINE_LABEL,
    venueLabel: DEFAULT_VENUE,
    isOpen: true,
    statementLocked: true,
    rulesJson: {
      codePrefix: 'THGB',
      teamSizeLabel: '3 to 5 Members (Member 1 = Team Leader)',
      eligibilitySummary: SHARED_ELIGIBILITY,
      ...teaserRules(
        'Problem Statement 1',
        'A craft can survive for centuries yet disappear in a generation. When fewer young people learn directly from artisans and elders, skills, stories and local expressions can fade with them.'
      ),
      evaluationCriteria: JUDGING_CRITERIA,
    },
  },
  {
    id: 'evt-heritagepulse',
    slug: HERITAGEPULSE_SLUG,
    title: 'HeritagePulse — Protect What Makes Us Unique',
    subtitle: 'Built heritage: early signs of damage to a monument are easy to miss, leaving less time to protect what remains.',
    trackTitle: 'Problem Statement 2',
    eventType: 'hackathon_team',
    maxTeams: 30,
    baseFee: 0,
    lunchFee: 0,
    prizePoolTotal: EVENT_PRIZE_POOL,
    prizeBreakdown: EVENT_PRIZES,
    qrImageUrl: '',
    upiVpa: '',
    upiPayeeName: 'Srusti Academy of Management and Technology',
    eventDateLabel: HACKATHON_DATE_LABEL,
    registrationDeadline: REGISTRATION_DEADLINE_LABEL,
    venueLabel: DEFAULT_VENUE,
    isOpen: true,
    statementLocked: true,
    rulesJson: {
      codePrefix: 'THHP',
      teamSizeLabel: '3 to 5 Members (Member 1 = Team Leader)',
      eligibilitySummary: SHARED_ELIGIBILITY,
      ...teaserRules(
        'Problem Statement 2',
        'Weather and heavy footfall can gradually wear away the details of a monument. Early signs of damage are easy to miss, leaving less time to protect what remains.'
      ),
      evaluationCriteria: JUDGING_CRITERIA,
    },
  },
];

const OUTDATED_VENUES = [
  'MCA Department, SAMT Campus, Bhubaneswar',
  'Srusti Academy of Management & Technology',
  'Srusti Academy of Management and Technology Campus',
];

/** Venue and date as shown to visitors: replaces only the old built-in values of the two hackathon tracks. */
export function currentSchedule(slug: string, venueLabel: string, eventDateLabel: string) {
  if (!hasRegistrationCapacityLimit(slug)) return { venueLabel, eventDateLabel };
  return {
    venueLabel: OUTDATED_VENUES.includes(venueLabel) ? DEFAULT_VENUE : venueLabel,
    eventDateLabel: !eventDateLabel || eventDateLabel === EVENT_DATE_LABEL ? HACKATHON_DATE_LABEL : eventDateLabel,
  };
}

/**
 * Stored tracks were seeded before the official brochure. Swap the old seeded values for the current ones
 * when reading, and leave anything an organiser has since edited in the admin desk untouched.
 */
export function withCurrentDetails(event: CampusEvent): CampusEvent {
  const current = DEFAULT_EVENTS.find((e) => e.slug === event.slug);
  if (!current || !event.rulesJson) return event;
  const rules = JSON.parse(JSON.stringify(event.rulesJson).replaceAll('5–7 minute', '7–10 minute')) as EventRulesConfig;
  if (rules.eligibilitySummary?.startsWith('3 to 5 team members (Team Leader')) rules.eligibilitySummary = SHARED_ELIGIBILITY;
  if (rules.evaluationCriteria?.some((c) => c.startsWith('Quality of README, 1–2 page design note'))) {
    rules.evaluationCriteria = JUDGING_CRITERIA;
  }
  const oldPrizes = event.prizePoolTotal === 15000 && event.prizeBreakdown?.[0]?.cashPrize === 8000;
  return {
    ...event,
    ...currentSchedule(event.slug, event.venueLabel, event.eventDateLabel),
    registrationDeadline: event.registrationDeadline?.startsWith('Open until') ? current.registrationDeadline : event.registrationDeadline,
    prizePoolTotal: oldPrizes ? current.prizePoolTotal : event.prizePoolTotal,
    prizeBreakdown: oldPrizes ? current.prizeBreakdown : event.prizeBreakdown,
    rulesJson: rules,
  };
}

/** Replaces a built-in track's stored statement with the brochure teaser. Tracks added by organisers are unchanged. */
export function lockStatement(event: CampusEvent): CampusEvent {
  const teaser = DEFAULT_EVENTS.find((e) => e.slug === event.slug);
  if (!teaser || !event.rulesJson) return event;
  return {
    ...event,
    subtitle: teaser.subtitle,
    statementLocked: true,
    rulesJson: {
      ...teaser.rulesJson,
      codePrefix: event.rulesJson.codePrefix,
      teamSizeLabel: event.rulesJson.teamSizeLabel,
      eligibilitySummary: event.rulesJson.eligibilitySummary,
      evaluationCriteria: event.rulesJson.evaluationCriteria,
    },
  };
}

/** "Innovation (20%)" → ["Innovation", 20]. Criteria without a weight are listed as plain text. */
export function splitWeight(text: string): [string, number | null] {
  const match = text.match(/^(.*?)\s*\((\d+)%\)$/);
  return match ? [match[1], Number(match[2])] : [text, null];
}
