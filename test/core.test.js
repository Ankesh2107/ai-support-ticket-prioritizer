import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildRequest, cleanInput, InputError, MAX_LENGTH, processTicket, triage } from '../src/core.js';

const cases = [
  ['HIGH', 'TECHNICAL', 'The whole site is down and customers are leaving, please help asap'],
  ['HIGH', 'TECHNICAL', 'I think my account was hacked'],
  ['HIGH', 'BILLING', 'You charged me twice this month'],
  ['HIGH', 'TECHNICAL', 'All my project files are gone since the update'],
  ['HIGH', 'TECHNICAL', 'We cannot log in and we have a launch today'],
  ['MEDIUM', 'TECHNICAL', 'The export button shows an error for March'],
  ['MEDIUM', 'BILLING', 'My card was declined when I tried to renew'],
  ['LOW', 'SALES', 'Could you send pricing for 25 seats?'],
  ['LOW', 'GENERAL', 'How do I change the name on my profile?'],
  ['LOW', 'GENERAL', 'It would be nice to have a dark theme. No rush!'],
];
for (const [priority, category, text] of cases) test(`${priority} ${category}: ${text}`, () => {
  const result = triage(text);
  assert.deepEqual([result.priority, result.category], [priority, category], JSON.stringify(result));
});
test('ignores urgent words hidden in ordinary ones', () => {
  assert.equal(triage('Where can I download the brochure?').priority, 'LOW');
  assert.equal(triage('Thanks for the explanation').category, 'GENERAL');
});
test('the customer saying "no rush" lowers the score', () => {
  const text = 'The export button shows an error';
  assert.ok(triage(`${text}. No rush.`).score < triage(text).score);
});
test('every raised priority has a reason, and scores stay in range', () => {
  for (const [, , text] of cases) { const r = triage(text); assert.ok(r.score >= 0 && r.score <= 100); if (r.priority !== 'LOW') assert.ok(r.reasons.length); }
});
test('rejects bad input', () => { for (const bad of [undefined, 3, '', '   ', 'x'.repeat(MAX_LENGTH + 1)]) assert.throws(() => cleanInput(bad), InputError); });
test('the model writes the reply but cannot change the priority', async () => {
  const fetch = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: ' We are on it. ' } }] }) });
  const result = await processTicket('You charged me twice', { apiKey: 'k', fetch });
  assert.deepEqual([result.reply, result.source, result.priority], ['We are on it.', 'ai', 'HIGH']);
});
test('falls back when the model fails', async () => {
  for (const fetch of [async () => ({ ok: false, status: 404 }), async () => ({ ok: true, json: async () => ({}) }), async () => { throw new TypeError('network'); }]) {
    const errors = []; const result = await processTicket('You charged me twice', { apiKey: 'k', fetch, onError: e => errors.push(e) });
    assert.equal(result.source, 'template'); assert.ok(result.reply.length > 40); assert.equal(errors.length, 1);
  }
});
test('the ticket is sent as data', () => assert.match(buildRequest('Hi', triage('Hi')).messages.at(-1).content, /<ticket>\nHi\n<\/ticket>/));
