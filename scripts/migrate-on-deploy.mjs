// Runs before `next build`. On Vercel production builds only, applies db/schema.sql to the
// live database. Every statement in schema.sql is idempotent, so this is safe on every deploy.
// If it fails, the build fails and the previous production deploy stays live.
// Local builds and preview builds skip it.
import { spawnSync } from 'node:child_process'

if (process.env.VERCEL_ENV !== 'production') {
  console.log('migrate-on-deploy: not a production build, skipping.')
  process.exit(0)
}
if (!process.env.DATABASE_URL) {
  console.error('migrate-on-deploy: DATABASE_URL is not available at build time. Add it to the Production environment on Vercel.')
  process.exit(1)
}
const run = spawnSync(process.execPath, ['scripts/migrate.mjs'], { stdio: 'inherit' })
process.exit(run.status ?? 1)
