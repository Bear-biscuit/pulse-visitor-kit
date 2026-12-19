import { DatabaseSync } from 'node:sqlite';
import { createServer } from 'node:http';
import { randomUUID, randomBytes, createHash } from 'node:crypto';
import { passwords } from './password.mjs';

const auth = passwords(process.env.ADMIN_HASH_FILE || './data/admin.hash');
const base = process.env.BASE || 'http://localhost:5173';
const db = new DatabaseSync(process.env.DB_PATH || './data/pulse.sqlite');
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS sites(id TEXT PRIMARY KEY,name TEXT,origin TEXT UNIQUE,enabled INTEGER DEFAULT 1,uv INTEGER DEFAULT 0,pv INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS visitors(site TEXT,id TEXT,seen INTEGER,PRIMARY KEY(site,id));
CREATE INDEX IF NOT EXISTS recent ON visitors(site,seen);
CREATE TABLE IF NOT EXISTS daily(site TEXT,date TEXT,uv INTEGER,pv INTEGER,PRIMARY KEY(site,date));`);
const query = (sql) => db.prepare(sql);
const day = (t) => new Date(t + 28800000).toISOString().slice(0, 10);
const hash = (s) => createHash('sha256').update(s).digest();
const sessions = new Map();
db.exec('CREATE TABLE IF NOT EXISTS display(site TEXT PRIMARY KEY, config TEXT NOT NULL)');
const display = query('SELECT config FROM display WHERE site=?');
function valid(c) {
  return (
    c &&
    ['full', 'compact', 'inline'].includes(c.layout) &&
    ['light', 'dark', 'rose', 'forest'].includes(c.theme) &&
    ['auto', 'start', 'end', 'hidden'].includes(c.position) &&
    ['compact', 'full'].includes(c.detail) &&
    Array.isArray(c.metrics) &&
    c.metrics.length > 0 &&
    new Set(c.metrics).size === c.metrics.length &&
    c.metrics.every((k) => ['online', 'uv', 'pv', 'visitors', 'views'].includes(k)) &&
    Object.keys(c).length === 5
  );
}
const find = query('SELECT seen FROM visitors WHERE site=? AND id=?');
const save = query('INSERT OR REPLACE INTO visitors VALUES(?,?,?)');
const increase = query('UPDATE sites SET uv=uv+?,pv=pv+1 WHERE id=?');
const add = query(
  'INSERT INTO daily VALUES(?,?,?,1) ON CONFLICT(site,date) DO UPDATE SET uv=uv+excluded.uv,pv=pv+1',
);
function record(site, token, view, now) {
  const key = hash(site + token).toString('hex');
  const prior = find.get(site, key);
  const today = day(now);
  if (!view && (!prior || day(prior.seen) !== today)) return;
  db.exec('BEGIN IMMEDIATE');
  try {
    if (view) {
      increase.run(Number(!prior), site);
      add.run(site, today, Number(!prior || day(prior.seen) !== today));
    }
    save.run(site, key, now);
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
const online = query('SELECT count(*) n FROM visitors WHERE site=? AND seen>=?');
const history = query('SELECT date,uv,pv FROM daily WHERE site=? AND date>=?');
db.exec(
  'CREATE TABLE IF NOT EXISTS removed(site TEXT PRIMARY KEY, wasEnabled INTEGER NOT NULL, removedAt INTEGER NOT NULL)',
);
const getSite = query('SELECT * FROM sites WHERE id=? AND id NOT IN (SELECT site FROM removed)');
const archived = query(
  'SELECT s.id,s.name,s.origin,r.wasEnabled,r.removedAt FROM sites s JOIN removed r ON s.id=r.site ORDER BY r.removedAt DESC',
);
function setRemoved(id, remove) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = remove
      ? query('INSERT OR IGNORE INTO removed SELECT id,enabled,? FROM sites WHERE id=?').run(
          Date.now(),
          id,
        )
      : query('DELETE FROM removed WHERE site=? RETURNING wasEnabled').get(id);
    const changed = remove ? result.changes : !!result;
    if (changed)
      query('UPDATE sites SET enabled=? WHERE id=?').run(remove ? 0 : result.wasEnabled, id);
    db.exec('COMMIT');
    return changed;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
function stats(s, now) {
  const days = Array.from({ length: 30 }, (_, i) => ({
    date: day(now - (29 - i) * 86400000),
    uv: 0,
    pv: 0,
  }));
  const rows = new Map(history.all(s.id, days[0].date).map((d) => [d.date, d]));
  return {
    display: JSON.parse(display.get(s.id)?.config || 'null'),
    visitors: s.uv,
    views: s.pv,
    online: s.enabled ? online.get(s.id, now - 120000).n : 0,
    days: days.map((d) => rows.get(d.date) || d),
  };
}
export const server = createServer(async (req, res) => {
  const send = (data, status = 200) =>
    res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(data));
  const fail = (status = 400) => send({ error: true }, status);
  res.setHeader('Cache-Control', 'no-store');
  try {
    const path = req.url,
      origin = req.headers.origin;
    const id = path.match(/^\/api\/visit\/([0-9a-f-]{36})$/)?.[1];
    const now = Date.now();
    if (id) {
      const site = getSite.get(id);
      if (!site || origin !== site.origin) return fail(403);
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.setHeader('Access-Control-Allow-Methods', 'POST');
      res.setHeader('Access-Control-Max-Age', '600');
      if (req.method === 'OPTIONS') return res.writeHead(204).end();
      if (!site.enabled) return fail(403);
    } else if (origin !== base) return fail(403);
    if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json') return fail();
    req.setEncoding('utf8');
    let raw = '';
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 2048) return fail(413);
    }
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return fail();
    }
    if (!body || typeof body !== 'object') return fail();
    if (id) {
      if (
        typeof body.view !== 'boolean' ||
        typeof body.token !== 'string' ||
        !/^[a-f0-9-]{36}$/.test(body.token) ||
        !getSite.get(id)?.enabled
      )
        return fail();
      record(id, body.token, body.view, Date.now());
      return send(stats(getSite.get(id), Date.now()));
    }
    for (const [k, t] of sessions) if (t <= now) sessions.delete(k);
    const sid = req.headers.cookie?.match(/(?:^|; *)__Host-pulse=([0-9a-f]{64})/)?.[1];
    const cookie = (v, age) =>
      res.setHeader(
        'Set-Cookie',
        '__Host-pulse=' + v + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' + age,
      );
    if (path === '/api/login') {
      if (!(await auth.verify(body.password))) return fail(401);
      const k = randomBytes(32).toString('hex');
      sessions.set(k, now + 43200000);
      cookie(k, 43200);
      return send({});
    }
    if (path === '/api/session') return send({ logged: sessions.has(sid) });
    if (!sessions.has(sid)) return fail(401);
    if (path === '/api/password') {
      const status = await auth.change(body.current, body.next);
      if (status !== 200) return fail(status);
      sessions.clear();
      cookie('', 0);
      return send({});
    }
    if (path === '/api/logout') {
      sessions.delete(sid);
      cookie('', 0);
      return send({});
    }
    if (path === '/api/create') {
      let url;
      try {
        url = new URL(body.origin);
      } catch {
        return fail();
      }
      if (
        url.protocol !== 'https:' ||
        url.pathname !== '/' ||
        url.username ||
        url.password ||
        url.search ||
        url.hash ||
        url.origin === base ||
        typeof body.name !== 'string' ||
        !body.name.trim() ||
        body.name.length > 40
      )
        return fail();
      if (
        query('SELECT 1 FROM sites JOIN removed ON sites.id=removed.site WHERE origin=?').get(
          url.origin,
        )
      )
        return fail(410);
      const key = randomUUID();
      if (
        !query('INSERT OR IGNORE INTO sites(id,name,origin) VALUES(?,?,?)').run(
          key,
          body.name.trim(),
          url.origin,
        ).changes
      )
        return fail(409);
      return send({ id: key });
    }
    if (path === '/api/purge') {
      const { id, domain, removedAt } = body;
      if (typeof id !== 'string' || typeof domain !== 'string' || !Number.isSafeInteger(removedAt))
        return fail(400);
      db.exec('BEGIN IMMEDIATE');
      try {
        const row = query(
          'SELECT origin FROM sites JOIN removed ON site=id WHERE id=? AND removedAt=?',
        ).get(id, removedAt);
        if (!row || new URL(row.origin).host !== domain.trim().toLowerCase()) {
          db.exec('ROLLBACK');
          return fail(row ? 422 : 404);
        }
        for (const table of ['visitors', 'daily', 'display', 'removed'])
          query('DELETE FROM ' + table + ' WHERE site=?').run(id);
        query('DELETE FROM sites WHERE id=?').run(id);
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      return send({ ok: true });
    }
    if (path === '/api/remove' || path === '/api/restore') {
      if (typeof body.id !== 'string' || !setRemoved(body.id, path === '/api/remove'))
        return fail(404);
      return send({ ok: true });
    }
    if (
      path === '/api/toggle' &&
      typeof body.id === 'string' &&
      typeof body.enabled === 'boolean'
    ) {
      if (!getSite.get(body.id)) return fail(404);
      query('UPDATE sites SET enabled=? WHERE id=?').run(Number(body.enabled), body.id);
      return send({});
    }
    if (path === '/api/display') {
      if (typeof body.id !== 'string' || !getSite.get(body.id)) return fail(404);
      if (body.config === null) query('DELETE FROM display WHERE site=?').run(body.id);
      else if (valid(body.config))
        query('INSERT OR REPLACE INTO display VALUES(?,?)').run(
          body.id,
          JSON.stringify(body.config),
        );
      else return fail(422);
      return send({ ok: true });
    }
    if (path === '/api/list') {
      const sites = query('SELECT * FROM sites WHERE id NOT IN (SELECT site FROM removed)')
        .all()
        .map((s) => ({ ...s, ...stats(s, now) }));
      return send(body.includeRemoved === true ? { sites, removed: archived.all() } : sites);
    }
    return fail(404);
  } catch (e) {
    console.error(e.message);
    if (!res.headersSent) fail(500);
  }
}).listen(Number(process.env.PORT ?? 8787), process.env.BIND || '127.0.0.1');
