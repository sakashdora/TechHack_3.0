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
  rulesJson: EventRulesConfig;
}

export const GENBRIDGE_SLUG = 'genbridge';
export const HERITAGEPULSE_SLUG = 'heritagepulse';

export function hasRegistrationCapacityLimit(slug: string): boolean {
  return slug === GENBRIDGE_SLUG || slug === HERITAGEPULSE_SLUG;
}

export const EVENT_DATE_LABEL = 'Dates to be announced';

const SHARED_CONSENT_NOTE =
  'Teams should use sample data for their repository. Real community recordings and site data should be used only with the consent of the people and authorities concerned.';

const SHARED_ELIGIBILITY =
  '3 to 5 team members (Team Leader + 2 members required, up to 2 additional members). Valid College/Institution ID card mandatory at campus check-in.';

export const DEFAULT_EVENTS: CampusEvent[] = [
  {
    id: 'evt-genbridge',
    slug: GENBRIDGE_SLUG,
    title: 'GenBridge — Knowledge That Must Not Disappear',
    subtitle: 'A living, multilingual cultural knowledge repository rather than a static digital archive.',
    trackTitle: 'Problem Statement 1',
    eventType: 'hackathon_team',
    maxTeams: 30,
    baseFee: 0,
    lunchFee: 0,
    prizePoolTotal: 15000,
    prizeBreakdown: [
      { position: '1st Position (Winner)', cashPrize: 8000, award: 'Winner Trophy & Certificates' },
      { position: '2nd Position (Runner-Up)', cashPrize: 5000, award: 'Runner-Up Trophy & Certificates' },
      { position: 'Best Live Demo / Social Impact', cashPrize: 2000, award: 'Special Jury Recognition' },
    ],
    qrImageUrl: '',
    upiVpa: '',
    upiPayeeName: 'Srusti Academy of Management and Technology',
    eventDateLabel: EVENT_DATE_LABEL,
    registrationDeadline: 'Open until 30 team slots fill',
    venueLabel: 'Srusti Academy of Management and Technology Campus',
    isOpen: true,
    rulesJson: {
      codePrefix: 'THGB',
      teamSizeLabel: '3 to 5 Members (Member 1 = Team Leader)',
      eligibilitySummary: SHARED_ELIGIBILITY,
      innovationFocus: 'A living, multilingual knowledge repository rather than a static digital archive.',
      problemBackground:
        'Traditional crafts, local agricultural practices, indigenous architecture, regional dialects and oral histories hold valuable knowledge. Much of it is passed down by word of mouth, is undocumented, and is held by a few elders or artisans. As younger generations move away from these practices, the knowledge is at risk of being lost, and where it has been recorded, it is often scattered, unorganised or inaccessible to the people it matters most to.',
      challengeSummary:
        'Create an AI-powered platform that captures knowledge from local communities through voice, images and video, organises it into a searchable knowledge base, and lets people explore it in their own language.',
      functionalRequirements: [
        'Multi-format capture: record or upload voice, images and video, with details such as who shared it, place, date and topic.',
        'Transcription and translation: convert speech to text, including regional languages and dialects, and translate between at least two languages.',
        'Auto-organisation: tag and group entries by category (craft, agriculture, architecture, language, oral history), place, people and practice.',
        'Smart search: find knowledge by keyword, topic or natural-language question, in the user’s own language.',
        'Linked entries: connect related content, for example a craft with its tools, materials and the artisan who shared it.',
        'Source and consent: every entry shows its contributor and records consent for use and sharing.',
        'Easy contribution: a simple interface that works for non-technical contributors and on low-end devices.',
        'Browse and explore view: let younger users discover the knowledge through stories, maps or timelines.',
      ],
      deliverables: [
        {
          title: 'Working prototype',
          detail: 'Captures at least voice and one other format, and supports search in two languages.',
        },
        {
          title: 'Source code & README',
          detail: 'Complete source code with a README for running it on a normal laptop.',
        },
        {
          title: 'Short design note (1–2 pages)',
          detail: 'Covers approach, tools used, and known limitations.',
        },
        {
          title: 'Live demo (5–7 minutes)',
          detail: 'Shows one piece of knowledge going end-to-end from capture to search.',
        },
      ],
      successVision:
        'A community elder can record what they know in their own language, and a student elsewhere can find, understand and learn from it. The platform keeps knowledge alive, respects the people who shared it, and can grow into a reusable heritage archive for any region.',
      dataConsentNote: SHARED_CONSENT_NOTE,
      stages: [
        {
          stageNumber: '01',
          name: 'Team Registration & Verification',
          formatAndTeams: 'Up to 30 teams for Problem Statement 1',
          advancement: 'Register your team for free and receive your Team Check-in QR once the organisers verify it.',
        },
        {
          stageNumber: '02',
          name: 'Prototype Build & Design Note',
          formatAndTeams: 'On-campus / hackathon build sprint',
          advancement: 'Develop the prototype, prepare sample cultural entries with consent logs, README, and a 1–2 page design note.',
        },
        {
          stageNumber: '03',
          name: 'Live Demo & Jury Evaluation',
          formatAndTeams: '5–7 minute live presentation per team',
          advancement: 'Demonstrate one piece of knowledge flowing from capture to multilingual search before the evaluation panel.',
        },
      ],
      specialRules: [
        'All participants must carry a valid College/Institution photo ID card to campus check-in.',
        'Prototypes must capture at least voice and one other format, and support search in at least two languages.',
        'Every entry must record contributor attribution and explicit consent for use and sharing.',
        SHARED_CONSENT_NOTE,
      ],
      evaluationCriteria: [
        'End-to-end capture, transcription/translation, and two-language search accuracy',
        'Accessibility for non-technical contributors and low-end devices',
        'Clarity of source attribution, consent tracking, and linked knowledge graph',
        'Quality of README, 1–2 page design note, and 5–7 minute live demonstration',
      ],
    },
  },
  {
    id: 'evt-heritagepulse',
    slug: HERITAGEPULSE_SLUG,
    title: 'HeritagePulse — Protect What Makes Us Unique',
    subtitle: 'AI-driven heritage risk assessment and preservation planning.',
    trackTitle: 'Problem Statement 2',
    eventType: 'hackathon_team',
    maxTeams: 30,
    baseFee: 0,
    lunchFee: 0,
    prizePoolTotal: 15000,
    prizeBreakdown: [
      { position: '1st Position (Winner)', cashPrize: 8000, award: 'Winner Trophy & Certificates' },
      { position: '2nd Position (Runner-Up)', cashPrize: 5000, award: 'Runner-Up Trophy & Certificates' },
      { position: 'Best Live Demo / Analytical Rigour', cashPrize: 2000, award: 'Special Jury Recognition' },
    ],
    qrImageUrl: '',
    upiVpa: '',
    upiPayeeName: 'Srusti Academy of Management and Technology',
    eventDateLabel: EVENT_DATE_LABEL,
    registrationDeadline: 'Open until 30 team slots fill',
    venueLabel: 'Srusti Academy of Management and Technology Campus',
    isOpen: true,
    rulesJson: {
      codePrefix: 'THHP',
      teamSizeLabel: '3 to 5 Members (Member 1 = Team Leader)',
      eligibilitySummary: SHARED_ELIGIBILITY,
      innovationFocus: 'AI-driven heritage risk assessment and preservation planning.',
      problemBackground:
        'Heritage sites face different risks from weather, visitor pressure, structural deterioration and changing land use. Authorities often lack a unified way to understand which sites are most vulnerable and where preservation effort is most urgently needed. Inspection data, old photographs, weather records and visitor numbers usually sit in separate places, so decisions tend to be reactive.',
      challengeSummary:
        'Build an AI platform that analyses historical photographs, current site images, weather patterns and visitor data to identify potential deterioration, estimate preservation priorities, and help balance tourism with heritage protection.',
      functionalRequirements: [
        'Data input: upload and manage site details, historical and current images, weather data and visitor counts.',
        'Change detection: compare old and new images of the same site and highlight visible deterioration such as cracks, erosion, discolouration or vegetation growth.',
        'Risk scoring: combine image findings, weather exposure and visitor pressure into a risk score for each site, with the reasons shown.',
        'Priority ranking: rank sites by urgency and suggest where preservation effort should go first.',
        'Visitor balancing: estimate a safe visitor level for each site and suggest measures such as time slots or limits when it is exceeded.',
        'Dashboard: show all sites on a map or list with risk levels, trends and alerts.',
        'Explanations: every score and recommendation states what evidence it is based on.',
        'Report export: generate a short preservation summary for a chosen site.',
      ],
      deliverables: [
        {
          title: 'Working prototype',
          detail: 'Processes sample images and data for at least three sites and produces risk scores and a priority ranking.',
        },
        {
          title: 'Source code & README',
          detail: 'Complete source code with a README for running it on a normal laptop.',
        },
        {
          title: 'Short design note (1–2 pages)',
          detail: 'Covers the method, data used, and limitations.',
        },
        {
          title: 'Live demo (5–7 minutes)',
          detail: 'Shows one site’s deterioration being detected and its priority being explained.',
        },
      ],
      successVision:
        'Heritage authorities get a clear, evidence-based view of which sites need attention first and why and can plan preservation and tourism together. The platform helps protect irreplaceable sites before damage becomes irreversible and can be adapted to any region or monument.',
      dataConsentNote: SHARED_CONSENT_NOTE,
      stages: [
        {
          stageNumber: '01',
          name: 'Team Registration & Verification',
          formatAndTeams: 'Up to 30 teams for Problem Statement 2',
          advancement: 'Register your team for free and receive your Team Check-in QR once the organisers verify it.',
        },
        {
          stageNumber: '02',
          name: 'Prototype Build & Design Note',
          formatAndTeams: 'On-campus / hackathon build sprint',
          advancement: 'Process sample data and historical/current images for at least three sites; prepare README and a 1–2 page design note.',
        },
        {
          stageNumber: '03',
          name: 'Live Demo & Jury Evaluation',
          formatAndTeams: '5–7 minute live presentation per team',
          advancement: 'Show one site’s deterioration detection, explainable risk score, visitor balancing, and preservation report export.',
        },
      ],
      specialRules: [
        'All participants must carry a valid College/Institution photo ID card to campus check-in.',
        'Prototypes must evaluate at least three sample heritage sites with image comparison, weather/visitor risk scoring, and report export.',
        'Every risk score and recommendation must explicitly cite the underlying visual, weather, or visitor evidence.',
        SHARED_CONSENT_NOTE,
      ],
      evaluationCriteria: [
        'Visual change detection quality across historical and current site photos',
        'Explainability of composite risk scoring, priority ranking, and visitor balancing',
        'Dashboard clarity and preservation summary report export',
        'Quality of README, 1–2 page design note, and 5–7 minute live demonstration',
      ],
    },
  },
];
