import { INDIA_LOCATIONS } from '../data/indiaLocations';
import { GENDERS, emptyParticipantProfile, type ParticipantProfile } from '../lib/participantProfile';
import { cleanPhoneInput } from '../lib/numericInput';

export function ParticipantProfileFields({
  value,
  prefix,
  errors,
  leader = false,
  onChange,
}: {
  value?: ParticipantProfile;
  prefix: string;
  errors: Record<string, string>;
  /** The leader's phone and email are already entered with the team details. */
  leader?: boolean;
  onChange: (profile: ParticipantProfile) => void;
}) {
  const profile = { ...emptyParticipantProfile(), ...value };
  const state = INDIA_LOCATIONS.find((s) => s.name === profile.state);

  function update(patch: Partial<ParticipantProfile>) {
    const next = { ...profile, ...patch };
    if (next.whatsappSame) next.whatsappPhone = next.contactPhone;
    onChange(next);
  }

  function field(
    key: keyof ParticipantProfile,
    label: string,
    options?: readonly string[],
    type = 'text',
    placeholder?: string
  ) {
    const id = `${prefix}-${key}`;
    const error = errors[`${prefix}_${key}`];
    const props = {
      id,
      'aria-required': key !== 'profileUrl',
      value: String(profile[key]),
      'aria-invalid': Boolean(error),
      'aria-describedby': error ? `${id}-error` : undefined,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
        update({ [key]: type === 'tel' ? cleanPhoneInput(e.target.value) : e.target.value }),
    };
    return (
      <div>
        <label htmlFor={id}>
          {label}
          {key === 'profileUrl' ? ' (optional)' : ' *'}
        </label>
        {options ? (
          <select {...props}>
            <option value="">Select an option</option>
            {options.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        ) : (
          <input
            {...props}
            type={type}
            inputMode={type === 'tel' ? 'numeric' : undefined}
            placeholder={placeholder}
            maxLength={type === 'tel' ? 10 : key === 'profileUrl' ? 500 : 120}
          />
        )}
        {error && (
          <p id={`${id}-error`} className="text-red-600">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="reg-extra participant-profile">
      <h4>Contact &amp; personal details</h4>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          {!leader && field('contactPhone', 'Contact number', undefined, 'tel', '10-digit mobile number')}
          <label className="participant-same">
            <input
              type="checkbox"
              checked={profile.whatsappSame}
              onChange={(e) => update({ whatsappSame: e.target.checked })}
            />
            {leader ? 'WhatsApp is on the leader’s contact number' : 'WhatsApp is on this number'}
          </label>
          {!profile.whatsappSame && (
            <div className="mt-3">{field('whatsappPhone', 'WhatsApp number', undefined, 'tel', '10-digit WhatsApp number')}</div>
          )}
        </div>
        {!leader && field('email', 'Email address', undefined, 'email', 'member@college.edu.in')}
        {field('gender', 'Gender', GENDERS)}
        {field('department', 'Course / branch / department', undefined, 'text', 'e.g. MCA, CSE, BCA')}
        {field('yearSemester', 'Year / semester', undefined, 'text', 'e.g. 2nd Year / 3rd Sem')}
        <div>
          <label htmlFor={`${prefix}-state`}>State / union territory *</label>
          <select
            id={`${prefix}-state`}
            aria-required="true"
            value={profile.state}
            aria-invalid={Boolean(errors[`${prefix}_state`])}
            onChange={(e) => update({ state: e.target.value, city: '', otherCity: false })}
          >
            <option value="">Select a state or union territory</option>
            {[...INDIA_LOCATIONS]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((s) => (
                <option key={s.code}>{s.name}</option>
              ))}
          </select>
          {errors[`${prefix}_state`] && <p className="text-red-600">{errors[`${prefix}_state`]}</p>}
        </div>
        <div>
          <label htmlFor={`${prefix}-city-select`}>City *</label>
          <select
            id={`${prefix}-city-select`}
            aria-required="true"
            disabled={!state}
            value={profile.otherCity ? '__other' : profile.city}
            aria-invalid={Boolean(errors[`${prefix}_city`] && !profile.otherCity)}
            onChange={(e) =>
              update({
                city: e.target.value === '__other' ? '' : e.target.value,
                otherCity: e.target.value === '__other',
              })
            }
          >
            <option value="">{state ? 'Select your city' : 'Select a state first'}</option>
            {state?.cities.map((city) => (
              <option key={city}>{city}</option>
            ))}
            <option value="__other">Other city / town</option>
          </select>
          {profile.otherCity && (
            <>
              <label htmlFor={`${prefix}-city`} className="mt-3">
                Enter city / town *
              </label>
              <input
                id={`${prefix}-city`}
                value={profile.city}
                maxLength={120}
                placeholder="Write your city or town"
                aria-required="true"
                aria-invalid={Boolean(errors[`${prefix}_city`])}
                onChange={(e) => update({ city: e.target.value })}
              />
            </>
          )}
          {errors[`${prefix}_city`] && <p className="text-red-600">{errors[`${prefix}_city`]}</p>}
        </div>
        {field('profileUrl', 'GitHub / portfolio / LinkedIn URL', undefined, 'url', 'https://...')}
      </div>
    </div>
  );
}
