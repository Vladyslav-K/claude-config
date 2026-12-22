import { Client } from 'pg';

// Tables where the ORM keeps the list of applied migrations
const MIGRATION_TABLES = [
  'migrations',
  '_prisma_migrations',
  'mikro_orm_migrations',
];

// Tests empty the whole database, so only one named *_test is accepted
export const testDatabaseUrl = () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? '');
  const name = url.pathname.slice(1);
  if (!name.endsWith('_test')) {
    throw new Error(
      `TEST_DATABASE_URL must point to a *_test database, not "${name}"`,
    );
  }
  return { url, name };
};

const withClient = async <T>(
  connectionString: string,
  run: (client: Client) => Promise<T>,
) => {
  const client = new Client({ connectionString });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
};

export const createTestDatabase = () => {
  const { url, name } = testDatabaseUrl();
  const server = new URL(url);
  server.pathname = '/postgres';
  return withClient(server.href, async (client) => {
    const { rowCount } = await client.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [name],
    );
    if (!rowCount) {
      await client.query(`CREATE DATABASE ${client.escapeIdentifier(name)}`);
    }
  });
};

export const cleanDatabase = () =>
  withClient(testDatabaseUrl().url.href, async (client) => {
    const { rows } = await client.query<{ tablename: string }>(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> ALL($1)",
      [MIGRATION_TABLES],
    );
    if (!rows.length) return;
    const tables = rows.map((row) => client.escapeIdentifier(row.tablename));
    await client.query(
      `TRUNCATE ${tables.join(', ')} RESTART IDENTITY CASCADE`,
    );
  });
