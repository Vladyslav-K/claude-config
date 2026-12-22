import { execFileSync } from 'node:child_process';
import { createTestDatabase, testDatabaseUrl } from './database.js';

export default async function setup() {
  await createTestDatabase();
  execFileSync('pnpm', ['run', 'migration:run'], {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: testDatabaseUrl().url.href },
  });
}
