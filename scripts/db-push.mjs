/**
 * PROJ-31: Migrationen in eine selbst gehostete Datenbank einspielen.
 *
 *   npm run db:push           → Staging   (SUPABASE_DB_URL aus .env.local)
 *   npm run db:push:prod      → Produktion (SUPABASE_DB_URL aus .env.production.local, mit Rückfrage)
 *   npm run db:push:cloud     → Supabase Cloud (alter Weg, bis zum Umschalten)
 *
 * Voraussetzung: SSH-Tunnel zum Server läuft (siehe docs/production/vps-self-hosted.md),
 * SUPABASE_DB_URL zeigt auf den lokalen Tunnel-Port, z. B.
 *   postgresql://postgres:<POSTGRES_PASSWORD>@127.0.0.1:5433/postgres?sslmode=disable
 *
 * Weitere Argumente gehen an `supabase db push`, z. B. --dry-run.
 */
import { spawnSync } from 'node:child_process'
import { createInterface } from 'node:readline/promises'

const args = process.argv.slice(2)
const isProd = args.includes('--prod')
const passThrough = args.filter((a) => a !== '--prod')

const dbUrl = (process.env.SUPABASE_DB_URL ?? '').trim().replace(/^['"]|['"]$/g, '')
const envFile = isProd ? '.env.production.local' : '.env.local'

if (!/^postgres(ql)?:\/\/[^@]+@(127\.0\.0\.1|localhost):\d+\/\w+/.test(dbUrl)) {
  console.error(
    `\n  SUPABASE_DB_URL in ${envFile} fehlt oder zeigt nicht auf den lokalen SSH-Tunnel.\n` +
      '  Erwartet: postgresql://postgres:<passwort>@127.0.0.1:<port>/postgres?sslmode=disable\n',
  )
  process.exit(1)
}

const port = new URL(dbUrl.replace(/^postgres(ql)?:/, 'http:')).port
console.log(`\n  Ziel: ${isProd ? 'PRODUKTION' : 'Staging'} (lokaler Tunnel-Port ${port})`)

if (isProd) {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const answer = await rl.question('  Zum Fortfahren PRODUKTION eintippen: ')
  rl.close()
  if (answer.trim() !== 'PRODUKTION') {
    console.log('  Abgebrochen.\n')
    process.exit(1)
  }
}

// Produktion: Die Rückfrage oben ersetzt die Ja/Nein-Abfrage der CLI. Die CLI bekommt keinen Zugriff auf
// die Konsole (stdin 'ignore') und läuft mit --yes. Nach Nodes eigener Abfrage hing sie unter Windows
// sonst bei „Connecting to remote server…“.
const cliArgs = ['supabase', 'db', 'push', '--db-url', dbUrl, ...passThrough, ...(isProd ? ['--yes'] : [])]
const result = spawnSync('npx', cliArgs, {
  stdio: isProd ? ['ignore', 'inherit', 'inherit'] : 'inherit',
  shell: process.platform === 'win32',
})
process.exit(result.status ?? 1)
