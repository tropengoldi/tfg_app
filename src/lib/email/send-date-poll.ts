import { fromAddress, getTransport } from '@/lib/email/transport'

interface Recipient {
  email: string
  name: string
}

/**
 * Verschickt eine Mail der Terminabstimmung (PROJ-32) einzeln an jeden
 * Empfänger — niemand sieht die Adressen der anderen. Der Inhalt wird pro
 * Empfänger erzeugt (persönliche Anrede). Feste App-Absender-
 * adresse, keine Reply-To (es antwortet niemand per Mail, abgestimmt wird in
 * der App).
 *
 * Wirft nicht bei einzelnen Fehlschlägen, sondern meldet zurück, wen die
 * Mail nicht erreicht hat. Wirft nur, wenn der Versandweg selbst fehlt
 * (SMTP nicht konfiguriert).
 */
export async function sendDatePollEmails(
  recipients: Recipient[],
  buildMail: (recipient: Recipient) => { subject: string; text: string },
): Promise<{ succeeded: Recipient[]; failed: Recipient[] }> {
  if (recipients.length === 0) return { succeeded: [], failed: [] }

  const transport = getTransport()
  const from = `"Whizzky" <${fromAddress()}>`
  const succeeded: Recipient[] = []
  const failed: Recipient[] = []

  await Promise.all(
    recipients.map(async (r) => {
      try {
        const mail = buildMail(r)
        await transport.sendMail({ from, to: r.email, subject: mail.subject, text: mail.text })
        succeeded.push(r)
      } catch {
        failed.push(r)
      }
    }),
  )

  return { succeeded, failed }
}
