import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { encode } from './password.mjs';

const file = process.env.ADMIN_HASH_FILE || './data/admin.hash';
mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
const password = randomBytes(24).toString('base64url');
try {
  writeFileSync(file, await encode(password), { mode: 0o600, flag: 'wx' });
  console.log('初始管理员密码（仅显示一次，登录后请更改）', password);
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.error('密码文件已存在，未覆盖。');
  process.exitCode = 1;
}
