// Creates / updates the Neon (PostgreSQL) schema and seeds the default tracks.
// Usage: npm run db:migrate
import 'dotenv/config';
import { closePool, ensureDatabaseReady, getPool, isPostgresConfigured } from '../server/pg.ts';

if (!isPostgresConfigured()) {
  console.error('DATABASE_URL is not set. Add your Neon connection string to .env first.');
  process.exit(1);
}
try {
  await ensureDatabaseReady();
  const { rows } = await getPool().query(
    "select (select count(*) from events) as events, (select count(*) from registrations) as registrations, current_database() as db"
  );
  console.log(`Neon schema ready on "${rows[0].db}": ${rows[0].events} tracks, ${rows[0].registrations} registrations.`);
} catch (err) {
  console.error('Migration failed:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await closePool();
}
