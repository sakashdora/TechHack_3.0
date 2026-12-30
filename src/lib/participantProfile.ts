import { INDIA_LOCATIONS } from '../data/indiaLocations.js';
import { isValidEmail } from './hackathonRules.js';

export const GENDERS = ['Male', 'Female', 'Other', 'Prefer not to say'] as const;
export const TSHIRT_SIZES = ['S', 'M', 'L', 'XL', 'XXL', 'XXXL'] as const;
export const ACADEMIC_PROGRAMS = ['MCA', 'B.Tech / B.E.', 'BCA', 'Others'] as const;
export const PROFILE_COLUMNS = [
  ['contactPhone', 'Contact number'], ['whatsappPhone', 'WhatsApp number'], ['email', 'Email'],
  ['gender', 'Gender'], ['department', 'Course / branch / department'], ['yearSemester', 'Year / semester'],
  ['state', 'State / union territory'], ['city', 'City'], ['tshirtSize', 'T-shirt size'], ['profileUrl', 'GitHub / portfolio / LinkedIn URL'],
] as const;
export interface ParticipantProfile {
  contactPhone: string; whatsappPhone: string; whatsappSame: boolean; email: string;
  gender: string; department: string; yearSemester: string; state: string; city: string;
  otherCity: boolean; tshirtSize: string; profileUrl: string;
}
export const emptyParticipantProfile = (): ParticipantProfile => ({
  contactPhone: '', whatsappPhone: '', whatsappSame: true, email: '', gender: '', department: '',
  yearSemester: '', state: '', city: '', otherCity: false, tshirtSize: '', profileUrl: '',
});
export function validateParticipantProfile(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object') return { contactPhone: 'Complete this participant’s contact and personal details.' };
  const p = value as Record<string, unknown>;
  const errors: Record<string, string> = {};
  for (const [key, label] of PROFILE_COLUMNS) {
    if (key === 'tshirtSize') continue;
    if (typeof p[key] !== 'string' || (key !== 'profileUrl' && !(p[key] as string).trim())) errors[key] = `${label} is required.`;
    else if ((p[key] as string).length > (key === 'profileUrl' ? 500 : 120)) errors[key] = `${label} is too long.`;
  }
  if (typeof p.whatsappSame !== 'boolean') errors.whatsappPhone = 'Choose whether WhatsApp uses the contact number.';
  for (const key of ['contactPhone', 'whatsappPhone']) {
    if (typeof p[key] === 'string' && !/^[6-9]\d{9}$/.test(p[key] as string)) errors[key] = 'Enter a valid 10-digit Indian mobile number.';
  }
  if (p.whatsappSame === true && p.whatsappPhone !== p.contactPhone) errors.whatsappPhone = 'WhatsApp must match the contact number when “Same number” is checked.';
  if (typeof p.email === 'string' && !isValidEmail(p.email)) errors.email = 'Enter a valid email address.';
  if (!(GENDERS as readonly unknown[]).includes(p.gender)) errors.gender = 'Select a gender option.';
  // The form does not ask for a T-shirt size at the moment; earlier registrations may carry one.
  if (p.tshirtSize && !(TSHIRT_SIZES as readonly unknown[]).includes(p.tshirtSize)) errors.tshirtSize = 'Select a T-shirt size.';
  const state = INDIA_LOCATIONS.find(s => s.name === p.state);
  if (!state) errors.state = 'Select a state or union territory.';
  if (typeof p.otherCity !== 'boolean') errors.city = 'Select a city or choose Other city.';
  if (state && p.otherCity === false && !state.cities.includes(String(p.city))) errors.city = 'Select a city in the selected state.';
  if (typeof p.profileUrl === 'string' && p.profileUrl.trim()) {
    try { const url = new URL(p.profileUrl.trim()); if (!['https:', 'http:'].includes(url.protocol)) throw new Error(); }
    catch { errors.profileUrl = 'Enter a complete http or https URL.'; }
  }
  return errors;
}
export function validateParticipantProfiles(members: unknown): Record<string, string> {
  if (!Array.isArray(members)) return { members: 'Provide a valid team roster.' };
  return Object.assign({}, ...members.map(member => Object.fromEntries(Object.entries(validateParticipantProfile(member?.profile)).map(([key, error]) => [`member_${member?.slotRole}_${key}`, error]))));
}
export function normalizeParticipantProfile(profile: ParticipantProfile): ParticipantProfile {
  const result = { ...emptyParticipantProfile(), whatsappSame: profile.whatsappSame, otherCity: profile.otherCity };
  for (const [key] of PROFILE_COLUMNS) result[key] = (profile[key] ?? '').trim();
  result.email = result.email.toLowerCase();
  if (result.whatsappSame) result.whatsappPhone = result.contactPhone;
  return result;
}
