import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const command = process.argv[2];

if (command === 'seed') {
  const seedSql = readFileSync(join(process.cwd(), 'db/seed/seed.sql'));
  execSync('docker exec -i lms-postgres psql -v ON_ERROR_STOP=1 -U lms_user -d lms_db', {
    input: seedSql,
    stdio: ['pipe', 'inherit', 'inherit'],
  });
} else if (command === 'dump-schema') {
  const migrationsDir = join(process.cwd(), 'db/migrations');
  const repeatableDir = join(process.cwd(), 'db/repeatable');
  const outDir = join(process.cwd(), 'db/queries');
  mkdirSync(outDir, { recursive: true });

  const migrationFiles = readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  const repeatableFiles = readdirSync(repeatableDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const parts = [
    '-- Auto-generated combined schema (migrations + repeatable programmable objects)',
    ...migrationFiles.map((f) => readFileSync(join(migrationsDir, f), 'utf8')),
    ...repeatableFiles.map((f) => readFileSync(join(repeatableDir, f), 'utf8')),
  ];

  writeFileSync(join(outDir, 'schema.sql'), parts.join('\n\n'), 'utf8');
  console.log(`Wrote db/queries/schema.sql (${migrationFiles.length} migrations, ${repeatableFiles.length} repeatable)`);
} else {
  console.error('Usage: node scripts/db-tools.mjs <seed|dump-schema>');
  process.exit(1);
}
