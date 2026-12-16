/**
 * PROJ-32 · Terminabstimmung (Doodle-artig) — E2E gegen Staging.
 *
 * Alle Personen sind Wegwerf-Testkonten (PROJ-26), der Admin ist ein Wegwerf-Admin.
 * Test-Abstimmungen laden nur Testkonten ein, echte Mitglieder bekommen also
 * keine Mails. App-Mails von Staging landen in Mailpit (bzw. scheitern ohne Tunnel;
 * dann zeigt die App einen Hinweis, speichert aber trotzdem — beides ist ok).
 *
 * Abstimmungen für die einzelnen Fälle werden meist direkt per RPC als die
 * jeweilige Person angelegt (schneller, unabhängig vom Formular); das Formular
 * selbst prüfen eigene Tests.
 */
import { createClient } from '@supabase/supabase-js'
import { expect as baseExpect, test, type Page } from '@playwright/test'

import {
  createDisposableAdmin,
  createDisposableUser,
  deleteUser,
  fillField,
  hasServiceClient,
  login,
  SEED_PASSWORD,
  serviceClient,
  setActive,
} from './helpers/auth'

// Nach Aktionen lädt die Seite per router.refresh() neu; im Parallellauf beider Browser
// dauert das mitunter länger als die üblichen 5 s.
const expect = baseExpect.configure({ timeout: 15_000 })

const STAMP = `${Date.now()}p${process.pid}`
/** Anzeigename eines Wegwerfkontos (createDisposableUser: „QA <tag>“) — mit Stempel eindeutig je Lauf. */
const NAME = (tag: 'c' | 'g' | 'h') => `QA p32${tag}${STAMP}`

test.describe.configure({ mode: 'serial' })
test.skip(!hasServiceClient, 'Service-Client nötig')
test.beforeEach(() => test.setTimeout(120_000))

type U = { id: string; email: string }
let creator: U
let guest: U
let guest2: U
let outsider: U
let admin: U

// --- Datum (Europe/Berlin, wie App und DB) ----------------------------------
function berlinToday(): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}
function inDays(n: number): string {
  const d = new Date(`${berlinToday()}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

// --- Abstimmung direkt anlegen (als Person, per RPC) -------------------------
async function clientFor(email: string) {
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { error } = await c.auth.signInWithPassword({ email, password: SEED_PASSWORD })
  if (error) throw error
  return c
}

async function createPoll(
  by: U,
  invitees: U[],
  { title = `QA32 ${STAMP}`, days = [inDays(3), inDays(4), inDays(5)] }: { title?: string; days?: string[] } = {},
): Promise<string> {
  // Mail-Limit für Hilfs-Abstimmungen zurücksetzen
  await serviceClient().from('date_poll_mail_log').delete().eq('profile_id', by.id)
  const c = await clientFor(by.email)
  const { data, error } = await c.rpc('create_date_poll', {
    p_title: title,
    p_deadline: null,
    p_days: days,
    p_invitee_ids: invitees.map((u) => u.id),
  })
  if (error) throw error
  return (data as { poll_id: string }[])[0].poll_id
}

async function vote(by: U, pollId: string, answers: Record<number, 'yes' | 'maybe' | 'no'>) {
  const { data: days } = await serviceClient()
    .from('date_poll_days')
    .select('id, day')
    .eq('poll_id', pollId)
    .order('day')
  const c = await clientFor(by.email)
  const entries = Object.entries(answers).map(([i, a]) => ({ dayId: days![Number(i)].id, a }))
  const { error } = await c.rpc('save_date_poll_votes', {
    p_poll: pollId,
    p_day_ids: entries.map((e) => e.dayId),
    p_answers: entries.map((e) => e.a),
  })
  if (error) throw error
}

async function openPoll(page: Page, pollId: string) {
  await page.goto(`/termine/${pollId}`, { waitUntil: 'networkidle' })
  await page.getByRole('heading', { level: 1 }).waitFor()
}

/** Zeile eines Tages (Liste der Tage) über die Antwort-Gruppe oder das Datum. */
function answerGroup(page: Page, index: number) {
  return page.getByRole('group', { name: /Deine Antwort für/ }).nth(index)
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(1)
}

test.beforeAll(async () => {
  if (!hasServiceClient) return
  creator = await createDisposableUser(`p32c${STAMP}`)
  guest = await createDisposableUser(`p32g${STAMP}`)
  guest2 = await createDisposableUser(`p32h${STAMP}`)
  outsider = await createDisposableUser(`p32o${STAMP}`)
  admin = await createDisposableAdmin(`p32a${STAMP}`)
})

test.afterAll(async () => {
  if (!hasServiceClient) return
  // Abstimmungen gehen per Kaskade mit den Konten
  for (const u of [creator, guest, guest2, outsider, admin]) if (u) await deleteUser(u.id)
})

// ===========================================================================
// Einstieg & Übersicht
// ===========================================================================

test('Startseite verlinkt „Termine“; ohne Abstimmungen Leerzustand', async ({ page }) => {
  await login(page, outsider.email)
  await expect(page.getByText('Offene Terminabstimmungen')).toHaveCount(0)
  await page.getByRole('link', { name: 'Termine', exact: true }).click()
  await expect(page).toHaveURL(/\/termine$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Termine' })).toBeVisible()
  await expect(page.getByText(/Noch keine Terminabstimmung/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Neue Abstimmung' })).toBeVisible()
})

test('Eingeladene sehen die Startseiten-Karte mit „Noch nicht abgestimmt“, nach dem Abstimmen den Fortschritt', async ({
  page,
}) => {
  const title = `QA32 Karte ${STAMP}`
  const pollId = await createPoll(creator, [guest], { title })
  await login(page, guest.email)
  const card = page.getByRole('region', { name: 'Offene Terminabstimmungen' })
  await expect(card.getByRole('link', { name: new RegExp(title) })).toBeVisible()
  await expect(card.getByText('Noch nicht abgestimmt')).toBeVisible()

  await vote(guest, pollId, { 0: 'yes', 1: 'no', 2: 'maybe' })
  await page.reload({ waitUntil: 'networkidle' })
  await expect(card.getByRole('link', { name: new RegExp(title) })).toBeVisible()
  await expect(card.getByText(/von \d+ abgestimmt/)).toBeVisible()
  await expect(card.getByText('Noch nicht abgestimmt')).toHaveCount(0)
})

test('Nicht Eingeladene sehen die Abstimmung weder in der Liste noch per Adresse', async ({ page }) => {
  const title = `QA32 Geheim ${STAMP}`
  const pollId = await createPoll(creator, [guest], { title })
  await login(page, outsider.email)
  await page.goto('/termine', { waitUntil: 'networkidle' })
  await expect(page.getByText(title)).toHaveCount(0)
  await openPoll(page, pollId)
  await expect(page.getByText(/gibt es nicht \(mehr\)/)).toBeVisible()
  // unsinnige ID → ebenfalls „nicht gefunden“, kein Fehlerbildschirm
  await page.goto('/termine/kein-uuid', { waitUntil: 'networkidle' })
  await expect(page.getByText(/gibt es nicht \(mehr\)/)).toBeVisible()
})

test('Link aus der Mail ohne Anmeldung → Login → zurück zur Abstimmung', async ({ page }) => {
  const pollId = await createPoll(creator, [guest])
  await page.goto(`/termine/${pollId}`)
  await expect(page).toHaveURL(new RegExp(`/login\\?redirect=%2Ftermine%2F${pollId}`))
  await fillField(page, 'E-Mail', guest.email)
  await fillField(page, 'Passwort', SEED_PASSWORD, true)
  await page.getByRole('button', { name: 'Anmelden' }).click()
  await page.waitForURL((u) => new URL(u).pathname === `/termine/${pollId}`, { timeout: 20_000 })
  await expect(page.getByRole('group', { name: /Deine Antwort für/ }).first()).toBeVisible()
})

// ===========================================================================
// Abstimmung starten (Formular + Date Picker)
// ===========================================================================

test('Formular: Pflichtfelder werden geprüft, nichts wird angelegt', async ({ page }) => {
  await login(page, creator.email)
  await page.goto('/termine/neu', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Abstimmung starten' }).click()
  await expect(page.getByText('Bitte einen Titel eingeben.')).toBeVisible()
  await expect(page.getByText('Bitte mindestens einen Tag wählen.')).toBeVisible()
  await expect(page).toHaveURL(/\/termine\/neu$/)

  // alle anderen abwählen → „mindestens eine weitere Person“
  await page.getByLabel('Titel').fill('QA32 leer')
  await page.locator('button[data-day]:not([disabled])').first().click()
  // alle abwählbaren Häkchen entfernen (die eigene Person ist gesperrt)
  const checkedFree = page.locator('button[role="checkbox"][data-state="checked"]:not([disabled])')
  while ((await checkedFree.count()) > 0) await checkedFree.first().click()
  await page.getByRole('button', { name: 'Abstimmung starten' }).click()
  await expect(page.getByText('Lade mindestens eine weitere Person ein.')).toBeVisible()
  await expect(page).toHaveURL(/\/termine\/neu$/)
})

test('Date Picker: vergangene Tage gesperrt, Auswahl als Liste, Obergrenze 15', async ({ page }) => {
  await login(page, creator.email)
  await page.goto('/termine/neu', { waitUntil: 'networkidle' })
  // Gestern (falls im angezeigten Monat) ist gesperrt
  const disabled = page.locator('button[data-day][disabled]')
  if (Number(berlinToday().slice(8, 10)) > 1) await expect(disabled.first()).toBeVisible()

  const free = page.locator('button[data-day]:not([disabled])')
  await free.nth(1).click()
  await free.nth(2).click()
  const chips = page.getByRole('list', { name: 'Gewählte Tage' }).getByRole('button')
  await expect(chips).toHaveCount(2)
  // nochmal antippen hebt die Auswahl auf
  await free.nth(2).click()
  await expect(chips).toHaveCount(1)
  // Chip entfernen
  await chips.first().click()
  await expect(chips).toHaveCount(0)

  // 15 Tage wählen (über Monatsgrenzen blättern, falls nötig)
  let picked = 0
  while (picked < 15) {
    const available = page.locator('button[data-day]:not([disabled])')
    const n = await available.count()
    for (let i = 0; i < n && picked < 15; i++) {
      const b = available.nth(i)
      if ((await b.getAttribute('data-selected-single')) === 'true') continue
      await b.click()
      picked = await chips.count()
    }
    if (picked < 15) await page.getByRole('button', { name: /next month|nächsten Monat/i }).click()
  }
  await expect(chips).toHaveCount(15)
  await expect(page.getByText('Höchstens 15 Tage pro Abstimmung – mehr geht nicht.')).toBeVisible()
  // ein 16. Tag wird nicht übernommen
  await page.getByRole('button', { name: /next month|nächsten Monat/i }).click()
  await page.locator('button[data-day]:not([disabled])').nth(5).click()
  await expect(chips).toHaveCount(15)
})

test('Abstimmung starten: Happy Path führt zur Abstimmung, startende Person ist dabei', async ({ page }) => {
  const title = `QA32 Start ${STAMP}`
  await login(page, creator.email)
  await page.goto('/termine/neu', { waitUntil: 'networkidle' })
  await page.getByLabel('Titel').fill(title)
  const free = page.locator('button[data-day]:not([disabled])')
  await free.nth(2).click()
  await free.nth(4).click()
  // eigene Person ist gesetzt und nicht abwählbar
  await expect(page.getByText('(du)')).toBeVisible()
  await page.getByRole('button', { name: 'Abstimmung starten' }).click()
  await page.waitForURL(/\/termine\/[0-9a-f-]{36}$/, { timeout: 30_000 })
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  await expect(page.getByRole('group', { name: /Deine Antwort für/ })).toHaveCount(2)
  await expect(page.getByText(/0 von \d+ haben abgestimmt/)).toBeVisible()

  const pollId = page.url().split('/').pop()!
  const { data: inv } = await serviceClient().from('date_poll_invitees').select('profile_id').eq('poll_id', pollId)
  const ids = (inv ?? []).map((r) => r.profile_id)
  expect(ids).toContain(creator.id)
  expect(ids).toContain(guest.id)
})

// ===========================================================================
// Abstimmen
// ===========================================================================

test('Abstimmen: speichern, bleibt nach Neuladen, nochmal tippen nimmt zurück', async ({ page }) => {
  const pollId = await createPoll(creator, [guest])
  await login(page, guest.email)
  await openPoll(page, pollId)

  const save = page.getByRole('button', { name: /Antworten speichern|Alles gespeichert/ })
  await expect(save).toBeDisabled()
  await answerGroup(page, 0).getByRole('button', { name: 'Ja' }).click()
  await answerGroup(page, 1).getByRole('button', { name: 'Wenn nötig' }).click()
  await answerGroup(page, 2).getByRole('button', { name: 'Nein' }).click()
  await expect(page.getByRole('button', { name: 'Antworten speichern (3)' })).toBeEnabled()
  await page.getByRole('button', { name: 'Antworten speichern (3)' }).click()
  await expect(page.getByRole('button', { name: 'Alles gespeichert' })).toBeVisible()
  await expect(answerGroup(page, 0).getByRole('button', { name: 'Ja' })).toHaveAttribute('aria-pressed', 'true')

  await page.reload({ waitUntil: 'networkidle' })
  await expect(answerGroup(page, 0).getByRole('button', { name: 'Ja' })).toHaveAttribute('aria-pressed', 'true')
  await expect(answerGroup(page, 1).getByRole('button', { name: 'Wenn nötig' })).toHaveAttribute('aria-pressed', 'true')
  await expect(answerGroup(page, 2).getByRole('button', { name: 'Nein' })).toHaveAttribute('aria-pressed', 'true')

  // zurücknehmen
  await answerGroup(page, 2).getByRole('button', { name: 'Nein' }).click()
  await page.getByRole('button', { name: 'Antworten speichern (1)' }).click()
  await expect(page.getByRole('button', { name: 'Alles gespeichert' })).toBeVisible()
  const { data } = await serviceClient().from('date_poll_votes').select('answer').eq('poll_id', pollId).eq('profile_id', guest.id)
  expect((data ?? []).map((v) => v.answer).sort()).toEqual(['maybe', 'yes'])
})

test('Abstimmen ohne Verbindung: Fehlermeldung, Auswahl bleibt erhalten', async ({ page }) => {
  const pollId = await createPoll(creator, [guest])
  await login(page, guest.email)
  await openPoll(page, pollId)
  await answerGroup(page, 0).getByRole('button', { name: 'Ja' }).click()
  await page.route(`**/termine/${pollId}`, (route) =>
    route.request().method() === 'POST' ? route.abort() : route.continue(),
  )
  await page.getByRole('button', { name: 'Antworten speichern (1)' }).click()
  await expect(page.getByText(/Keine Verbindung/)).toBeVisible()
  await expect(answerGroup(page, 0).getByRole('button', { name: 'Ja' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Antworten speichern (1)' })).toBeEnabled()
})

test('Ergebnis: Summen, bester Tag, Namen aufklappbar, Fortschritt; Admin ohne Einladung stimmt nicht ab', async ({
  page,
}) => {
  const pollId = await createPoll(creator, [guest, guest2])
  await vote(creator, pollId, { 0: 'yes', 1: 'yes' })
  await vote(guest, pollId, { 1: 'yes', 2: 'maybe' })

  await login(page, guest2.email)
  await openPoll(page, pollId)
  await expect(page.getByText('2 von 3 haben abgestimmt')).toBeVisible()
  // bester Tag = 2. Tag (2 × Ja)
  const rows = page.getByRole('button', { expanded: false })
  await expect(page.getByLabel('Bester Tag')).toHaveCount(1)
  await expect(page.getByText('2 ✓').first()).toBeVisible()
  await rows.nth(1).click()
  const names = page.getByRole('list', { name: /Antworten für/ })
  await expect(names.getByText(NAME('c'))).toBeVisible()
  await expect(names.getByText('keine Angabe')).toHaveCount(1) // guest2 selbst

  // Admin (nicht eingeladen) sieht alles, aber keine Antwort-Knöpfe
  await page.context().clearCookies()
  await login(page, admin.email)
  await openPoll(page, pollId)
  await expect(page.getByText('Du bist zu dieser Abstimmung nicht eingeladen.')).toBeVisible()
  await expect(page.getByRole('group', { name: /Deine Antwort für/ })).toHaveCount(0)
})

test('Vergangener Tag: ausgegraut, keine Antwort möglich; deaktivierte Person „(inaktiv)“, zählt nicht mit', async ({
  page,
}) => {
  const pollId = await createPoll(creator, [guest, guest2])
  await vote(guest2, pollId, { 1: 'yes' })
  const { data: days } = await serviceClient().from('date_poll_days').select('id, day').eq('poll_id', pollId).order('day')
  await serviceClient().from('date_poll_days').update({ day: inDays(-2) }).eq('id', days![0].id)
  await setActive(guest2.id, false)
  try {
    await login(page, guest.email)
    await openPoll(page, pollId)
    await expect(page.getByText('vorbei')).toBeVisible()
    await expect(page.getByRole('group', { name: /Deine Antwort für/ })).toHaveCount(2)
    await expect(page.getByText('0 von 2 haben abgestimmt')).toBeVisible()
    await page.getByRole('button', { expanded: false }).nth(1).click()
    await expect(page.getByText('(inaktiv)')).toBeVisible()
  } finally {
    await setActive(guest2.id, true)
  }
})

// ===========================================================================
// Bearbeiten
// ===========================================================================

test('Bearbeiten nur für die startende Person: andere sehen keinen Knopf und werden umgeleitet', async ({ page }) => {
  const pollId = await createPoll(creator, [guest])
  await login(page, guest.email)
  await openPoll(page, pollId)
  await expect(page.getByRole('link', { name: 'Bearbeiten' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Termin festlegen' })).toHaveCount(0)
  await page.goto(`/termine/${pollId}/bearbeiten`)
  await page.waitForURL((u) => new URL(u).pathname === `/termine/${pollId}`)
})

test('Bearbeiten: Titel, Tag hinzufügen („neu“ für andere), Tag mit Antworten nur nach Rückfrage entfernen', async ({
  page,
  browser,
}) => {
  const pollId = await createPoll(creator, [guest], { days: [inDays(3), inDays(4)] })
  await vote(guest, pollId, { 0: 'yes', 1: 'no' })

  await login(page, creator.email)
  await page.goto(`/termine/${pollId}/bearbeiten`, { waitUntil: 'networkidle' })
  await page.getByLabel('Titel').fill(`QA32 Umbenannt ${STAMP}`)
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByText('Titel und Frist sind gespeichert.')).toBeVisible()

  // Tag hinzufügen: vorhandene Tage sind gesperrt
  const free = page.locator('#edit-days button[data-day]:not([disabled]), button[data-day]:not([disabled])')
  await free.nth(8).click()
  await page.getByRole('button', { name: '1 Tag hinzufügen' }).click()
  await expect(page.getByText('Der Tag ist hinzugefügt.')).toBeVisible()
  await expect(page.getByRole('button', { name: /entfernen$/ }).filter({ hasNot: page.locator('svg.lucide-x') })).toHaveCount(3)

  // Tag mit Antwort entfernen → Rückfrage
  await page.getByRole('listitem').filter({ hasText: '1 Antwort' }).first().getByRole('button').click()
  await expect(page.getByRole('alertdialog')).toContainText('gehen verloren')
  await page.getByRole('alertdialog').getByRole('button', { name: 'Tag entfernen' }).click()
  await expect(page.getByText(/ist entfernt\./)).toBeVisible()

  // Die eingeladene Person sieht den neuen Tag als „neu“
  const ctx = await browser.newContext()
  const p2 = await ctx.newPage()
  await login(p2, guest.email)
  await openPoll(p2, pollId)
  await expect(p2.getByRole('heading', { level: 1, name: `QA32 Umbenannt ${STAMP}` })).toBeVisible()
  await expect(p2.getByText('neu', { exact: true })).toBeVisible()
  await ctx.close()
})

test('Bearbeiten: einladen und ausladen (mit Rückfrage, Antworten weg, Abstimmung unsichtbar)', async ({ page, browser }) => {
  const pollId = await createPoll(creator, [guest])
  await vote(guest, pollId, { 0: 'yes' })

  await login(page, creator.email)
  await page.goto(`/termine/${pollId}/bearbeiten`, { waitUntil: 'networkidle' })
  await page.getByLabel(NAME('h')).check()
  await page.getByRole('button', { name: '1 einladen' }).click()
  await expect(page.getByText(/Eingeladen – die Mail ist raus\./)).toBeVisible()
  await expect(page.getByRole('button', { name: `${NAME('h')} ausladen` })).toBeVisible()

  await page.getByRole('button', { name: `${NAME('g')} ausladen` }).click()
  await expect(page.getByRole('alertdialog')).toContainText('hat schon abgestimmt')
  await page.getByRole('alertdialog').getByRole('button', { name: 'Ausladen' }).click()
  await expect(page.getByText(/ist ausgeladen\./)).toBeVisible()
  // startende Person ist nicht ausladbar
  await expect(page.getByRole('button', { name: `${NAME('c')} ausladen` })).toHaveCount(0)

  const ctx = await browser.newContext()
  const p2 = await ctx.newPage()
  await login(p2, guest.email)
  await openPoll(p2, pollId)
  await expect(p2.getByText(/gibt es nicht \(mehr\)/)).toBeVisible()
  await ctx.close()
})

// ===========================================================================
// Festlegen, Tasting anlegen, Abbrechen, Löschen
// ===========================================================================

test('Termin festlegen: bester Tag vorausgewählt, danach abgeschlossen; Admin legt vorbefülltes Tasting an', async ({
  page,
  browser,
}) => {
  const pollId = await createPoll(creator, [guest, guest2])
  await vote(guest, pollId, { 0: 'maybe', 1: 'yes' })
  await vote(guest2, pollId, { 1: 'maybe', 2: 'yes' })
  await vote(creator, pollId, { 1: 'yes' })

  await login(page, creator.email)
  await openPoll(page, pollId)
  await page.getByRole('button', { name: 'Termin festlegen' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('radio', { checked: true })).toHaveCount(1)
  await expect(dialog.getByText('bester Tag')).toBeVisible()
  await dialog.getByRole('button', { name: 'Termin festlegen' }).click()
  await expect(page.getByText('Der Termin steht', { exact: true })).toBeVisible()
  await expect(page.getByRole('group', { name: /Deine Antwort für/ })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Tasting anlegen' })).toHaveCount(0) // nur Admin
  await expect(page.getByRole('button', { name: 'Abstimmung löschen' })).toBeVisible()

  const { data: poll } = await serviceClient().from('date_polls').select('status, final_date').eq('id', pollId).single()
  expect(poll).toEqual({ status: 'closed', final_date: inDays(4) })

  const ctx = await browser.newContext()
  const p2 = await ctx.newPage()
  await login(p2, admin.email)
  await openPoll(p2, pollId)
  await p2.getByRole('link', { name: 'Tasting anlegen' }).click()
  await p2.waitForURL(/\/admin\/events\/neu\?abstimmung=/)
  await expect(p2.getByText(/kommen aus der Terminabstimmung/)).toBeVisible()
  // alle drei haben am 2. Tag Ja/Wenn nötig gesagt
  for (const tag of ['c', 'g', 'h'] as const) {
    await expect(p2.getByRole('checkbox', { name: NAME(tag) })).toBeChecked()
  }
  await ctx.close()
})

test('Abbrechen nach Rückfrage; Löschen erst danach, führt zur Übersicht', async ({ page }) => {
  const title = `QA32 Abbruch ${STAMP}`
  const pollId = await createPoll(creator, [guest], { title })
  await login(page, creator.email)
  await openPoll(page, pollId)
  await expect(page.getByRole('button', { name: 'Abstimmung löschen' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Abstimmung abbrechen' }).click()
  await expect(page.getByRole('alertdialog')).toContainText('kurze Mail')
  await page.getByRole('alertdialog').getByRole('button', { name: 'Abstimmung abbrechen' }).click()
  await expect(page.getByText(/wurde abgebrochen/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Termin festlegen' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Abstimmung löschen' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Löschen' }).click()
  await page.waitForURL((u) => new URL(u).pathname === '/termine')
  await expect(page.getByText(title)).toHaveCount(0)
})

test('Alle Tage vergangen: Hinweis für die startende Person, Festlegen nur mit Hinweis', async ({ page }) => {
  const pollId = await createPoll(creator, [guest], { days: [inDays(2)] })
  await serviceClient().from('date_poll_days').update({ day: inDays(-1) }).eq('poll_id', pollId)
  await login(page, creator.email)
  await openPoll(page, pollId)
  await expect(page.getByText(/Alle Tage liegen in der Vergangenheit/).first()).toBeVisible()
  await page.getByRole('button', { name: 'Termin festlegen' }).click()
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Termin festlegen' })).toBeDisabled()
})

// ===========================================================================
// Responsiv
// ===========================================================================

test('Kein horizontales Scrollen bei 360, 768 und 1440 px', async ({ page }) => {
  const pollId = await createPoll(creator, [guest, guest2], {
    days: Array.from({ length: 15 }, (_, i) => inDays(i + 1)),
  })
  await login(page, creator.email)
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    for (const path of ['/termine', '/termine/neu', `/termine/${pollId}`, `/termine/${pollId}/bearbeiten`]) {
      await page.goto(path, { waitUntil: 'networkidle' })
      await page.getByRole('heading', { level: 1 }).waitFor()
      await expectNoHorizontalScroll(page)
    }
  }
})
