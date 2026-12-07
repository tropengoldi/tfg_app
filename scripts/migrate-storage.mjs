/**
 * PROJ-31: Whisky-Fotos von Supabase Cloud in die neue Produktion kopieren.
 *
 *   npm run migrate:storage              → kopiert alle Fotos, die im Ziel noch fehlen
 *   npm run migrate:storage -- --dry-run → zeigt nur, was kopiert würde
 *
 * Läuft vom PC über die öffentlichen APIs (Service-Role). Mehrfach ausführbar: Dateien, die im Ziel schon
 * mit gleicher Größe liegen, werden übersprungen. Die Datenbank-Zeilen (photo_path …) kommen aus
 * deploy/migrate/migrate-from-cloud.sh, die Pfade bleiben gleich.
 */
import { PHOTO_BUCKET, listPhotoFiles } from './_supa.mjs'
import { migrationClients } from './_migrate-env.mjs'

const dryRun = process.argv.includes('--dry-run')
const PARALLEL = 4

const { source, target } = migrationClients()

// Andere Buckets als whisky-photos gibt es laut Migrationen nicht; falls doch, laut melden.
const { data: buckets, error: bucketErr } = await source.supabase.storage.listBuckets()
if (bucketErr) throw new Error(`Buckets lesen: ${bucketErr.message}`)
const others = buckets.map((b) => b.id).filter((id) => id !== PHOTO_BUCKET)
if (others.length) console.warn(`  Achtung: weitere Buckets in der Cloud, werden NICHT kopiert: ${others.join(', ')}`)

const [srcFiles, dstFiles] = await Promise.all([
  listPhotoFiles(source.supabase, ''),
  listPhotoFiles(target.supabase, ''),
])
const dstByName = new Map(dstFiles.map((f) => [f.name, f]))
const todo = srcFiles.filter((f) => dstByName.get(f.name)?.size !== f.size)

console.log(`  Cloud: ${srcFiles.length} Dateien, Ziel: ${dstFiles.length}, zu kopieren: ${todo.length}`)
if (dryRun || todo.length === 0) {
  if (dryRun) todo.slice(0, 20).forEach((f) => console.log(`    ${f.name}`))
  if (dryRun && todo.length > 20) console.log(`    … und ${todo.length - 20} weitere`)
  process.exit(0)
}

let done = 0
const failed = []
async function copy(file) {
  try {
    const { data: blob, error: dlErr } = await source.supabase.storage.from(PHOTO_BUCKET).download(file.name)
    if (dlErr) throw new Error(`download: ${dlErr.message}`)
    const { error: upErr } = await target.supabase.storage
      .from(PHOTO_BUCKET)
      .upload(file.name, blob, { contentType: blob.type || 'image/jpeg', upsert: true })
    if (upErr) throw new Error(`upload: ${upErr.message}`)
  } catch (e) {
    failed.push(`${file.name}: ${e.message}`)
  }
  done += 1
  if (done % 10 === 0 || done === todo.length) process.stdout.write(`\r  ${done}/${todo.length}`)
}

const queue = [...todo]
await Promise.all(
  Array.from({ length: PARALLEL }, async () => {
    while (queue.length) await copy(queue.shift())
  }),
)
console.log('')

if (failed.length) {
  console.error(`\n  ${failed.length} fehlgeschlagen (einfach erneut ausführen):`)
  failed.forEach((f) => console.error(`    ${f}`))
  process.exit(1)
}
console.log(`  ${todo.length} Fotos kopiert. Weiter mit: npm run migrate:verify\n`)
