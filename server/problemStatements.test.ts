import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FULL_EVENTS, publicEvent } from './problemStatements.js';

const before = Date.parse('2027-01-28T12:00:00+05:30');
const after = Date.parse('2027-01-29T12:00:00+05:30');

test('nothing from the full statement is public before release', () => {
  for (const event of FULL_EVENTS) {
    assert.ok(event.rulesJson.functionalRequirements.length > 0);
    const shown = JSON.stringify(publicEvent(event, before));
    const { rulesJson: r } = event;
    for (const secret of [
      event.subtitle, r.problemBackground, r.challengeSummary, r.successVision, r.dataConsentNote,
      ...r.functionalRequirements, ...r.deliverables.map((d) => d.detail), ...r.specialRules.slice(1),
    ]) assert.ok(!shown.includes(secret), secret);
    assert.equal(publicEvent(event, before).statementLocked, true);
    assert.equal(publicEvent(event, after), event);
  }
});

test('tracks added by organisers are never locked', () => {
  const other = { ...FULL_EVENTS[0], slug: 'robotics' };
  assert.equal(publicEvent(other, before), other);
});

test('the PDF opens only after release', async () => {
  // Blank values win over .env, so this test never touches the real database.
  for (const key of ['DATABASE_URL', 'SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY']) process.env[key] = '';
  process.env.TECHHACK_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'techhack-pdf-'));
  const { createApiApp } = await import('./app.js');
  const { setStatementMode } = await import('./operations.js');
  const saved = process.env.PROBLEM_STATEMENTS_RELEASE_AT;
  const server = createApiApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const url = `http://127.0.0.1:${(server.address() as { port: number }).port}/docs/srusti-techhack-3-problem-statements.pdf`;
  try {
    for (const hidden of ['2999-01-01T00:00:00Z', 'not a date']) {
      process.env.PROBLEM_STATEMENTS_RELEASE_AT = hidden;
      const res = await fetch(url, { redirect: 'manual' });
      assert.equal(res.status, 302);
    }
    process.env.PROBLEM_STATEMENTS_RELEASE_AT = '2020-01-01T00:00:00Z';
    const open = await fetch(url);
    assert.equal(open.status, 200);
    assert.match(open.headers.get('content-type') ?? '', /pdf/);
    await open.arrayBuffer();
    await setStatementMode('locked');
    assert.equal((await fetch(url, { redirect: 'manual' })).status, 302);
    process.env.PROBLEM_STATEMENTS_RELEASE_AT = '2999-01-01T00:00:00Z';
    await setStatementMode('released');
    const early = await fetch(url);
    assert.equal(early.status, 200);
    await early.arrayBuffer();
    await assert.rejects(setStatementMode('open'), /valid release/);
  } finally {
    if (saved === undefined) delete process.env.PROBLEM_STATEMENTS_RELEASE_AT;
    else process.env.PROBLEM_STATEMENTS_RELEASE_AT = saved;
    server.closeAllConnections();
    server.close();
  }
});
