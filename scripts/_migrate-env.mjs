/**
 * PROJ-31: Quelle (Supabase Cloud) und Ziel (neue Produktion) für die Umzugsskripte.
 *
 *   .env.cloud.local       → NEXT_PUBLIC_SUPABASE_URL (…supabase.co) + SUPABASE_SERVICE_ROLE_KEY
 *   .env.production.local  → NEXT_PUBLIC_SUPABASE_URL (https://api.whizzky.melhar.de) + SUPABASE_SERVICE_ROLE_KEY
 *
 * Beide Dateien sind gitignored. Ausgegeben werden nur die Adressen, nie Keys.
 */
import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

import { makeServiceClient } from './_supa.mjs'

function load(file) {
  if (!existsSync(file)) {
    console.error(`\n  ${file} fehlt (siehe docs/production/vps-self-hosted.md, Phase 5).\n`)
    process.exit(1)
  }
  return parseEnv(readFileSync(file, 'utf8'))
}

export function migrationClients() {
  const source = makeServiceClient(load('.env.cloud.local'), '.env.cloud.local')
  const target = makeServiceClient(load('.env.production.local'), '.env.production.local')

  if (!/\.supabase\.co$/.test(source.url)) {
    console.error(`\n  Quelle muss Supabase Cloud sein, ist aber ${source.url}\n`)
    process.exit(1)
  }
  if (target.url !== 'https://api.whizzky.melhar.de') {
    console.error(`\n  Ziel muss die neue Produktion sein, ist aber ${target.url}\n`)
    process.exit(1)
  }
  console.log(`\n  Quelle: ${source.url}\n  Ziel:   ${target.url}\n`)
  return { source, target }
}
