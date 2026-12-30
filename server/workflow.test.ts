import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

test('local hackathon registration, review, reupload, privacy, check-in, and admin authorization', async () => {
  const { spawnSync } = await import('node:child_process');
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'techhack-workflow-'));
  fs.cpSync(path.resolve('public/email'), path.join(fixture, 'public/email'), { recursive: true });
  const script = `
    import assert from 'node:assert/strict';
    const { createRegistrationWithProof, trackRegistration, decideRegistrationPayment, resubmitPaymentProof, updateEventConfig, listPublicEvents, issueLocalAdminToken, verifyAdminToken } = await import(${JSON.stringify(new URL('./store.ts', import.meta.url).href)});
    const { createApiApp } = await import(${JSON.stringify(new URL('./app.ts', import.meta.url).href)});
    const { notifyStatementRelease, setStatementMode } = await import(${JSON.stringify(new URL('./operations.ts', import.meta.url).href)});
    const { readCheckInCode } = await import(${JSON.stringify(new URL('./checkIn.ts', import.meta.url).href)});
    const { OTHER_ACADEMIC_LEVEL } = await import(${JSON.stringify(new URL('../src/lib/hackathonRules.ts', import.meta.url).href)});
    const { default: jsQR } = await import(${JSON.stringify(pathToFileURL(path.resolve('node_modules/jsqr/dist/jsQR.js')).href)});
    const { PNG } = await import(${JSON.stringify(pathToFileURL(path.resolve('node_modules/pngjs/lib/png.js')).href)});

    const members = ['LEAD','M2','M3','M4'].map((slotRole, index) => ({
      slotRole,
      fullName: 'Private Student '+index,
      profile: { contactPhone: '9876543210', whatsappPhone: '9876543210', whatsappSame: true, email: 'member'+index+'@example.test', gender: 'Prefer not to say', department: 'MCA', yearSemester: '2', state: 'Odisha', city: 'Bhubaneswar', otherCity: false, tshirtSize: 'M', profileUrl: '' },
      memberRole: 'Role '+index,
      participantId: '24MCA10'+index,
      academicLevel: index === 1 ? OTHER_ACADEMIC_LEVEL : 'MCA',
      otherAcademicLevel: index === 1 ? ' Integrated MCA ' : undefined,
      collegeOverride: ' Private College '+index+' ',
      wantsLunch: true,
      dietType: 'VEG',
    }));
    const input = {
      eventSlug:'genbridge',
      teamName:'Test Heritage Team',
      projectTitle:'Odia Craft Voice Archive',
      details: { experience: 'No', category: 'Web application', description: 'A local craft archive', techStack: 'React', gender: 'Prefer not to say', department: 'MCA', yearSemester: '2', city: 'Bhubaneswar', state: 'Odisha', tshirtSize: 'M', profileUrl: '', rulesVersion: 'techhack-3.0-v1' },
      collegeName:'Test College',
      leaderPhone:'9876543210',
      leaderEmail:'leader@example.test',
      members,
      eligibilityConfirmed:true,
      rulesConfirmed:true,
      consentConfirmed:true,
      utrNumber:'123456789012',
      upiApp:'UPI',
      fileBuffer:Buffer.from('89504e470d0a1a0a000000000000','hex'),
    };
    // Tracks are free by default; switch GenBridge to paid so this test exercises the UPI proof flow.
    const genbridge = (await listPublicEvents()).find((e) => e.slug === 'genbridge');
    await updateEventConfig(genbridge.id, { baseFee: 299, lunchFee: 100 });
    await assert.rejects(createRegistrationWithProof(input), /Payment details/);
    await assert.rejects(updateEventConfig(genbridge.id, { upiVpa: 'not a vpa' }), /valid UPI ID/);
    await updateEventConfig(genbridge.id, { upiVpa: 'college@sbi' });
    await updateEventConfig(genbridge.id, { registrationDeadline: '15 January 2020' });
    await assert.rejects(createRegistrationWithProof(input), /Registration closed on 15 January 2020/);
    await updateEventConfig(genbridge.id, { registrationDeadline: '15 January 2099' });

    const bundle = await createRegistrationWithProof(input);
    assert.equal(bundle.members[1].academicLevel, 'Integrated MCA');
    assert.equal(bundle.members[1].collegeOverride, 'Private College 1');
    assert.equal(bundle.registration.totalFee, 399);
    assert.equal(bundle.registration.lunchCount, 4);
    assert.equal(await trackRegistration(bundle.registration.teamCode, '9876543211'), null);
    assert.ok(await trackRegistration(bundle.registration.teamCode, input.leaderPhone));
    await assert.rejects(createRegistrationWithProof(input));

    await decideRegistrationPayment({ registrationId: bundle.registration.id, decision: 'reupload_required', reason: 'Please provide a clearer proof', actorEmail: 'admin@example.test', actorId: null });
    await resubmitPaymentProof({ teamCode: bundle.registration.teamCode, leaderPhone: input.leaderPhone, utrNumber: '123456789013', upiApp: 'UPI', fileBuffer: Buffer.from('89504e470d0a1a0a000000000001','hex') });
    const approved = await decideRegistrationPayment({ registrationId: bundle.registration.id, decision: 'approve', actorEmail: 'admin@example.test', actorId: null });
    assert.equal(approved.registration.status, 'verified');
    assert.equal(approved.registration.slotNumber, 'A1');

    delete process.env.ADMIN_DEMO_PASSCODE;
    assert.equal((await verifyAdminToken('Bearer invalid')).ok, false);
    assert.throws(() => issueLocalAdminToken('admin@example.test'));
    process.env.ADMIN_DEMO_PASSCODE = 'isolated-test-password';
    process.env.ADMIN_LOGIN_ID = 'admin@example.test';
    const token = issueLocalAdminToken('admin@example.test');
    assert.equal((await verifyAdminToken('Bearer ' + token)).ok, true);
    assert.equal((await verifyAdminToken('Bearer ' + token + 'x')).ok, false);

    const app = createApiApp();
    const server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    const base = 'http://127.0.0.1:' + server.address().port;
    try {
      assert.equal((await fetch(base + '/api/admin/overview')).status, 401);
      assert.equal((await fetch(base + '/api/admin/overview?token=' + token)).status, 401);
      const allowed = await fetch(base + '/api/admin/overview', { headers: { Authorization: 'Bearer ' + token } });
      assert.equal(allowed.status, 200);
      assert.equal(allowed.headers.get('cache-control'), 'no-store');
      assert.equal(allowed.headers.get('x-frame-options'), 'DENY');
      const overview = await allowed.json();
      assert.equal(overview.bundles.length, 1);
      assert.equal(overview.bundles[0].registration.status, 'verified');
      assert.equal('auditLogs' in overview, false);
      assert.equal('auditLogs' in overview.bundles[0], false);

      const badLogin = await fetch(base + '/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'admin@example.test', password: 'wrong-password' }) });
      assert.equal(badLogin.status, 401);
      const wrongId = await fetch(base + '/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'other@example.test', password: 'isolated-test-password' }) });
      assert.equal(wrongId.status, 401);
      const login = await fetch(base + '/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'admin@example.test', password: 'isolated-test-password' }) });
      assert.equal(login.status, 200);
      const loginData = await login.json();
      assert.equal(loginData.role, 'admin');

      const adminHeaders = { Authorization: 'Bearer ' + loginData.token, 'Content-Type': 'application/json' };
      const jsonHeaders = { 'Content-Type': 'application/json' };
      const post = (url, body, headers = jsonHeaders, method = 'POST') => fetch(base + url, { method, headers, body: JSON.stringify(body) });

      const volunteerPassword = 'test-volunteer-pass';
      const volunteerBody = { loginId: 'Front-Desk', password: volunteerPassword };
      assert.equal((await post('/api/admin/volunteers', volunteerBody)).status, 401);
      assert.equal((await post('/api/admin/volunteers', { ...volunteerBody, password: 'short' }, adminHeaders)).status, 400);
      const volunteerAccount = await post('/api/admin/volunteers', volunteerBody, adminHeaders);
      assert.equal(volunteerAccount.status, 201);
      assert.deepEqual(await volunteerAccount.json(), { loginId: 'front-desk' });
      assert.equal((await post('/api/admin/volunteers', volunteerBody, adminHeaders)).status, 409);

      const volunteerSignIn = (password, email = 'FRONT-DESK') => post('/api/admin/login', { email, password });
      assert.equal((await volunteerSignIn('wrong-password')).status, 401);
      const volunteerLogin = await volunteerSignIn(volunteerPassword);
      assert.equal(volunteerLogin.status, 200);
      const volunteer = await volunteerLogin.json();
      assert.equal(volunteer.role, 'volunteer');
      const volunteerHeaders = { ...jsonHeaders, Authorization: 'Bearer ' + volunteer.token };
      for (const route of ['/api/admin/overview', '/api/admin/volunteers', '/api/admin/proof-image/' + bundle.proofs[0].id]) {
        assert.equal((await fetch(base + route, { headers: volunteerHeaders })).status, 401);
      }

      const passRequest = (phone) => post('/api/registrations/check-in-pass', { teamCode: bundle.registration.teamCode, leaderPhone: phone });
      assert.equal((await passRequest(undefined)).status, 404);
      assert.equal((await passRequest('9876543211')).status, 404);
      assert.equal((await passRequest(input.leaderPhone)).status, 403);
      const joinRequest = (phone) => post('/api/registrations/whatsapp-joined', { teamCode: bundle.registration.teamCode, leaderPhone: phone });
      assert.equal((await joinRequest(undefined)).status, 404);
      assert.equal((await joinRequest('9876543211')).status, 404);
      const joined = await (await joinRequest(input.leaderPhone)).json();
      assert.ok(joined.whatsappJoinedAt);
      assert.equal((await (await joinRequest(input.leaderPhone)).json()).whatsappJoinedAt, joined.whatsappJoinedAt);
      const whatsappUrl = '/api/admin/registrations/' + bundle.registration.id + '/whatsapp';
      assert.equal((await post(whatsappUrl, { joined: false })).status, 401);
      assert.equal((await post(whatsappUrl, { joined: 'no' }, adminHeaders)).status, 400);
      const reset = await (await post(whatsappUrl, { joined: false }, adminHeaders)).json();
      assert.equal(reset.registration.details.whatsappJoinedAt, undefined);
      assert.equal(reset.registration.details.techStack, 'React');
      assert.equal((await passRequest(input.leaderPhone)).status, 403);
      assert.equal((await post(whatsappUrl, { joined: true }, adminHeaders)).status, 200);
      const pass = await passRequest(input.leaderPhone);
      assert.equal(pass.status, 200);
      const passPng = PNG.sync.read(Buffer.from(await pass.arrayBuffer()));
      const scan = jsQR(new Uint8ClampedArray(passPng.data), passPng.width, passPng.height);
      assert.ok(scan, 'downloaded QR should be readable');
      assert.equal(readCheckInCode(scan.data.replace(/\\n/g, '\\r\\n')), bundle.registration.teamCode);
      assert.equal(readCheckInCode('https://example.test/track/?code=' + bundle.registration.teamCode), bundle.registration.teamCode);
      assert.equal(readCheckInCode(' ' + bundle.registration.teamCode.toLowerCase().replace('-', ' - ') + ' '), bundle.registration.teamCode);

      const found = await post('/api/check-in/lookup', { code: scan.data.replace('Test Heritage Team', 'Untrusted QR Name') }, volunteerHeaders);
      assert.equal(found.status, 200);
      const { team: checkedTeam } = await found.json();
      assert.equal(checkedTeam.teamName, input.teamName);
      assert.equal(checkedTeam.members.length, 4);
      assert.equal(checkedTeam.members[1].college, 'Private College 1');
      assert.ok(!JSON.stringify(checkedTeam).includes(input.leaderEmail));
      assert.ok(!JSON.stringify(checkedTeam).includes(input.leaderPhone));

      const presentUrl = '/api/check-in/' + bundle.registration.teamCode + '/present';
      const firstMark = await post(presentUrl, { memberId: checkedTeam.members[0].id }, volunteerHeaders);
      assert.equal(firstMark.status, 200);
      const { mark } = await firstMark.json();
      assert.equal(mark.checkedInBy, 'front-desk');

      const attendance = await fetch(base + '/api/check-in/attendance', { headers: volunteerHeaders });
      assert.equal(attendance.status, 200);
      assert.deepEqual(await attendance.json(), {
        entries: [{ ...mark, fullName: members[0].fullName, teamName: input.teamName, teamCode: bundle.registration.teamCode }],
        hasMore: false,
      });

      const resetUrl = '/api/admin/volunteers/front-desk/password';
      assert.equal((await post(resetUrl, { password: 'new-test-volunteer-pass' }, adminHeaders, 'PATCH')).status, 200);
      assert.equal((await fetch(base + '/api/check-in/attendance', { headers: volunteerHeaders })).status, 401);
      assert.equal((await fetch(base + '/api/admin/volunteers/front-desk', { method: 'DELETE', headers: adminHeaders })).status, 200);

      for (const format of ['xlsx', 'pdf']) {
        const denied = await fetch(base + '/api/admin/export/' + format, { method: 'POST', headers: jsonHeaders, body: '{}' });
        assert.equal(denied.status, 401);
        const exported = await fetch(base + '/api/admin/export/' + format, { method: 'POST', headers: adminHeaders, body: JSON.stringify({ status: 'verified' }) });
        assert.equal(exported.status, 200);
        const bytes = Buffer.from(await exported.arrayBuffer());
        assert.equal(bytes.subarray(0, format === 'xlsx' ? 2 : 4).toString(), format === 'xlsx' ? 'PK' : '%PDF');
        if (format === 'xlsx') {
          const { default: ExcelJS } = await import(${JSON.stringify(pathToFileURL(path.resolve('node_modules/exceljs/excel.js')).href)});
          const workbook = new ExcelJS.Workbook();
          await workbook.xlsx.load(bytes);
          assert.equal(workbook.getWorksheet('Registrations').rowCount, 2);
          assert.equal(workbook.getWorksheet('Participants').rowCount, 5);
          assert.equal(workbook.getWorksheet('Participants').getCell('I3').value, 'Private College 1');
          assert.equal(workbook.getWorksheet('Participants').getCell('J3').value, 'Integrated MCA');
          assert.equal(JSON.stringify(workbook.model).includes(bundle.registration.id), false);
          assert.equal(JSON.stringify(workbook.model).includes(loginData.token), false);
        }
      }

      const lookup = (body) => fetch(base + '/api/registrations/track', { method: 'POST', headers: jsonHeaders, body: JSON.stringify(body) });
      for (const body of [{ teamCode: bundle.registration.teamCode }, { leaderPhone: input.leaderPhone }, { leaderPhone: '+91 ' + input.leaderPhone }]) {
        const response = await lookup(body);
        assert.equal(response.status, 200);
        const summary = await response.json();
        assert.equal(summary.detailsVerified, false);
        assert.equal(summary.matches[0].status, 'verified');
        const text = JSON.stringify(summary);
        for (const privateValue of [input.leaderPhone, input.leaderEmail, bundle.registration.teamCode, bundle.registration.id, '123456789013', 'Private Student', 'Private College', '24MCA100']) {
          assert.equal(text.includes(privateValue), false);
        }
      }
      assert.equal((await lookup({})).status, 400);
      assert.equal((await lookup({ leaderPhone: '123' })).status, 400);
      assert.equal((await lookup({ teamCode: 'NO-MATCH' })).status, 404);
      assert.equal((await lookup({ teamCode: bundle.registration.teamCode, leaderPhone: '9876543211' })).status, 404);

      const privateDetails = await lookup({ teamCode: bundle.registration.teamCode, leaderPhone: input.leaderPhone });
      assert.equal(privateDetails.status, 200);
      const privateRoster = (await privateDetails.json()).members;
      assert.equal(privateRoster.length, 4);
      assert.equal(privateRoster[1].collegeOverride, 'Private College 1');
      assert.equal(privateRoster[1].academicLevel, 'Integrated MCA');

      for (const route of ['/api/events', '/api/events/' + genbridge.slug]) {
        const publicRes = await fetch(base + route);
        assert.equal(publicRes.status, 200);
        const publicText = await publicRes.text();
        for (const value of [bundle.registration.teamCode, input.teamName, input.collegeName, 'Private College', members[0].participantId, input.leaderEmail, input.leaderPhone]) {
          assert.equal(publicText.includes(value), false);
        }
      }

      const teamSet = (tag) => members.map((m, i) => ({ ...m, participantId: tag + i }));
      const png = (hex) => Buffer.from('89504e470d0a1a0a0000000000' + hex, 'hex');
      const second = await createRegistrationWithProof({ ...input, teamName: 'Second Team', leaderPhone: '9876500001', members: teamSet('20000'), utrNumber: '223456789012', fileBuffer: png('02') });
      await decideRegistrationPayment({ registrationId: second.registration.id, decision: 'reupload_required', reason: 'Blurry', actorEmail: 'admin@example.test', actorId: null });
      const resent = await resubmitPaymentProof({ teamCode: second.registration.teamCode, leaderPhone: '9876500001', utrNumber: '223456789012', upiApp: 'UPI', fileBuffer: png('03') });
      assert.equal(resent.registration.status, 'pending');
      await assert.rejects(createRegistrationWithProof({ ...input, teamName: 'Copy Team', leaderPhone: '9876500002', members: teamSet('30000'), utrNumber: '223456789012', fileBuffer: png('04') }));

      const net = await import('node:net');
      const sockets = new Set();
      const recipients = [];
      const messages = [];
      let receiveMail;
      const canReceive = new Promise(resolve => { receiveMail = resolve; });
      const smtp = net.createServer(socket => {
        sockets.add(socket);
        socket.on('error', () => {});
        socket.on('close', () => sockets.delete(socket));
        void canReceive.then(() => socket.write('220 localhost SMTP fixture\\r\\n'));
        let remaining = '';
        let readingMessage = false;
        let message = '';
        socket.setEncoding('utf8');
        socket.on('data', chunk => {
          remaining += chunk;
          const lines = remaining.split('\\r\\n');
          remaining = lines.pop();
          for (const line of lines) {
            if (readingMessage && line !== '.') {
              message += line + '\\r\\n';
            } else if (readingMessage) {
              readingMessage = false;
              messages.push(message);
              message = '';
              socket.write('250 Message accepted\\r\\n');
            } else if (line.startsWith('EHLO ')) {
              socket.write('250-localhost\\r\\n250 AUTH PLAIN\\r\\n');
            } else if (line.startsWith('AUTH PLAIN ')) {
              socket.write('235 Authenticated\\r\\n');
            } else if (line === 'DATA') {
              readingMessage = true;
              socket.write('354 Send message\\r\\n');
            } else {
              if (line.startsWith('RCPT TO:')) recipients.push(line.slice(8));
              socket.write('250 OK\\r\\n');
            }
          }
        });
      });
      smtp.listen(0, '127.0.0.1');
      await new Promise(resolve => smtp.once('listening', resolve));
      process.env.SMTP_HOST = '127.0.0.1';
      process.env.SMTP_PORT = String(smtp.address().port);
      process.env.SMTP_SECURE = 'false';
      process.env.SMTP_USER = 'test'; process.env.SMTP_PASS = 'test';
      const tasks = [];
      globalThis[Symbol.for('@vercel/request-context')] = { get: () => ({ waitUntil: (promise) => tasks.push(promise) }) };
      try {
        const form = new FormData();
        const receiptEmails = [input.leaderEmail, 'member1@example.test', 'member2@example.test', 'MEMBER2@example.test'];
        const roster = teamSet('60000').map((member, index) => ({
          ...member, profile: { ...member.profile, email: receiptEmails[index] },
        }));
        form.set('payload', JSON.stringify({ ...input, teamName: 'HTTP Team', members: roster, utrNumber: '623456789012' }));
        form.set('screenshot', new Blob([png('07')], { type: 'image/png' }), 'proof.png');
        process.env.PROBLEM_STATEMENTS_RELEASE_AT = '2020-01-01T00:00:00Z';
        await setStatementMode('locked');
        const submitStarted = performance.now();
        const submitted = await fetch(base + '/api/registrations', { method: 'POST', body: form });
        assert.equal(submitted.status, 201);
        const saved = await submitted.json();
        assert.equal(saved.event.statementLocked, true);
        assert.deepEqual(saved.event.rulesJson.functionalRequirements, []);
        assert.equal(saved.registration.details.description, input.details.description);
        assert.equal(saved.registration.details.rulesVersion, 'techhack-3.0-v1');
        assert.ok(saved.registration.details.acceptedAt);
        assert.equal(saved.members[0].profile.tshirtSize, 'M');
        assert.equal(saved.members[0].profile.whatsappPhone, '9876543210');
        const incompleteMember = await fetch(base + '/api/registrations', { method: 'POST', headers: jsonHeaders, body: JSON.stringify({ ...input, members: input.members.map(m => ({ ...m, profile: undefined })) }) });
        assert.equal(incompleteMember.status, 400);
        const invalid = await fetch(base + '/api/registrations', { method: 'POST', headers: jsonHeaders, body: JSON.stringify({ ...input, details: { ...input.details, rulesVersion: '' } }) });
        assert.equal(invalid.status, 400);
        assert.ok(performance.now() - submitStarted < 3000, 'registration waited for SMTP');
        assert.equal(tasks.length, 1);
        receiveMail();
        await Promise.all(tasks);
        assert.deepEqual(recipients, ['<' + input.leaderEmail + '>', '<member1@example.test>', '<member2@example.test>']);
        const [message] = messages;
        assert.match(message, /Registration Received/);
        assert.match(message, /Content-Type: image\\/gif/i);
        assert.match(message, /Content-ID: <techhack-email-wheel>/i);
        assert.match(message, /Content-ID: <techhack-whatsapp>/i);
        assert.doesNotMatch(message, /(?:member1|member2)@example\\.test/i);

        const scanEmailPass = mail => {
          const part = mail.split('\\r\\n--').find(item => item.includes('Content-ID: <techhack-team-check-in>'));
          assert.ok(part, 'email includes its arrival pass');
          const image = PNG.sync.read(Buffer.from(part.split('\\r\\n\\r\\n')[1], 'base64'));
          const scan = jsQR(new Uint8ClampedArray(image.data), image.width, image.height);
          assert.ok(scan);
          return scan.data;
        };
        const arrivalCode = scanEmailPass(message);
        assert.equal(arrivalCode, saved.registration.teamCode);
        const lookup = headers => post('/api/check-in/lookup', { code: arrivalCode }, headers);
        assert.equal((await lookup()).status, 401);
        assert.equal((await lookup(adminHeaders)).status, 404);
        const decisionUrl = '/api/admin/registrations/' + saved.registration.id + '/decision';
        assert.equal((await post(decisionUrl, { decision: 'approve' }, adminHeaders)).status, 200);
        assert.equal((await lookup(adminHeaders)).status, 200);
        assert.equal((await post('/api/admin/volunteers', volunteerBody, adminHeaders)).status, 201);
        const arrivalVolunteer = await (await volunteerSignIn(volunteerPassword)).json();
        const arrivalHeaders = { ...jsonHeaders, Authorization: 'Bearer ' + arrivalVolunteer.token };
        const arrivalTeam = await (await lookup(arrivalHeaders)).json();
        assert.equal(arrivalTeam.team.teamCode, arrivalCode);
        assert.equal((await post('/api/check-in/' + arrivalCode + '/present', {
          memberId: arrivalTeam.team.members[0].id,
        }, arrivalHeaders)).status, 200);

        await setStatementMode('locked');
        assert.equal(await notifyStatementRelease(), undefined);
        process.env.CRON_SECRET = 'isolated-cron-secret';
        const cronUrl = base + '/api/cron/statement-release';
        const cronHeaders = { Authorization: 'Bearer ' + process.env.CRON_SECRET };
        assert.equal((await fetch(cronUrl)).status, 401);
        assert.equal((await fetch(cronUrl, { headers: cronHeaders })).status, 200);
        assert.equal(messages.length, 1);
        await setStatementMode('released');
        const released = await notifyStatementRelease();
        assert.ok(released.sent > 0);
        assert.equal(released.pending, 0);
        const releaseMessages = messages.slice(1);
        assert.ok(releaseMessages.length > 0);
        assert.equal(recipients.length, 3 + released.sent);
        for (const notice of releaseMessages) {
          assert.match(notice, /The problem statements are live/);
          assert.match(notice, /Join WhatsApp group/);
          assert.match(notice, /Content-ID: <techhack-whatsapp>/i);
          assert.match(notice, /Content-Type: image\\/gif/i);
        }
        assert.ok(releaseMessages.map(scanEmailPass).includes(arrivalCode));
        const repeated = await fetch(cronUrl, { headers: cronHeaders });
        assert.equal(repeated.status, 200);
        assert.equal((await repeated.json()).deliveries.sent, released.sent);
        assert.equal(messages.length, 1 + releaseMessages.length);
        await setStatementMode('auto');
      } finally {
        smtp.close();
        for (const socket of sockets) socket.destroy();
        await Promise.all(tasks);
        delete globalThis[Symbol.for('@vercel/request-context')];
        process.env.SMTP_HOST = ''; process.env.SMTP_USER = ''; process.env.SMTP_PASS = '';
      }

      const capacityOverview = await (await fetch(base + '/api/admin/overview', { headers: adminHeaders })).json();
      const cappedEvents = (await listPublicEvents()).filter((event) => ['genbridge', 'heritagepulse'].includes(event.slug));
      assert.equal(cappedEvents.length, 2);
      for (const [index, event] of cappedEvents.entries()) {
        const activeTeams = capacityOverview.bundles.filter(({ registration }) => registration.eventId === event.id && registration.status !== 'rejected').length;
        await updateEventConfig(event.id, { maxTeams: activeTeams + 2, upiVpa: 'college@sbi' });
        const submitTeam = (suffix) => {
          const form = new FormData();
          form.set('payload', JSON.stringify({
            ...input,
            eventSlug: event.slug,
            teamName: event.trackTitle + ' Team ' + suffix,
            members: teamSet('800' + index + suffix),
            utrNumber: '4401234567' + index + suffix,
          }));
          form.set('screenshot', new Blob([png((index + 2) + '' + suffix)], { type: 'image/png' }), 'proof.png');
          return fetch(base + '/api/registrations', { method: 'POST', body: form });
        };
        const firstTeam = await submitTeam(1);
        assert.equal(firstTeam.status, 201);
        const finalSlotResponses = await Promise.all([submitTeam(2), submitTeam(3)]);
        assert.deepEqual(finalSlotResponses.map((r) => r.status).sort(), [201, 409]);
      }
    } finally { server.close(); }
  `;
  const result = spawnSync(
    process.execPath,
    ['--import', pathToFileURL(path.resolve('node_modules/tsx/dist/loader.mjs')).href, '--input-type=module', '-'],
    {
      cwd: fixture,
      encoding: 'utf8',
      input: script,
      env: { ...process.env, DATABASE_URL: '', SUPABASE_URL: '', SUPABASE_ANON_KEY: '', SUPABASE_SERVICE_ROLE_KEY: '', VERCEL: '', SMTP_HOST: '', SMTP_USER: '', SMTP_PASS: '' },
    }
  );
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr + result.stdout);
  assert.equal(path.dirname(fixture), os.tmpdir());
  assert.ok(path.basename(fixture).startsWith('techhack-workflow-'));
  fs.rmSync(fixture, { recursive: true });
});

test('free tracks register without payment, UTR or screenshot', async () => {
  const { spawnSync } = await import('node:child_process');
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'techhack-free-'));
  const script = `
    import assert from 'node:assert/strict';
    const { createRegistrationWithProof, decideRegistrationPayment, listPublicEvents } = await import(${JSON.stringify(new URL('./store.ts', import.meta.url).href)});
    const events = await listPublicEvents();
    const free = events.find((e) => e.slug === 'heritagepulse');
    assert.equal(free.baseFee, 0);
    assert.equal(free.lunchFee, 0);
    const members = ['LEAD','M2','M3'].map((slotRole, index) => ({
      slotRole,
      fullName: 'Free Member ' + index,
      memberRole: index === 0 ? 'Team Leader' : 'Developer',
      participantId: 'FREE0' + index,
      academicLevel: 'MCA',
      collegeOverride: index === 0 ? 'Free College' : index === 1 ? '' : 'Other College',
      wantsLunch: index === 0,
      dietType: index === 0 ? 'VEG' : 'NONE',
    }));
    const bundle = await createRegistrationWithProof({
      eventSlug: 'heritagepulse', teamName: 'Free Team', projectTitle: '', collegeName: 'Free College',
      leaderPhone: '9876512345', leaderEmail: 'free@example.test', members,
      eligibilityConfirmed: true, rulesConfirmed: true, consentConfirmed: true,
      utrNumber: '', upiApp: '',
    });
    assert.equal(bundle.registration.totalFee, 0);
    assert.equal(bundle.registration.status, 'pending');
    assert.equal(bundle.registration.lunchCount, 1);
    // A teammate without a college of their own gets the leader's.
    assert.deepEqual(bundle.members.map((m) => m.collegeOverride), ['Free College', 'Free College', 'Other College']);
    assert.equal(bundle.proofs.length, 0);
    const approved = await decideRegistrationPayment({ registrationId: bundle.registration.id, decision: 'approve', actorEmail: 'admin@example.test', actorId: null });
    assert.equal(approved.registration.status, 'verified');
    assert.ok(approved.registration.slotNumber);
  `;
  const result = spawnSync(
    process.execPath,
    ['--import', pathToFileURL(path.resolve('node_modules/tsx/dist/loader.mjs')).href, '--input-type=module', '-'],
    {
      cwd: fixture,
      encoding: 'utf8',
      input: script,
      env: { ...process.env, DATABASE_URL: '', SUPABASE_URL: '', SUPABASE_ANON_KEY: '', SUPABASE_SERVICE_ROLE_KEY: '', VERCEL: '', SMTP_HOST: '', SMTP_USER: '', SMTP_PASS: '' },
    }
  );
  fs.rmSync(fixture, { recursive: true, force: true });
  assert.equal(result.status, 0, result.stderr || result.stdout);
});
