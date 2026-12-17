import Link from 'next/link'

import { splitMessageLinks } from '@/lib/message-links'

/**
 * PROJ-17 · Nachrichtentext mit klickbaren Links. Kein HTML: Die Teile werden
 * einzeln als React-Text bzw. Link gerendert. Whizzky-Links öffnen in der App,
 * fremde Links im neuen Tab.
 */
export function MessageBody({ text }: { text: string }) {
  const segments = splitMessageLinks(text)

  return (
    <p className="whitespace-pre-wrap break-words text-base leading-relaxed">
      {segments.map((s, i) => {
        if (s.type === 'text') return <span key={i}>{s.value}</span>
        if (s.type === 'internal') {
          return (
            <Link key={i} href={s.href} className="font-medium text-primary underline underline-offset-2">
              {s.label}
            </Link>
          )
        }
        return (
          <a
            key={i}
            href={s.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline underline-offset-2"
          >
            {s.label}
          </a>
        )
      })}
    </p>
  )
}
