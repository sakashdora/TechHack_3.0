import { ParticipantProfileFields } from './ParticipantProfileFields';
import { ACADEMIC_PROGRAMS } from '../lib/participantProfile';
import { Check, Trash2, Utensils } from 'lucide-react';
import { CollegePicker } from './CollegePicker';
import {
  MAX_ACADEMIC_LEVEL_LENGTH,
  MAX_COLLEGE_NAME_LENGTH,
  OTHER_ACADEMIC_LEVEL,
  type MemberInput,
} from '../lib/hackathonRules';

interface RegistrationMemberCardProps {
  member: MemberInput;
  label: string;
  complete: boolean;
  removable: boolean;
  errors: Record<string, string>;
  leaderCollege?: string;
  onChange: (patch: Partial<MemberInput>) => void;
  onRemove?: () => void;
}

const inputClass =
  'mt-1 min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900';

export function RegistrationMemberCard({
  member,
  label,
  complete,
  removable,
  errors,
  leaderCollege = '',
  onChange,
  onRemove,
}: RegistrationMemberCardProps) {
  const leader = member.slotRole === 'LEAD';
  const prefix = `member_${member.slotRole}`;
  const fullNameError = errors[`${prefix}_fullName`];
  const roleError = errors[`${prefix}_memberRole`];
  const idError = errors[`${prefix}_participantId`];
  const levelError = errors[`${prefix}_academicLevel`];
  const otherLevelError = errors[`${prefix}_otherAcademicLevel`];
  const dietError = errors[`${prefix}_dietType`];
  const collegeError = errors[`${prefix}_collegeOverride`];
  const collegeId = `${prefix}-college`;
  const college = member.collegeOverride ?? '';
  const offerLeaderCollege = !leader && leaderCollege.trim() !== '' && college.trim() !== leaderCollege.trim();

  return (
    <section
      className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
      aria-labelledby={`${prefix}-title`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <h3 id={`${prefix}-title`} className="text-base font-bold text-slate-900">
          {label}
        </h3>
        <div className="flex items-center gap-3">
          {complete && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
              <Check className="h-4 w-4" aria-hidden="true" /> Ready
            </span>
          )}
          {removable && onRemove && (
            <button
              type="button"
              onClick={onRemove}
              className="inline-flex min-h-8 items-center gap-1 rounded border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-red-700"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Remove
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${prefix}-fullName`} className="block text-xs font-medium text-slate-700">
            {leader ? 'Team leader’s full name *' : 'Full name *'}
          </label>
          <input
            id={`${prefix}-fullName`}
            type="text"
            value={member.fullName}
            onChange={(e) => onChange({ fullName: e.target.value })}
            aria-required="true"
            aria-invalid={Boolean(fullNameError)}
            placeholder="Full name as on College ID"
            className={inputClass}
          />
          {fullNameError && <p className="mt-1 text-xs text-red-600">{fullNameError}</p>}
        </div>

        <div>
          <label htmlFor={`${prefix}-role`} className="block text-xs font-medium text-slate-700">
            Role / Skill *
          </label>
          <input
            id={`${prefix}-role`}
            type="text"
            value={member.memberRole}
            onChange={(e) => onChange({ memberRole: e.target.value })}
            aria-required="true"
            aria-invalid={Boolean(roleError)}
            placeholder="e.g. Full-Stack, AI / ML, UI / UX, Presenter"
            className={inputClass}
          />
          {roleError && <p className="mt-1 text-xs text-red-600">{roleError}</p>}
        </div>

        <div>
          <label htmlFor={`${prefix}-pid`} className="block text-xs font-medium text-slate-700">
            College Roll No. / Student ID *
          </label>
          <input
            id={`${prefix}-pid`}
            type="text"
            value={member.participantId}
            onChange={(e) => onChange({ participantId: e.target.value })}
            aria-required="true"
            aria-invalid={Boolean(idError)}
            placeholder="e.g. 24MCA001"
            className={`${inputClass} font-mono`}
          />
          {idError && <p className="mt-1 text-xs text-red-600">{idError}</p>}
        </div>

        <div>
          <label htmlFor={`${prefix}-level`} className="block text-xs font-medium text-slate-700">
            Academic program / level *
          </label>
          <select
            id={`${prefix}-level`}
            value={member.academicLevel}
            onChange={(e) => onChange({ academicLevel: e.target.value, otherAcademicLevel: '' })}
            aria-required="true"
            aria-invalid={Boolean(levelError)}
            className={inputClass}
          >
            <option value="" disabled>
              Select academic program
            </option>
            {ACADEMIC_PROGRAMS.map(program => <option key={program} value={program}>{program}</option>)}
          </select>
          {levelError && <p className="mt-1 text-xs text-red-600">{levelError}</p>}
        </div>

        {member.academicLevel === OTHER_ACADEMIC_LEVEL && (
          <div className="sm:col-span-2">
            <label htmlFor={`${prefix}-other-level`} className="block text-xs font-medium text-slate-700">
              Specify program / year *
            </label>
            <input
              id={`${prefix}-other-level`}
              type="text"
              placeholder="e.g. Integrated MCA, Diploma CS"
              value={member.otherAcademicLevel ?? ''}
              maxLength={MAX_ACADEMIC_LEVEL_LENGTH}
              onChange={(e) => onChange({ otherAcademicLevel: e.target.value })}
              aria-required="true"
              aria-invalid={Boolean(otherLevelError)}
              className={inputClass}
            />
            {otherLevelError && <p className="mt-1 text-xs text-red-600">{otherLevelError}</p>}
          </div>
        )}

        <div className="sm:col-span-2">
          <label htmlFor={collegeId} className="block text-xs font-medium text-slate-700">
            College / institution name *
          </label>
          <CollegePicker
            id={collegeId}
            value={college}
            onChange={(value) => onChange({ collegeOverride: value })}
            maxLength={MAX_COLLEGE_NAME_LENGTH}
            invalid={Boolean(collegeError)}
            errorId={`${collegeId}-error`}
            inputClassName={inputClass}
          />
          {offerLeaderCollege && (
            <button
              type="button"
              className="mt-1.5 text-xs font-medium text-slate-700 underline hover:text-slate-900"
              onClick={() => onChange({ collegeOverride: leaderCollege })}
            >
              Same as team leader: {leaderCollege}
            </button>
          )}
          {collegeError && (
            <p id={`${collegeId}-error`} className="mt-1 text-xs text-red-600">
              {collegeError}
            </p>
          )}
        </div>
      </div>

      <ParticipantProfileFields
        value={member.profile}
        prefix={prefix}
        errors={errors}
        onChange={(profile) => onChange({ profile })}
      />

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={member.wantsLunch}
            onChange={(e) => onChange({ wantsLunch: e.target.checked })}
            className="h-4 w-4 accent-slate-900"
          />
          <Utensils className="h-4 w-4 text-slate-400" aria-hidden="true" />
          Add optional lunch
        </label>
        {member.wantsLunch && (
          <fieldset className="flex flex-wrap items-center gap-3">
            <legend className="sr-only">Meal preference</legend>
            {(['VEG', 'NON_VEG'] as const).map((diet) => (
              <label
                key={diet}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700"
              >
                <input
                  type="radio"
                  name={`${prefix}-diet`}
                  checked={member.dietType === diet}
                  onChange={() => onChange({ dietType: diet })}
                  className="accent-slate-900"
                />
                <span>{diet === 'VEG' ? 'Veg' : 'Non-veg'}</span>
              </label>
            ))}
            {dietError && <p className="text-xs text-red-600">{dietError}</p>}
          </fieldset>
        )}
      </div>
    </section>
  );
}
