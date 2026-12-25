import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, it, expect, vi } from 'vitest'

const pobierz = vi.hoisted(() => vi.fn())
vi.mock('@/lib/auth/odnow', () => ({ fetchZSesja: pobierz }))
import { useCzlonkowie } from './useCzlonkowie'

const po = async () => {
  const { result } = renderHook(() => useCzlonkowie())
  await waitFor(() => expect(result.current.loading).toBe(false))
  return result.current
}
afterEach(() => pobierz.mockReset())

describe('useCzlonkowie', () => {
  it('błąd serwera to błąd, a nie pusta kohorta', async () => {
    pobierz.mockResolvedValue(Response.json({ error: 'Zakładka bez kolumn' }, { status: 500 }))
    expect(await po()).toMatchObject({ czlonkowie: [], usingDemo: false, blad: 'Zakładka bez kolumn' })
  })
  it('brak sieci nie podstawia zmyślonych członków', async () => {
    pobierz.mockRejectedValue(new Error('Failed to fetch'))
    expect(await po()).toMatchObject({ czlonkowie: [], usingDemo: false, blad: 'Failed to fetch' })
  })
  it('chwilowo zajęty arkusz (też 503) to błąd, nie dane pokazowe', async () => {
    pobierz.mockResolvedValue(Response.json({ error: 'Arkusz zajęty' }, { status: 503 }))
    expect(await po()).toMatchObject({ usingDemo: false, blad: 'Arkusz zajęty' })
  })
  it('nieskonfigurowany arkusz - dane pokazowe', async () => {
    pobierz.mockResolvedValue(Response.json({ error: 'x', brakArkusza: true }, { status: 503 }))
    expect(await po()).toMatchObject({ usingDemo: true, blad: null })
  })
})
