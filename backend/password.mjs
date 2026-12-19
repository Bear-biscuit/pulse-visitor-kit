import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
const derive = (value, salt) =>
  promisify(scrypt)(value, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
export async function encode(value) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + (await derive(value, salt)).toString('hex');
}
export function passwords(file) {
  let encoded = readFileSync(file, 'utf8').trim();
  if (!/^[a-f0-9]{32}:[a-f0-9]{64}$/.test(encoded)) throw Error('Invalid admin hash');
  let active = 0;
  async function verify(value) {
    if (typeof value !== 'string' || value.length > 128 || active >= 3) return false;
    const version = encoded;
    const [salt, digest] = version.split(':');
    active++;
    try {
      const actual = await derive(value, salt);
      return version === encoded && timingSafeEqual(actual, Buffer.from(digest, 'hex'));
    } finally {
      active--;
    }
  }
  async function change(current, next) {
    const version = encoded;
    if (typeof next !== 'string' || next.trim().length < 8 || next.length > 128 || next === current)
      return 422;
    if (!(await verify(current))) return 403;
    const updated = await encode(next);
    if (encoded !== version) return 403;
    writeFileSync(file + '.tmp', updated, { mode: 0o600, flush: true });
    renameSync(file + '.tmp', file);
    encoded = updated;
    return 200;
  }
  return { verify, change };
}
