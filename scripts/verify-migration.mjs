/**
 * PROJ-31: Supabase Cloud und neue Produktion nach dem Umzug abgleichen.
 *
 *   npm run migrate:verify
 *
 * Vergleicht über die öffentlichen APIs (Service-Role):
 *  - Zeilen pro Tabelle und Sicht (Liste aus dem OpenAPI-Schema von PostgREST)
 *  - Nutzer: E-Mails, Bestätigung, Sperre, app_metadata (Rolle, is_test …)
 *  - Fotos: Dateinamen und Größen im Bucket whisky-photos
 * Exit-Code 1 bei Abweichungen. Schema, Policies und Rechte prüft schon migrate-from-cloud.sh.
 */
import { PHOTO_BUCKET, listPhotoFiles } from './_supa.mjs'
import { migrationClients } from './_migrate-env.mjs'

const { source, target } = migrationClients()
const problems = []

// ---- Tabellen und Sichten -------------------------------------------------
async function relations(side) {
  const key = side.key
  const res = await fetch(`${side.url}/rest/v1/`, { headers: { apikey: key, Authorization: `Bearer ${key}` } })
  if (!res.ok) throw new Error(`OpenAPI ${side.url}: HTTP ${res.status}`)
  const spec = await res.json()
  return Object.keys(spec.paths ?? {})
    .filter((p) => p !== '/' && !p.startsWith('/rpc/'))
    .map((p) => p.slice(1))
    .sort()
}

async function count(side, rel) {
  const { count: n, error } = await side.supabase.from(rel).select('*', { count: 'exact', head: true })
  return error ? `Fehler: ${error.message}` : n
}

const [srcRels, dstRels] = await Promise.all([relations(source), relations(target)])
const allRels = [...new Set([...srcRels, ...dstRels])].sort()
console.log('  Tabelle/Sicht                          Cloud     Ziel')
for (const rel of allRels) {
  const [a, b] = await Promise.all([
    srcRels.includes(rel) ? count(source, rel) : 'fehlt',
    dstRels.includes(rel) ? count(target, rel) : 'fehlt',
  ])
  const ok = a === b
  if (!ok) problems.push(`${rel}: Cloud ${a}, Ziel ${b}`)
  console.log(`  ${rel.padEnd(36)} ${String(a).padStart(7)}  ${String(b).padStart(7)}  ${ok ? 'ok' : 'ABWEICHUNG'}`)
}

// ---- Nutzer ---------------------------------------------------------------
async function users(side) {
  const out = []
  for (let page = 1; ; page += 1) {
    const { data, error } = await side.supabase.auth.admin.listUsers({ page, perPage: 200 })
    if (error) throw new Error(`Nutzer ${side.url}: ${error.message}`)
    out.push(...data.users)
    if (data.users.length < 200) break
  }
  return new Map(out.map((u) => [u.id, u]))
}

const sortKeys = (o) =>
  JSON.stringify(o ?? {}, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v,
  )
const userFingerprint = (u) =>
  sortKeys({
    email: u.email,
    confirmed: Boolean(u.email_confirmed_at),
    banned: u.banned_until ?? null,
    app_metadata: u.app_metadata,
    user_metadata: u.user_metadata,
  })

const [srcUsers, dstUsers] = await Promise.all([users(source), users(target)])
let userDiffs = 0
for (const [id, u] of srcUsers) {
  const v = dstUsers.get(id)
  if (!v) problems.push(`Nutzer fehlt im Ziel: ${u.email}`)
  else if (userFingerprint(u) !== userFingerprint(v)) problems.push(`Nutzer weicht ab: ${u.email}`)
  else continue
  userDiffs += 1
}
for (const [id, v] of dstUsers) {
  if (!srcUsers.has(id)) {
    problems.push(`Nutzer nur im Ziel: ${v.email}`)
    userDiffs += 1
  }
}
console.log(`\n  Nutzer: Cloud ${srcUsers.size}, Ziel ${dstUsers.size}, Abweichungen ${userDiffs}`)

// ---- Fotos ----------------------------------------------------------------
const [srcFiles, dstFiles] = await Promise.all([
  listPhotoFiles(source.supabase, ''),
  listPhotoFiles(target.supabase, ''),
])
const dstSize = new Map(dstFiles.map((f) => [f.name, f.size]))
const missing = srcFiles.filter((f) => dstSize.get(f.name) !== f.size)
const extra = dstFiles.filter((f) => !srcFiles.some((s) => s.name === f.name))
missing.forEach((f) => problems.push(`Foto fehlt/abweichend im Ziel: ${f.name}`))
extra.forEach((f) => problems.push(`Foto nur im Ziel: ${f.name}`))
console.log(`  Fotos (${PHOTO_BUCKET}): Cloud ${srcFiles.length}, Ziel ${dstFiles.length}, Abweichungen ${missing.length + extra.length}`)

// ---- Ergebnis -------------------------------------------------------------
if (problems.length) {
  console.error(`\n  ${problems.length} Abweichung(en):`)
  problems.slice(0, 50).forEach((p) => console.error(`    - ${p}`))
  if (problems.length > 50) console.error(`    … und ${problems.length - 50} weitere`)
  console.error('')
  process.exit(1)
}
console.log('\n  Alles stimmt überein.\n')
