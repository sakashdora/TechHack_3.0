import { waitUntil } from '@vercel/functions';
import { sendTeamConfirmationEmail, type TeamConfirmationEmailParams } from './email.js';
import { recordEmailAudit, type RegistrationBundle } from './store.js';

/** Keep mail alive after the response on Vercel. Delivery is best effort, not a durable queue. */
export function scheduleConfirmation(bundle: RegistrationBundle, deliver = deliverConfirmation) {
  waitUntil(
    deliver(bundle).catch(() => {
      console.error('[notification] delivery or audit failed; use admin resend');
    })
  );
}

export function registrationEmailParams(bundle: RegistrationBundle): TeamConfirmationEmailParams {
  const r = bundle.registration;
  const status =
    r.status === 'verified' || r.status === 'rejected' || r.status === 'reupload_required'
      ? r.status
      : 'pending';
  return {
    toEmail: r.leaderEmail,
    teamCode: r.teamCode,
    teamName: r.teamName,
    projectTitle: r.projectTitle,
    eventTitle: bundle.event.title,
    trackTitle: bundle.event.trackTitle,
    status,
    totalFee: r.totalFee,
    lunchCount: r.lunchCount,
    vegCount: r.vegCount,
    nonVegCount: r.nonVegCount,
    utrNumber: bundle.proofs[0]?.utrNumber || '',
    slotNumber: r.slotNumber,
    groupName: r.groupName,
    rejectionReason: r.rejectionReason,
    venueLabel: bundle.event.venueLabel,
    eventDateLabel: bundle.event.eventDateLabel,
    members: bundle.members,
  };
}

export async function deliverConfirmation(
  bundle: RegistrationBundle,
  send = sendTeamConfirmationEmail,
  audit = recordEmailAudit
) {
  const r = bundle.registration;
  const started = performance.now();
  const params = registrationEmailParams(bundle);
  let sent = false;
  try {
    const result = await send(params);
    sent = result.sent;
  } finally {
    await audit(
      r.id,
      sent,
      sent
        ? `Sent ${params.status} notification`
        : `${params.status} notification failed or SMTP unavailable; admin can resend`,
      r.status
    );
    console.info(JSON.stringify({ operation: 'notification', durationMs: Math.round(performance.now() - started), sent }));
  }
}
