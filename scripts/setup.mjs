import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';

try {
  writeFileSync('.dev.vars',
    `ADMIN_PASSWORD=${randomBytes(18).toString('base64url')}\nSESSION_SECRET=${randomBytes(36).toString('hex')}\n`,
    { flag: 'wx', mode: 0o600 });
  console.log('Local-only secrets generated. Open .dev.vars to see your local admin password.');
} catch (e) {
  if (e.code !== 'EEXIST') throw e;
  console.log('Kept your existing .dev.vars.');
}
