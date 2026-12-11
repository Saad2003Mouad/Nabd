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

const client = new Client({
  connectionString: env.NABD_DIRECT_URL.replace(/sslmode=[^&]+/, 'sslmode=no-verify'),
  ssl: { rejectUnauthorized: false },
});
await client.connect();
const result = await client.query(
  'select migration_name, finished_at, rolled_back_at, applied_steps_count, logs from _prisma_migrations order by started_at',
);
console.log(JSON.stringify(result.rows, null, 2));
await client.end();
