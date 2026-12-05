/**
 * PROJ-31: TypeScript-Typen aus der Staging-Datenbank erzeugen.
 *
 *   npm run db:types            → src/lib/supabase/types.ts aus Staging
 *   npm run db:types:cloud      → alter Weg über Supabase Cloud (bis zum Umschalten)
 *
 * Die Supabase-CLI bräuchte dafür lokal Docker. Stattdessen fragt das Skript
 * per SSH den postgres-meta-Container auf dem Server, der denselben Generator
 * enthält (die CLI nutzt intern auch postgres-meta).
 *
 * SSH-Ziel: Variable DB_TYPES_SSH (Standard: "whizzky", ein Host-Eintrag in
 * ~/.ssh/config). Der Schlüssel sollte im ssh-agent geladen sein.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'

const sshHost = process.env.DB_TYPES_SSH || 'whizzky'
const container = process.env.DB_TYPES_CONTAINER || 'whizzky-staging-meta'
const out = 'src/lib/supabase/types.ts'

// Läuft im Container (Node ist dort vorhanden), per stdin übergeben, damit
// keine Anführungszeichen durch SSH und Docker gereicht werden müssen.
const remoteScript = `
const q = new URLSearchParams({
  included_schemas: 'public',
  detect_one_to_one_relationships: 'true',
  postgrest_version: process.env.PGRST_VERSION || '14.18',
})
fetch('http://localhost:8080/generators/typescript?' + q)
  .then(async (r) => {
    const t = await r.text()
    if (!r.ok) { console.error('postgres-meta antwortet ' + r.status + ': ' + t); process.exit(1) }
    process.stdout.write(t)
  })
  .catch((e) => { console.error(e.message); process.exit(1) })
`

// Unter Windows das System-OpenSSH nehmen: nur das nutzt den Windows-ssh-agent
// (das ssh aus Git Bash kennt ihn nicht und fragt nach der Passphrase).
const winSsh = 'C:\\Windows\\System32\\OpenSSH\\ssh.exe'
const sshBin =
  process.env.DB_TYPES_SSH_BIN || (process.platform === 'win32' && existsSync(winSsh) ? winSsh : 'ssh')

const res = spawnSync(sshBin, [sshHost, 'docker', 'exec', '-i', container, 'node', '-'], {
  input: remoteScript,
  encoding: 'utf8',
  maxBuffer: 20 * 1024 * 1024,
})

if (res.status !== 0 || !res.stdout.includes('export type Database')) {
  console.error(`\n  Typen konnten nicht erzeugt werden (ssh ${sshHost}, Container ${container}).`)
  if (res.error) console.error('  ' + res.error.message)
  if (res.stderr) console.error(res.stderr)
  process.exit(1)
}

writeFileSync(out, res.stdout)
console.log(`  ${out} geschrieben (${res.stdout.length} Zeichen) — mit "git diff" prüfen.`)
