export const RULES_VERSION = 'techhack-3.0-v1';

export const CONDUCT_RULES = [
  'Respect every participant, organiser, mentor, judge and volunteer. Harassment, discrimination and abusive behaviour are unacceptable.',
  'Maintain discipline, follow organiser instructions and published schedules, and keep shared spaces clean. Handle campus equipment responsibly.',
  'Bring a valid College/Institution photo ID and your laptop, charger and any equipment needed for your project.',
  'Submit original work, credit external code, datasets and tools, and avoid plagiarism.',
  'Complete the selected track’s prototype, source code with README, design note and live demonstration requirements.',
  'Use sample data where possible. Obtain permission before using real community recordings, personal information or heritage-site data.',
  'Provide accurate registration details and tell the organisers about any corrections. The team leader must share these rules with every member.',
] as const;

export const DETAIL_FIELDS = [
  { key: 'experience', label: 'Previous hackathon experience', options: ['Yes', 'No'], required: true },
  { key: 'category', label: 'Project category', options: ['Web application', 'Mobile application', 'Desktop application', 'Hardware / IoT', 'Other'], required: true },
  { key: 'description', label: 'Short project description', multiline: true, max: 2000, required: true },
  { key: 'techStack', label: 'Planned technology stack', max: 300, required: true },
  { key: 'gender', label: 'Team leader’s gender', options: ['Male', 'Female', 'Other', 'Prefer not to say'], required: true },
  { key: 'department', label: 'Course / branch / department', max: 120, required: true },
  { key: 'yearSemester', label: 'Year / semester', max: 60, required: true },
  { key: 'city', label: 'City', max: 80, required: true },
  { key: 'state', label: 'State / union territory', max: 80, required: true },
  { key: 'tshirtSize', label: 'Team leader’s T-shirt size', options: ['S', 'M', 'L', 'XL', 'XXL', 'XXXL'], required: true },
  { key: 'profileUrl', label: 'GitHub / portfolio / LinkedIn URL', max: 500, required: false },
] as const;

export type DetailKey = typeof DETAIL_FIELDS[number]['key'];
export type RegistrationDetails = Record<DetailKey, string> & { rulesVersion: string; acceptedAt?: string };
export const emptyRegistrationDetails = (): RegistrationDetails => ({
  experience: '', category: '', description: '', techStack: '', gender: '', department: '',
  yearSemester: '', city: '', state: '', tshirtSize: '', profileUrl: '', rulesVersion: '',
});

export function validateRegistrationDetails(value: unknown, requireAcceptance = false): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { details: 'Complete the project and leader details.' };
  const data = value as Record<string, unknown>;
  const errors: Record<string, string> = {};
  for (const field of DETAIL_FIELDS) {
    const raw = data[field.key];
    if (typeof raw !== 'string') { errors[field.key] = `Enter ${field.label.toLowerCase()}.`; continue; }
    const text = raw.trim();
    if (field.required && !text) errors[field.key] = 'This field is required.';
    else if ('options' in field && !(field.options as readonly string[]).includes(text)) errors[field.key] = 'Select an available option.';
    else if ('max' in field && text.length > field.max) errors[field.key] = `Use ${field.max} characters or fewer.`;
  }
  if (typeof data.profileUrl === 'string' && data.profileUrl.trim()) {
    try {
      const url = new URL(data.profileUrl.trim());
      if (!['https:', 'http:'].includes(url.protocol) || !url.hostname.includes('.')) throw new Error();
    } catch { errors.profileUrl = 'Enter a complete http or https URL.'; }
  }
  if (requireAcceptance && data.rulesVersion !== RULES_VERSION) errors.rulesVersion = 'The team leader must acknowledge the current rules.';
  return errors;
}

export function normalizeRegistrationDetails(value: RegistrationDetails): RegistrationDetails {
  const result = emptyRegistrationDetails();
  for (const field of DETAIL_FIELDS) result[field.key] = value[field.key].trim();
  result.rulesVersion = value.rulesVersion;
  return result;
}
