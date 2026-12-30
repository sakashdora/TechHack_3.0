# TechHack 3.0 homepage redesign

## Implementation

- Used the supplied cosmic artwork and reference layout for the co-branded navigation, cinematic hero, slanted heritage photographs and light content sections. The original logo artwork is displayed proportionally.
- Centralized the official palette, typography, spacing, radii, elevation and motion values in [design-tokens.css](../src/styles/design-tokens.css). The homepage uses local WOFF2 subsets of Space Grotesk, Plus Jakarta Sans, Inter and Noto Sans Oriya. The font licenses are included alongside the assets.
- Separated the [hero](../src/components/home/LandingHero.tsx), [heritage features](../src/components/home/HeritageShowcase.tsx), [challenge chooser](../src/components/home/TrackChooser.tsx), [judging and preparation](../src/components/home/Evaluation.tsx), [journey](../src/components/home/Journey.tsx), [information desk](../src/components/home/InfoDesk.tsx) and [FAQ](../src/components/home/HomeFaq.tsx) into components.
- Kept the official event details and existing registration, problem statement, status, volunteer and admin routes. The registration countdown uses the shared configured deadline at the end of the calendar day in IST. When open challenges do not share a dated deadline, the timer labels the hackathon start instead.
- Prioritized the responsive WebP hero, deferred the official update QR and footer animation until near the viewport, and kept below-the-fold images lazy-loaded. The original WhatsApp destination and interactive Boita Bandana footer are preserved.
- Kept the countdown, tabs, FAQ and mobile navigation keyboard accessible. The homepage uses native smooth scrolling and reduced-motion fallbacks.

## Validation

| Check | Coverage |
| --- | --- |
| Type checking and production build | TypeScript, the Vite client bundle and the bundled server entry |
| Automated tests | Public event and registration lifecycle, statement release, status lookup, check-in, validation and related workflows |
| Native API smoke test | Native Node entry, JSON health response and protected route authorization |
| Chrome responsive checks | 320, 375, 390, 768, 1024, 1440 and 1920 px |
| Chrome interaction checks | Navigation targets, challenge keyboard tabs, registration route, guidelines, FAQ, photo viewer, mobile menu and footer lamp |
| Source data checks | Countdown compared with 15 January 2027 end-of-day IST, displayed prize tiers checked, and rendered official QR decoded and compared with its configured destination |

The Chrome checks used the production assets and an isolated local API store. The tests exercised registration and check-in locally. Live database, email delivery and third-party services were outside the validation environment.

## Lighthouse

Lighthouse 13.9.1 audited the local production build using its default mobile and desktop profiles. The local preview served compressed HTML, CSS and JavaScript to represent normal production delivery.

| Profile | Performance | Accessibility | Largest Contentful Paint | Cumulative Layout Shift |
| --- | ---: | ---: | ---: | ---: |
| Mobile | 91 | 100 | 2.0 s | 0 |
| Desktop | 98 | 100 | 0.7 s | 0.001 |

The final automated accessibility audits reported no failing checks. A manual assistive-technology audit and production field measurements remain unverified.
