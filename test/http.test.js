import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createApp } from '../server.js';
import worker from '../worker.js';

let server, base;
before(async () => { server = createApp().listen(0); await new Promise(r => server.once('listening', r)); base = `http://127.0.0.1:${server.address().port}`; });
after(() => server.close());
const post = (body, headers = { 'Content-Type': 'application/json' }) => ({ method: 'POST', headers, body });
const good = JSON.stringify({ message: 'I am locked out of my account' });

test('server drafts a reply', async () => {
  const res = await fetch(`${base}/process`, post(good));
  assert.equal(res.status, 200); assert.equal((await res.json()).priority, 'HIGH');
});
test('server rejects bad input with 400', async () => {
  for (const body of ['{"message":"  "}', '{}', '{broken']) assert.equal((await fetch(`${base}/process`, post(body))).status, 400);
});
test('server serves the page and never the project files', async () => {
  for (const path of ['/', '/app.js', '/style.css', '/src/core.js', '/health']) assert.equal((await fetch(base + path)).status, 200, path);
  for (const path of ['/.env', '/.env.example', '/server.js', '/package.json', '/src/../.env']) assert.equal((await fetch(base + path)).status, 404, path);
});
test('worker handles preflight, health, input errors and drafts', async () => {
  const call = (init) => worker.fetch(new Request('https://w.test/', init), {});
  assert.equal((await call({ method: 'OPTIONS' })).status, 204);
  assert.deepEqual(await (await call()).json(), { status: 'ok', ai: false });
  assert.equal((await call({ method: 'PUT' })).status, 405);
  assert.equal((await call(post('nope'))).status, 400);
  const res = await call(post(good));
  assert.equal(res.headers.get('access-control-allow-origin'), '*'); assert.equal((await res.json()).priority, 'HIGH');
});
