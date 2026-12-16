import { describe, expect, it } from 'vitest'

import { appHosts, splitMessageLinks } from './message-links'

const HOSTS = appHosts('http://localhost:3000')

describe('appHosts', () => {
  it('enthält Produktion, Staging, alte Vercel-Adresse und die Site-URL', () => {
    expect(HOSTS).toEqual(
      expect.arrayContaining([
        'whizzky.melhar.de',
        'staging.whizzky.melhar.de',
        'tfg-app-self.vercel.app',
        'localhost:3000',
      ]),
    )
  })
})

describe('splitMessageLinks', () => {
  it('Text ohne Links bleibt ein Textteil', () => {
    expect(splitMessageLinks('Bis Freitag!', HOSTS)).toEqual([{ type: 'text', value: 'Bis Freitag!' }])
  })

  it('Whizzky-Link wird App-intern mit Pfad, Suche und Anker', () => {
    const s = splitMessageLinks('Bitte abstimmen: https://whizzky.melhar.de/termine/abc?x=1#tage danke', HOSTS)
    expect(s).toEqual([
      { type: 'text', value: 'Bitte abstimmen: ' },
      { type: 'internal', href: '/termine/abc?x=1#tage', label: 'https://whizzky.melhar.de/termine/abc?x=1#tage' },
      { type: 'text', value: ' danke' },
    ])
  })

  it('Staging, alte Vercel-Adresse und Großschreibung zählen als intern', () => {
    expect(splitMessageLinks('https://staging.whizzky.melhar.de/termine', HOSTS)[0]).toMatchObject({
      type: 'internal',
      href: '/termine',
    })
    expect(splitMessageLinks('https://tfg-app-self.vercel.app/', HOSTS)[0]).toMatchObject({ type: 'internal', href: '/' })
    expect(splitMessageLinks('https://Whizzky.Melhar.de/profil', HOSTS)[0]).toMatchObject({
      type: 'internal',
      href: '/profil',
    })
  })

  it('fremder Link wird extern', () => {
    expect(splitMessageLinks('Video: https://youtube.com/watch?v=1', HOSTS)[1]).toEqual({
      type: 'external',
      href: 'https://youtube.com/watch?v=1',
      label: 'https://youtube.com/watch?v=1',
    })
  })

  it('Satzzeichen am Ende gehören nicht zum Link', () => {
    const s = splitMessageLinks('Schau mal (https://whizzky.melhar.de/termine/abc).', HOSTS)
    expect(s).toEqual([
      { type: 'text', value: 'Schau mal (' },
      { type: 'internal', href: '/termine/abc', label: 'https://whizzky.melhar.de/termine/abc' },
      { type: 'text', value: ').' },
    ])
  })

  it('ähnlich klingende fremde Adressen sind nicht intern', () => {
    expect(splitMessageLinks('https://whizzky.melhar.de.evil.com/x', HOSTS)[0].type).toBe('external')
    expect(splitMessageLinks('https://evil.com/https://whizzky.melhar.de', HOSTS)[0].type).toBe('external')
  })

  it('kein javascript:-Link wird erkannt', () => {
    expect(splitMessageLinks('javascript:alert(1)', HOSTS)).toEqual([{ type: 'text', value: 'javascript:alert(1)' }])
  })

  it('mehrere Links und Zeilenumbrüche bleiben erhalten', () => {
    const s = splitMessageLinks('a https://x.de\nb https://whizzky.melhar.de/', HOSTS)
    expect(s.map((p) => p.type)).toEqual(['text', 'external', 'text', 'internal'])
    expect(s[2]).toEqual({ type: 'text', value: '\nb ' })
  })
})
