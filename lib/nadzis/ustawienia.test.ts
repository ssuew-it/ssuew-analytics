import { describe, it, expect } from 'vitest'
import { sprawdzSubskrypcje, sprawdzUstawieniaNaDzis } from './ustawienia'

describe('ustawienia powiadomień', () => {
  it('adres sprawdzony i przycięty; włączony mail wymaga adresu', () => {
    expect(sprawdzUstawieniaNaDzis({ mail: true, adres: ' ktos@example.com ' })).toEqual({ mail: true, adres: 'ktos@example.com' })
    expect(sprawdzUstawieniaNaDzis({ mail: false, adres: '' })).toEqual({ mail: false, adres: '' })
    for (const zle of [null, { mail: 'tak', adres: '' }, { mail: true, adres: '' }, { mail: true, adres: 'bez-malpy' }, { mail: true, adres: 'a@b.pl, c@d.pl' }, { mail: true, adres: 'a@b.pl\nBcc: x@y.pl' }]) {
      expect(typeof sprawdzUstawieniaNaDzis(zle)).toBe('string')
    }
  })

  it('subskrypcja tylko https z kompletem kluczy', () => {
    const keys = { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }
    expect(sprawdzSubskrypcje({ endpoint: 'https://web.push.apple.com/abc', keys, inne: 1 })).toEqual({ endpoint: 'https://web.push.apple.com/abc', keys })
    for (const zle of [null, {}, { endpoint: 'http://web.push.apple.com/a', keys }, { endpoint: 'https://localhost/a', keys }, { endpoint: 'https://a.pl', keys: { p256dh: 'x' } }]) {
      expect(sprawdzSubskrypcje(zle)).toBeNull()
    }
  })
})
