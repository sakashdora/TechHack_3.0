import { EVENT_BRAND } from '../lib/academy';
import { WHATSAPP_GROUP_URL } from '../lib/eventInfo';
import { PROFILE_COLUMNS, type ParticipantProfile } from '../lib/participantProfile';

/** Opens WhatsApp with a ready message; the organiser reviews and sends it. */
export function whatsappReminderUrl(team: { teamName: string; teamCode: string; leaderPhone: string }): string {
  const text = [
    `Hello ${team.teamName} (${team.teamCode}),`,
    `Joining the official ${EVENT_BRAND} WhatsApp group is compulsory for your registration.`,
    `1. Join: ${WHATSAPP_GROUP_URL}`,
    `2. Open Track status, enter your Team ID and leader mobile number, and confirm: ${window.location.origin}/track?code=${encodeURIComponent(team.teamCode)}`,
  ].join('\n');
  return `https://wa.me/91${team.leaderPhone}?text=${encodeURIComponent(text)}`;
}

export function WhatsAppBadge({ joinedAt }: { joinedAt?: string }) {
  return (
    <span
      title={joinedAt ? `Confirmed ${new Date(joinedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST` : undefined}
      className={`inline-block rounded-sm px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${
        joinedAt ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
      }`}
    >
      {joinedAt ? 'Joined' : 'Not joined'}
    </span>
  );
}

export function MemberProfile({ profile }: { profile?: ParticipantProfile }) {
  if (!profile) return null;
  return (
    <details className="mt-1 text-xs">
      <summary className="cursor-pointer font-semibold text-slate-700">Contact &amp; profile</summary>
      <dl className="mt-1.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 rounded-sm bg-slate-50 p-2">
        {PROFILE_COLUMNS.map(([key, label]) => (
          <div key={key} className="contents">
            <dt className="text-slate-500">{label}</dt>
            <dd className="break-words text-slate-900">{profile[key] || 'Not provided'}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
