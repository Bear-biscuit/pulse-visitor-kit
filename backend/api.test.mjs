import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { encode } from './password.mjs';

const base = 'https://stats.example.org',
  origin = 'https://example.org';
const dir = mkdtempSync(join(tmpdir(), 'pulse-'));
const password = randomUUID();
Object.assign(process.env, {
  ADMIN_HASH_FILE: join(dir, 'admin.hash'),
  DB_PATH: ':memory:',
  PORT: '0',
  BASE: base,
  BIND: '127.0.0.1',
});
writeFileSync(process.env.ADMIN_HASH_FILE, await encode(password));
const { server } = await import('./server.mjs');
if (!server.listening) await once(server, 'listening');
test.after(() => {
  server.close();
  rmSync(dir, { recursive: true });
});
let cookie = '';
async function post(action, body = {}, status = 200, source = base) {
  const res = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + action, {
    method: 'POST',
    headers: {
      Origin: source,
      'Content-Type': 'application/json',
      Cookie: source === base ? cookie : '',
    },
    body: JSON.stringify(body),
  });
  assert.equal(res.status, status, action);
  if (action === 'login' && status === 200) {
    const header = res.headers.get('set-cookie');
    assert.match(header, /Secure; HttpOnly; SameSite=Strict/);
    cookie = header.split(';')[0];
  }
  return res.json();
}
test('admin endpoints require same origin and a valid login', async () => {
  await post('list', {}, 401);
  await post('login', { password }, 403, origin);
  await post('login', { password: 'invalid' }, 401);
  await post('login', { password });
  assert.deepEqual(await post('list'), []);
});
test('visits, heartbeats, display settings and site lifecycle', async () => {
  await post('login', { password });
  const { id } = await post('create', { name: 'Demo', origin });
  const visit = 'visit/' + id,
    token = randomUUID();
  await post(visit, { token, view: true }, 403);
  const hit = (view, status) => post(visit, { token, view }, status, origin);
  assert.equal((await hit(false)).online, 0);
  await hit(true);
  await hit(true);
  const stats = await hit(false);
  assert.deepEqual([stats.visitors, stats.views, stats.online, stats.days.length], [1, 2, 1, 30]);
  const config = {
    layout: 'inline',
    theme: 'rose',
    position: 'auto',
    metrics: ['uv'],
    detail: 'full',
  };
  await post('display', { id, config });
  assert.deepEqual((await hit(false)).display, config);
  await post('toggle', { id, enabled: false });
  await hit(true, 403);
  await post('remove', { id });
  await post('restore', { id });
  await hit(true, 403);
  await post('remove', { id });
  const {
    removed: [{ removedAt }],
  } = await post('list', { includeRemoved: true });
  await post('purge', { id, domain: 'wrong.example', removedAt }, 422);
  await post('purge', { id, domain: 'example.org', removedAt });
  await hit(true, 403);
});
test('password rotation invalidates sessions', async () => {
  await post('login', { password });
  const next = randomUUID();
  await post('password', { current: password, next });
  await post('list', {}, 401);
  await post('login', { password }, 401);
  await post('login', { password: next });
  await post('logout');
  await post('list', {}, 401);
});
