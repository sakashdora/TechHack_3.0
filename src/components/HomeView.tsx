import { useEffect, useRef } from 'react';
import { ACADEMY_ADDRESS, HACKATHON_DATE_LABEL } from '../lib/academy';
import { EVENT_DATE_LABEL, registrationDeadlinePassed, registrationDeadlineTime, type CampusEvent } from '../lib/defaultEvents';
import { STATEMENT_RELEASE_LABEL } from '../lib/statementRelease';
import { scrollToSection } from '../lib/smoothScroll';
import { isFreeRegistration } from '../lib/hackathonRules';
import { useRevealOnScroll } from '../lib/motion';
import { spaLinkProps, type AppRoute } from './Navbar';
import { Loader } from './home/Loader';
import { LandingHero } from './home/LandingHero';
import { HeritageShowcase, HeritageStory } from './home/HeritageShowcase';
import { Announcements } from './Announcements';
import { InfoDesk } from './home/InfoDesk';
import { HomeFaq } from './home/HomeFaq';
import { Journey } from './home/Journey';
import { PrizeShowcase } from './home/PrizeShowcase';
import { TrackChooser } from './home/TrackChooser';
import '../styles/home.css';

interface HomeViewProps {
  events: CampusEvent[];
  onNavigate: (next: AppRoute) => void;
}

export function HomeView({ events, onNavigate }: HomeViewProps) {
  const page = useRef<HTMLElement>(null);
  const primary = events[0];
  useRevealOnScroll(page);

  // Honour deep links such as /#tracks once the page has rendered.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id) return;
    const timer = window.setTimeout(() => scrollToSection(id), 60);
    return () => window.clearTimeout(timer);
  }, []);

  const fee = primary?.baseFee ?? 0;
  const free = isFreeRegistration(primary);
  const configuredDateLabel = primary?.eventDateLabel;
  const dateLabel = configuredDateLabel && configuredDateLabel !== EVENT_DATE_LABEL
    ? configuredDateLabel
    : HACKATHON_DATE_LABEL;
  const venueLabel = primary?.venueLabel || ACADEMY_ADDRESS;
  const locked = events.some((event) => event.statementLocked);
  const openEvents = events.filter((event) => event.isOpen && !event.registrationFull && !registrationDeadlinePassed(event));
  const registerLabel = openEvents.length > 0 ? 'Register for Hackathon' : 'Explore challenges';
  const deadlines = new Set(openEvents.map((event) => registrationDeadlineTime(event.registrationDeadline)));
  const [sharedDeadline] = deadlines;
  const registrationDeadline = deadlines.size === 1 ? sharedDeadline ?? null : null;
  const publishedDeadlines = new Set(events.map((event) => registrationDeadlineTime(event.registrationDeadline)));
  const [publishedDeadline] = publishedDeadlines;

  const journey = [
    {
      title: 'Pick a challenge',
      text: locked ? 'Choose GenBridge or HeritagePulse before the full statements are released.' : 'Read the problem statements and pick a challenge for your team.',
      href: '#tracks',
      action: 'Compare challenges',
    },
    {
      title: 'Register your team',
      text: free ? 'Form a team of 3–5. Registration is free.' : `3–5 members. ₹${fee} per team.`,
      deadline: registrationDeadline !== null ? openEvents[0]?.registrationDeadline : undefined,
      href: '#tracks',
      action: 'Choose a track to register',
    },
    free
      ? { title: 'Get verified', text: 'The organizers review your team and confirm its slot.' }
      : { title: 'Pay and upload proof', text: 'Pay by UPI and upload the screenshot. The organizers verify it.' },
    {
      title: 'Pre-event workshop',
      text: 'The full problem statements are released at the workshop.',
      deadline: STATEMENT_RELEASE_LABEL,
      href: '/pre-event-workshop.ics',
      action: 'Add workshop to calendar',
      download: true,
    },
    { title: 'Check in', text: 'Download your QR pass from Track status and bring your college photo ID.', href: '/track', action: 'Track status' },
    { title: 'Build and demo', text: 'Show your prototype in a 7–10 minute live demo.' },
  ];

  const faqs = [
    {
      q: 'What is the Virasat theme about?',
      a: 'Odisha’s crafts and stories can fade when they are not passed on, and old temples take monsoon damage before anyone logs it. Your team builds software that helps protect one of them.',
    },
    {
      q: 'Who can take part?',
      a: primary?.rulesJson.eligibilitySummary ||
        'Teams of 3 to 5 members. A valid college or institution ID card is mandatory at campus check-in.',
    },
    {
      q: 'How much does it cost?',
      a: free
        ? 'Nothing — registration is completely free. There is no payment step.'
        : `₹${fee} per team. Payment is made by UPI and the screenshot is uploaded during registration.`,
    },
    {
      q: 'How do I know my registration is confirmed?',
      a: free
        ? 'The organising desk reviews every registration and confirms your slot. Check progress any time on the Track Status page with your Team Registration ID or the team leader’s mobile number.'
        : 'The organising desk verifies your payment proof. Check progress any time on the Track Status page with your Team Registration ID or the team leader’s mobile number. If the proof needs correcting, you can re-upload it there.',
    },
    {
      q: 'What do we need on the day?',
      a: 'Your team check-in QR pass (downloadable from Track Status after verification) and a valid college photo ID card for every member.',
    },
    locked ? {
      q: 'When do we get the full problem statement?',
      a: `It is released at the pre-event workshop on ${STATEMENT_RELEASE_LABEL}. You can choose your challenge and register before then.`,
    } : {
      q: 'Can we use real community recordings or site data?',
      a: primary?.rulesJson.dataConsentNote ||
        'Use sample data in your repository. Real recordings and site data need the consent of the people and authorities concerned.',
    },
  ];

  return (
    <main id="main-content" className="home landing" ref={page} tabIndex={-1}>
      <Loader />
      <div className="scroll-progress" aria-hidden="true" />
      <LandingHero dateLabel={dateLabel} registerLabel={registerLabel}
        feeLabel={free ? 'Free registration' : `₹${fee} per team`} registrationDeadline={registrationDeadline} />
      <HeritageShowcase />
      <Announcements />
      <TrackChooser events={events} onNavigate={onNavigate} />
      <PrizeShowcase events={events} onNavigate={onNavigate} />
      <Journey steps={journey} />
      <HeritageStory />
      <InfoDesk venueLabel={venueLabel} dateLabel={dateLabel}
        registrationClose={publishedDeadlines.size === 1 ? publishedDeadline ?? null : null} onNavigate={onNavigate} />
      <HomeFaq items={faqs} free={free} onNavigate={onNavigate} />
      <p className="px-4 pb-12 pt-2 text-center text-sm">
        Looking for last time?{' '}
        <a className="font-semibold underline underline-offset-4" {...spaLinkProps({ page: 'legacy' }, onNavigate)}>See TechHack 2.0</a>
      </p>
    </main>
  );
}
