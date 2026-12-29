# TechHack 3.0 registration update

The existing registration flow now collects project information and the team leader’s extended profile, creates a roster for the selected team size, and requires the leader to acknowledge the rules in a dialog before submission. The confirmation page repeats the rules. The organiser dashboard and spreadsheet exports include the new information and the server-recorded acknowledgement time.

The implementation retains the current configuration of free registration and teams of 3–5. Dates, prizes, venue, eligibility and track requirements come from the event configuration. The supplied TechHack 3.0 branding image contains no additional event dates or rules.

## Deployment

Apply `supabase/migrations/20261220_registration_details.sql` to the target Supabase database before deploying the updated application. It adds a JSONB column with an empty-object default and preserves existing registrations. New installations include the column in `supabase/schema.sql`. Local JSON storage requires no migration.

This workspace update does not apply changes to a hosted database or deploy the website.

## Behaviour

- Closing the dialog without acknowledging it keeps submission disabled.
- The server validates the current rules version and explicit acceptance, and records the acceptance timestamp itself.
- Drafts include the new fields. Older incomplete drafts return to the details step.
- Changing tracks clears the rules acknowledgement.
- Reducing the team size warns before removing entered member details.
- All details can be reviewed and edited before submission. After submission, corrections currently require contacting the organisers. A self-service project revision flow is not included.

## Verification

The automated suite covers field validation, invalid URLs and options, persistence through the registration API, rules-version rejection, and existing registration workflows. Browser checks use synthetic participants and isolated local storage with email delivery disabled. Desktop and mobile captures are under `output/playwright/`.

## Participant details update

Every participant now has a contact number, WhatsApp number with a Same as contact number checkbox, email, gender, course/branch, year/semester, state, city, T-shirt size and optional profile URL. The leader contact step seeds the leader card, and edits in that card update the team contact.

Apply `supabase/migrations/20261220_participant_profiles.sql` before deploying this update. Each member’s profile is stored in `team_members.participant_profile`. Earlier records remain readable. Participant profiles are included in organiser views and exports.

The academic options are MCA, B.Tech / B.E., BCA and Others. Colleges use explicit selection, with a separate custom-name input under Other. Locations use the documented India dataset in `src/data/indiaLocations.NOTICE.md`, including a custom-town fallback.

Participant validation now displays a summary and focuses the first invalid field. New submissions cannot bypass required member details.

## WhatsApp group and deadline update

- After submitting, the team leader must confirm joining the official WhatsApp group. The confirmation page stays on that step after a reload, and Track status asks for it too. The website's check-in pass stays locked until it is confirmed. Earlier teams must confirm as well.
- WhatsApp cannot report who joined, so this is a self-confirmation. Organisers can compare numbers with the group and mark a team as joined or not joined in the admin desk.
- The confirmation time is stored as `whatsappJoinedAt` in `registration_details`. No migration is needed.
- Registration closes by itself at the end of the deadline day (IST). To extend it, change "Registration closes" under Tracks & settings. A label without a full date does not close registration.

## Organiser controls update

- **Problem statements** (Tracks & settings): open by date, unlock now, or keep locked. The choice is stored in `app_settings`. If it cannot be read, the PDF stays closed. The interactive demos are chosen at build time, so redeploy after an early unlock to show them.
- **Announcements**: preview the real email and website version, then publish. Email goes out in batches of six, each address once; failed addresses can be retried. "Sent" means the mail server accepted the message.
- **System check**: tests the database, registration, statement lock, email login, QR pass and the public website every 30 seconds without sending email.
- New tables `app_settings`, `announcements` and `announcement_deliveries` are created automatically on PostgreSQL. These controls are not available with Supabase storage.

## Automatic team email

- A successful submission emails the leader and privately copies the registered roster. The QR contains the Team ID for the admin and volunteer scanners. It works at check-in once the team is verified and assigned a confirmed slot. Decisions appear in Track Status, and organisers can still send a status email from the team record.
- When the two built-in problem statements open, eligible teams receive a separate email with a PDF link and the same campus check-in QR pass. Organisers can see delivery results and retry failed addresses in Announcements.
- On Vercel, configure a server-only `CRON_SECRET` alongside `DATABASE_URL` and SMTP. The scheduled check runs daily at 05:00 UTC (10:30 IST, within the scheduled hour on Hobby). An organiser unlock starts delivery immediately. The standalone production server checks once a minute.
