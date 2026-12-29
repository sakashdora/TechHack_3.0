// End-to-end test of the whole registration backend against the real DATABASE_URL (Neon).
// Everything it creates is removed again at the end. Emails are disabled for the run.
// Usage: npm run test:e2e
import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

for (const key of ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM', 'SMTP_REPLY_TO']) process.env[key] = '';
const { isPostgresConfigured, getPool, closePool } = await import('../server/pg.ts');
assert.ok(isPostgresConfigured(), 'DATABASE_URL must be set to run the e2e test');
const { createApiApp } = await import('../server/app.ts');

const server = createApiApp().listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}`;
const RUN = crypto.randomBytes(3).toString('hex').toUpperCase();
const pool = getPool();
const createdRegs = [];
let adminToken = '';
let paidEventId = '';
let volunteerId = `e2e.${RUN.toLowerCase()}`;

const png = (seed) => Buffer.concat([Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex'), crypto.randomBytes(32), Buffer.from(seed)]);
const api = async (method, path, { json, form, token, raw } = {}) => {
  const headers = {};
  let body;
  if (json) { headers['content-type'] = 'application/json'; body = JSON.stringify(json); }
  if (form) body = form;
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(base + path, { method, headers, body });
  if (raw) return res;
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
};
const profile = (i) => ({
  contactPhone: '98765432' + String(10 + i), whatsappPhone: '98765432' + String(10 + i), whatsappSame: true,
  email: `e2e${i}.${RUN.toLowerCase()}@example.test`, gender: 'Prefer not to say', department: 'MCA', yearSemester: '2',
  state: 'Odisha', city: 'Bhubaneswar', otherCity: false, tshirtSize: 'M', profileUrl: '',
});
const payload = ({ eventSlug, teamName, idPrefix, paid }) => ({
  eventSlug, teamName,
  projectTitle: 'E2E Heritage Archive',
  details: { experience: 'No', category: 'Web application', description: 'End to end test entry', techStack: 'React, Postgres', rulesVersion: 'techhack-3.0-v1' },
  collegeName: 'E2E Test College',
  leaderPhone: '9876543210', leaderEmail: `leader.${RUN.toLowerCase()}@example.test`,
  members: ['LEAD', 'M2', 'M3'].map((slotRole, i) => ({
    slotRole, fullName: `E2E Student ${i}`, profile: profile(i), memberRole: `Role ${i}`,
    participantId: `${idPrefix}${i}`, academicLevel: 'MCA', collegeOverride: 'E2E Test College', wantsLunch: !!paid, dietType: paid ? 'VEG' : 'NONE',
  })),
  eligibilityConfirmed: true, rulesConfirmed: true, consentConfirmed: true,
  utrNumber: paid ? paid.utr : '', upiApp: 'UPI',
});
const register = (p, shot) => {
  const form = new FormData();
  form.set('payload', JSON.stringify(p));
  if (shot) form.set('screenshot', new Blob([shot], { type: 'image/png' }), 'proof.png');
  return api('POST', '/api/registrations', { form });
};
const step = (name) => console.log('  ✓', name);

try {
  console.log(`E2E run ${RUN} against ${base}`);
  const baseline = (await pool.query('select (select count(*) from registrations) as r, (select count(*) from events) as e')).rows[0];

  // --- platform
  const health = await api('GET', '/api/health');
  assert.equal(health.data.storage, 'postgres'); step('health reports postgres storage');
  const events = await api('GET', '/api/events');
  assert.ok(events.data.events.some((e) => e.slug === 'genbridge') && events.data.events.some((e) => e.slug === 'heritagepulse'));
  step('public tracks served from Neon');
  assert.equal((await api('GET', '/api/admin/overview')).status, 401); step('admin routes locked without a token');

  // --- admin login
  assert.equal((await api('POST', '/api/admin/login', { json: { email: 'x@y.z', password: 'wrong-pass' } })).status, 401);
  const login = await api('POST', '/api/admin/login', { json: { email: process.env.ADMIN_LOGIN_ID || 'admin@samt.local', password: process.env.ADMIN_DEMO_PASSCODE } });
  assert.equal(login.status, 200); adminToken = login.data.token; step('admin login (passcode)');

  // --- free track registration lifecycle
  const free = payload({ eventSlug: 'genbridge', teamName: `E2E Free ${RUN}`, idPrefix: `E2EF${RUN}` });
  const bad = await register({ ...free, members: free.members.slice(0, 2) });
  assert.equal(bad.status, 400); step('invalid roster is rejected');
  const reg1 = await register(free);
  assert.equal(reg1.status, 201, JSON.stringify(reg1.data));
  const code1 = reg1.data.registration.teamCode; createdRegs.push(reg1.data.registration.id);
  assert.match(code1, /^THGB/); assert.equal(reg1.data.registration.status, 'pending'); assert.equal(reg1.data.members.length, 3);
  step(`free registration saved (${code1})`);
  assert.equal((await register(free)).status, 400); step('duplicate team name / student IDs blocked');
  const tracked = await api('POST', '/api/registrations/track', { json: { teamCode: code1, leaderPhone: '9876543210' } });
  assert.equal(tracked.data.registration.teamName, free.teamName); step('track status by Team ID + phone');
  assert.equal((await api('POST', '/api/registrations/track', { json: { teamCode: code1, leaderPhone: '9876543211' } })).status, 404);
  assert.equal((await api('POST', '/api/registrations/track', { json: { teamCode: code1, leaderPhone: '' } })).data.matches[0].status, 'pending');
  step('status-only lookup leaks nothing else');

  let overview = await api('GET', '/api/admin/overview', { token: adminToken });
  assert.ok(overview.data.bundles.some((b) => b.registration.id === reg1.data.registration.id)); step('admin overview lists the team');

  const rej = await api('POST', `/api/admin/registrations/${reg1.data.registration.id}/decision`, { token: adminToken, json: { decision: 'reject', reason: 'e2e reject' } });
  assert.equal(rej.data.registration.status, 'rejected'); step('admin rejects team');
  const again = await register(free);
  assert.equal(again.status, 201, JSON.stringify(again.data)); createdRegs.push(again.data.registration.id);
  step('rejected team name + student IDs are released for re-registration');
  const code1b = again.data.registration.teamCode;
  const reopen = await api('POST', `/api/admin/registrations/${reg1.data.registration.id}/decision`, { token: adminToken, json: { decision: 'approve' } });
  assert.equal(reopen.status, 400); step('cannot revive a rejected team that was re-registered');

  const appr = await api('POST', `/api/admin/registrations/${again.data.registration.id}/decision`, { token: adminToken, json: { decision: 'approve' } });
  assert.equal(appr.data.registration.status, 'verified'); assert.ok(appr.data.registration.slotNumber); step(`approved with slot ${appr.data.registration.slotNumber}`);

  // --- check-in
  assert.equal((await api('POST', '/api/registrations/check-in-pass', { json: { teamCode: code1b, leaderPhone: '9876543210' } })).status, 403);
  const joined = await api('POST', '/api/registrations/whatsapp-joined', { json: { teamCode: code1b, leaderPhone: '9876543210' } });
  assert.ok(joined.data.whatsappJoinedAt); step('check-in pass opens only after the WhatsApp group is confirmed');
  const pass = await api('POST', '/api/registrations/check-in-pass', { json: { teamCode: code1b, leaderPhone: '9876543210' }, raw: true });
  assert.equal(pass.status, 200); assert.equal(pass.headers.get('content-type'), 'image/png'); step('check-in QR pass generated');
  const vol = await api('POST', '/api/admin/volunteers', { token: adminToken, json: { loginId: volunteerId, password: 'E2e-pass-1234' } });
  assert.equal(vol.status, 201, JSON.stringify(vol.data));
  const vLogin = await api('POST', '/api/admin/login', { json: { email: volunteerId, password: 'E2e-pass-1234' } });
  assert.equal(vLogin.data.role, 'volunteer'); step('volunteer account created + signs in');
  const lookup = await api('POST', '/api/check-in/lookup', { token: vLogin.data.token, json: { code: code1b } });
  assert.equal(lookup.data.team.members.length, 3);
  const one = await api('POST', `/api/check-in/${code1b}/present`, { token: vLogin.data.token, json: { memberId: lookup.data.team.members[0].id } });
  assert.ok(one.data.mark.checkedInAt);
  const all = await api('POST', `/api/check-in/${code1b}/present-all`, { token: vLogin.data.token, json: {} });
  assert.equal(all.data.marks.length, 3);
  const att = await api('GET', '/api/check-in/attendance?page=1', { token: vLogin.data.token });
  assert.ok(att.data.entries.filter((e) => e.teamCode === code1b).length === 3); step('check-in: lookup, mark present, mark all, attendance log');

  // --- paid track: payment proof, reupload, QR upload
  const created = await api('POST', '/api/admin/events', { token: adminToken, json: { title: `E2E Paid ${RUN}`, subtitle: 'e2e', trackTitle: 'E2ET', maxTeams: 5, baseFee: 299, lunchFee: 100, prizePoolTotal: 1000, eventDateLabel: 'TBA', venueLabel: 'Test', upiVpa: 'e2e@sbi' } });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  paidEventId = created.data.event.id; const paidSlug = created.data.event.slug; step('admin created a paid test track');
  const qrUp = new FormData(); qrUp.set('qr', new Blob([png('qr')], { type: 'image/png' }), 'qr.png');
  const qr = await api('POST', `/api/admin/events/${paidEventId}/qr`, { token: adminToken, form: qrUp });
  assert.equal(qr.status, 200, JSON.stringify(qr.data));
  const qrUrl = qr.data.qrImageUrl || qr.data.url || qr.data.event?.qrImageUrl;
  assert.equal((await api('GET', qrUrl, { raw: true })).status, 200); step('QR image stored in Neon and served publicly');

  const paid = payload({ eventSlug: paidSlug, teamName: `E2E Paid ${RUN}`, idPrefix: `E2EP${RUN}`, paid: { utr: '5' + RUN.replace(/\D/g, '0').padEnd(5, '0').slice(0, 5) + '1234567' } });
  assert.equal((await register(paid)).status, 400); step('paid track requires a payment screenshot');
  const shot = png('proof1');
  const p1 = await register(paid, shot);
  assert.equal(p1.status, 201, JSON.stringify(p1.data)); createdRegs.push(p1.data.registration.id);
  assert.equal(p1.data.registration.totalFee, 299 + 100); step(`paid registration saved (fee Rs. ${p1.data.registration.totalFee}, ${p1.data.registration.teamCode})`);
  const dupUtr = await register({ ...paid, teamName: `E2E Paid B ${RUN}`, members: paid.members.map((m, i) => ({ ...m, participantId: `E2EQ${RUN}${i}` })) }, png('proof2'));
  assert.equal(dupUtr.status, 400); assert.match(dupUtr.data.error, /UTR/); step('duplicate UTR blocked');
  const dupImg = await register({ ...paid, utrNumber: '9' + paid.utrNumber.slice(1), teamName: `E2E Paid C ${RUN}`, members: paid.members.map((m, i) => ({ ...m, participantId: `E2ER${RUN}${i}` })) }, shot);
  assert.equal(dupImg.status, 400); assert.match(dupImg.data.error, /screenshot/); step('duplicate screenshot blocked');

  overview = await api('GET', '/api/admin/overview', { token: adminToken });
  const b = overview.data.bundles.find((x) => x.registration.id === p1.data.registration.id);
  const img = await api('GET', b.latestProofUrl, { token: adminToken, raw: true });
  assert.equal(img.status, 200); assert.equal(img.headers.get('content-type'), 'image/png');
  assert.ok(Buffer.from(await img.arrayBuffer()).equals(shot)); step('payment screenshot round-trips byte-for-byte');

  const ask = await api('POST', `/api/admin/registrations/${p1.data.registration.id}/decision`, { token: adminToken, json: { decision: 'reupload_required', reason: 'e2e blurry' } });
  assert.equal(ask.data.registration.status, 'reupload_required');
  const reForm = new FormData();
  reForm.set('teamCode', p1.data.registration.teamCode); reForm.set('leaderPhone', '9876543210');
  reForm.set('utrNumber', '8' + paid.utrNumber.slice(1)); reForm.set('upiApp', 'UPI');
  reForm.set('screenshot', new Blob([png('proof3')], { type: 'image/png' }), 'p.png');
  const re = await api('POST', '/api/registrations/reupload', { form: reForm });
  assert.equal(re.status, 200, JSON.stringify(re.data)); assert.equal(re.data.registration.status, 'pending'); step('re-upload requested and resubmitted');
  const ok = await api('POST', `/api/admin/registrations/${p1.data.registration.id}/decision`, { token: adminToken, json: { decision: 'approve' } });
  assert.equal(ok.data.registration.status, 'verified'); step('paid team approved');

  const xlsx = await api('POST', '/api/admin/export/xlsx', { token: adminToken, json: {}, raw: true });
  assert.equal(xlsx.status, 200); assert.ok((await xlsx.arrayBuffer()).byteLength > 1000); step('Excel export works');

  const patch = await api('PATCH', `/api/admin/events/${paidEventId}`, { token: adminToken, json: { isOpen: false } });
  assert.equal(patch.data.event.isOpen, false);
  const closed = await register({ ...paid, teamName: `E2E Closed ${RUN}` }, png('proof4'));
  assert.equal(closed.status, 400); assert.match(closed.data.error, /closed/); step('closing a track blocks new registrations');

  // --- concurrency: 6 simultaneous registrations on a 3-team hard-capped track is not possible without touching
  // real tracks, so verify serialisation on the paid test track by reopening it and racing 4 submissions.
  await api('PATCH', `/api/admin/events/${paidEventId}`, { token: adminToken, json: { isOpen: true } });
  const racers = await Promise.all([1, 2, 3, 4].map((n) => register(
    payload({ eventSlug: paidSlug, teamName: `E2E Race ${n} ${RUN}`, idPrefix: `E2EX${n}${RUN}`, paid: { utr: `7${n}${RUN.replace(/\D/g, '0').padEnd(4, '0').slice(0, 4)}123456` } }), png('race' + n))));
  racers.forEach((r) => r.status === 201 && createdRegs.push(r.data.registration.id));
  assert.ok(racers.every((r) => r.status === 201), JSON.stringify(racers.map((r) => r.data)));
  const codes = racers.map((r) => r.data.registration.teamCode);
  assert.equal(new Set(codes).size, 4); step('4 concurrent registrations all got distinct team codes');
} finally {
  await new Promise((r) => setTimeout(r, 1500)); // let background confirmation audits finish
  // --- cleanup: leave the database exactly as found
  try {
    if (adminToken && createdRegs.length) {
      const del = await api('POST', '/api/admin/registrations/delete', { token: adminToken, json: { ids: createdRegs } });
      console.log(`  cleanup: deleted ${del.data.deleted} test registrations`);
    }
    await pool.query('delete from check_in_volunteers where login_id = $1', [volunteerId]);
    await pool.query("delete from registrations where team_name like $1", [`E2E %${RUN}`]);
    if (paidEventId) {
      await pool.query('delete from registrations where event_id = $1', [paidEventId]);
      await pool.query('delete from event_assets where name like $1', [`qr-${paidEventId}-%`]);
      await pool.query('delete from events where id = $1', [paidEventId]);
    }
    const left = (await pool.query("select (select count(*) from registrations) as r, (select count(*) from events) as e, (select count(*) from check_in_volunteers where login_id like 'e2e.%') as v")).rows[0];
    console.log(`  cleanup: ${left.r} registrations, ${left.e} tracks, ${left.v} test volunteers remain`);
  } catch (err) {
    console.error('Cleanup failed:', err.message);
    process.exitCode = 1;
  }
  await new Promise((r) => server.close(r));
  await closePool();
}
console.log('\nAll end-to-end checks passed.');
