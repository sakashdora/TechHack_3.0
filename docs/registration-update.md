# TechHack 3.0 registration update

The existing registration flow now collects project information and the team leader’s extended profile, creates a roster for the selected team size, and requires the leader to acknowledge the rules in a dialog before submission. The confirmation page repeats the rules. The organiser dashboard and spreadsheet exports include the new information and the server-recorded acknowledgement time.

The implementation retains the current configuration of free registration and teams of 2–5. Dates, prizes, venue, eligibility and track requirements come from the event configuration. The supplied TechHack 3.0 branding image contains no additional event dates or rules.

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
