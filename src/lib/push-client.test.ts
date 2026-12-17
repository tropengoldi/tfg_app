import { describe, expect, it } from 'vitest'

import { base64UrlToBytes, detectPushEnvironment, isIos, pushTargetPath } from './push-client'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1'
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_2) AppleWebKit/605.1.15 Version/17.2 Safari/605.1.15'

const base = { platform: '', maxTouchPoints: 0, standalone: false, hasPushApi: true }

describe('isIos', () => {
  it('erkennt iPhone und iPad, auch das iPad im Mac-Gewand', () => {
    expect(isIos({ userAgent: IPHONE, platform: 'iPhone', maxTouchPoints: 5 })).toBe(true)
    expect(isIos({ userAgent: MAC, platform: 'MacIntel', maxTouchPoints: 5 })).toBe(true)
    expect(isIos({ userAgent: MAC, platform: 'MacIntel', maxTouchPoints: 0 })).toBe(false)
    expect(isIos({ userAgent: ANDROID, platform: 'Linux armv8l', maxTouchPoints: 5 })).toBe(false)
  })
})

describe('detectPushEnvironment', () => {
  it('iPhone im Browser → Anleitung, auch ohne Push-API', () => {
    expect(detectPushEnvironment({ ...base, userAgent: IPHONE, hasPushApi: false })).toBe('ios-browser')
  })

  it('iPhone vom Homescreen mit Push-API → geht', () => {
    expect(detectPushEnvironment({ ...base, userAgent: IPHONE, standalone: true })).toBe('supported')
  })

  it('iPhone vom Homescreen ohne Push-API (iOS < 16.4) → nicht verfügbar', () => {
    expect(detectPushEnvironment({ ...base, userAgent: IPHONE, standalone: true, hasPushApi: false })).toBe(
      'unsupported',
    )
  })

  it('Android und Desktop richten sich nach der Push-API', () => {
    expect(detectPushEnvironment({ ...base, userAgent: ANDROID })).toBe('supported')
    expect(detectPushEnvironment({ ...base, userAgent: MAC, platform: 'MacIntel', hasPushApi: false })).toBe(
      'unsupported',
    )
  })
})

describe('base64UrlToBytes', () => {
  it('wandelt base64url ohne Auffüllung in Bytes', () => {
    expect([...base64UrlToBytes('AQID_w')]).toEqual([1, 2, 3, 255])
    expect([...base64UrlToBytes('-_8')]).toEqual([251, 255])
  })
})

describe('pushTargetPath', () => {
  const origin = 'https://whizzky.melhar.de'

  it('liefert den App-Pfad für eigene Adressen', () => {
    expect(pushTargetPath('https://whizzky.melhar.de/nachrichten/abc', origin)).toBe('/nachrichten/abc')
    expect(pushTargetPath('/termine/x?y=1#z', origin)).toBe('/termine/x?y=1#z')
  })

  it('lehnt fremde Adressen und Unsinn ab', () => {
    expect(pushTargetPath('https://evil.example/nachrichten/abc', origin)).toBeNull()
    expect(pushTargetPath('//evil.example/x', origin)).toBeNull()
    expect(pushTargetPath(42, origin)).toBeNull()
  })
})
