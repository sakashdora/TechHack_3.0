import { ParticipantProfileFields } from './ParticipantProfileFields';
import { ACADEMIC_PROGRAMS, emptyParticipantProfile } from '../lib/participantProfile';
import { ArrowRight, Check, Copy, Lock, Pencil, Trash2, UserRound } from 'lucide-react';
import { useState } from 'react';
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
  /** Only the open member shows its fields; the others show one line. */
  open: boolean;
  /** The member to finish first, while this one is locked. */
  waitingFor?: string;
  saveLabel: string;
  onOpen: () => void;
  onSave: () => void;
  removable: boolean;
  errors: Record<string, string>;
  /** The team leader, whose college and course the other members can share. */
  teamLeader?: MemberInput;
  onChange: (patch: Partial<MemberInput>) => void;
  onRemove?: () => void;
}

const inputClass =
  'mt-1 min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900';

export function RegistrationMemberCard({
  member,
  label,
  complete,
  open,
  waitingFor,
  saveLabel,
  onOpen,
  onSave,
  removable,
  errors,
  teamLeader,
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
  const collegeError = errors[`${prefix}_collegeOverride`];
  const collegeId = `${prefix}-college`;
  const college = member.collegeOverride ?? '';
  const leaderCollege = teamLeader?.collegeOverride?.trim() ?? '';
  const [otherCollege, setOtherCollege] = useState(college.trim() !== '');
  const shared = teamLeader?.profile;
  const offerCopy =
    !leader && shared && Boolean(teamLeader.academicLevel && shared.department && shared.yearSemester && shared.state && shared.city) &&
    !(member.academicLevel && member.profile?.department && member.profile.yearSemester && member.profile.city);

  function copyFromLeader() {
    if (!teamLeader || !shared) return;
    const { department, yearSemester, state, city, otherCity } = shared;
    onChange({
      academicLevel: teamLeader.academicLevel,
      otherAcademicLevel: teamLeader.otherAcademicLevel,
      profile: { ...emptyParticipantProfile(), ...member.profile, department, yearSemester, state, city, otherCity },
    });
  }

  if (!open) {
    const StateIcon = complete ? Check : waitingFor ? Lock : UserRound;
    return (
      <section className="reg-member-row" data-state={complete ? 'ready' : waitingFor ? 'locked' : 'next'} aria-labelledby={`${prefix}-title`}>
        <span className="reg-member-state"><StateIcon size={20} aria-hidden="true" /></span>
        <div>
          <h3 id={`${prefix}-title`}>{label}</h3>
          <p>{complete ? `${member.fullName}, ${member.memberRole}` : waitingFor ? `Opens after you fill in ${waitingFor}` : 'Not filled in yet'}</p>
        </div>
        {removable && onRemove && (
          <button type="button" onClick={onRemove} aria-label={`Remove ${label}`}><Trash2 size={16} aria-hidden="true" /> Remove</button>
        )}
        {!waitingFor && (
          <button type="button" onClick={onOpen} aria-label={`${complete ? 'Edit' : 'Fill in'} ${label}`}>
            <Pencil size={16} aria-hidden="true" /> {complete ? 'Edit' : 'Fill in'}
          </button>
        )}
      </section>
    );
  }

  return (
    <section
      className="reg-member-open rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
      aria-labelledby={`${prefix}-title`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <h3 id={`${prefix}-title`} tabIndex={-1} className="text-base font-bold text-slate-900">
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
              className="inline-flex min-h-10 items-center gap-1 rounded-md border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-red-700"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Remove
            </button>
          )}
        </div>
      </div>

      {leader && (
        <p className="mt-3 text-sm text-slate-600">
          {member.fullName}, {leaderCollege}
        </p>
      )}
      {offerCopy && (
        <button type="button" className="reg-copy-leader" onClick={copyFromLeader}>
          <Copy className="h-4 w-4" aria-hidden="true" /> Use the leader’s course, year and city
        </button>
      )}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {!leader && <div>
          <label htmlFor={`${prefix}-fullName`} className="block text-xs font-medium text-slate-700">
            Full name *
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
        </div>}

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

        {!leader && (
          <div className="sm:col-span-2">
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={otherCollege}
                onChange={(e) => {
                  setOtherCollege(e.target.checked);
                  if (!e.target.checked) onChange({ collegeOverride: '' });
                }}
                className="h-4 w-4 accent-slate-900"
              />
              Studies at a different college from the leader
            </label>
            {otherCollege && (
              <div className="mt-2">
                <label htmlFor={collegeId} className="block text-xs font-medium text-slate-700">
                  College / institution name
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
                {!college.trim() && <p className="mt-1 text-xs text-slate-600">If left empty, {leaderCollege} is used.</p>}
                {collegeError && (
                  <p id={`${collegeId}-error`} className="mt-1 text-xs text-red-600">
                    {collegeError}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <ParticipantProfileFields
        value={member.profile}
        prefix={prefix}
        errors={errors}
        leader={leader}
        onChange={(profile) => onChange({ profile })}
      />
      <div className="reg-member-save">
        <button type="button" className="reg-next" onClick={onSave}>{saveLabel} <ArrowRight size={16} aria-hidden="true" /></button>
      </div>
    </section>
  );
}
