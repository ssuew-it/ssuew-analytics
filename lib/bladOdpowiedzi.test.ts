import { describe, it, expect } from 'vitest'
import { bladOdpowiedzi } from './bladOdpowiedzi'

describe('bladOdpowiedzi', () => {
  it('wyciąga komunikat trasy zamiast surowego JSON-a', async () => {
    const e = await bladOdpowiedzi(Response.json({ error: 'Arkusz zajęty' }, { status: 503 }))
    expect(e.message).toBe('Arkusz zajęty')
  })
  it('strona błędu w HTML nie trafia na ekran', async () => {
    expect((await bladOdpowiedzi(new Response('<html>', { status: 502 }))).message).toBe('HTTP 502')
  })
})
