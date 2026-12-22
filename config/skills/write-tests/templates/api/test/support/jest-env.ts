import { testDatabaseUrl } from './database';

process.env.DATABASE_URL = testDatabaseUrl().url.href;
