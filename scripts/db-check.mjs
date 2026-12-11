import { Client } from 'pg';
import { readFileSync } from 'node:fs';

const env = Object.fromEntries(
  readFileSync('.env.local', 'utf8')
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith('#') && line.includes('='))
    .map((line) => {
      const index = line.indexOf('=');
      return [line.slice(0, index), line.slice(index + 1).replace(/^"|"$/g, '')];
    }),
);

const which = process.argv[2] === 'direct' ? 'NABD_DIRECT_URL' : 'NABD_DATABASE_URL';
const connectionString = env[which].replace(/sslmode=[^&]+/, 'sslmode=no-verify');
const client = new Client({ connectionString, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 20000 });

try {
  await client.connect();
  const result = await client.query('select current_database() as db, current_user as usr, version() as version');
  console.log(`${which}: connected to ${result.rows[0].db} as ${result.rows[0].usr}`);
  console.log(result.rows[0].version.split(',')[0]);
} catch (error) {
  console.error(`${which}: ${error.message}`);
  if (error.code) console.error(`code=${error.code}`);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
