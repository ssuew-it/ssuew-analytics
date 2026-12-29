import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
const m = vi.hoisted(() => ({ kto: vi.fn(), zapisz: vi.fn(), usun: vi.fn(), zamknij: vi.fn(), adresy: vi.fn() }))
vi.mock('@/lib/auth/guard', () => ({ ktoPyta: m.kto }))
vi.mock('@/lib/firebase/admin', () => ({}))
vi.mock('@/lib/it/zespolDane', async (o) => ({ ...(await o<typeof import('@/lib/it/zespolDane')>()), zapiszDostep: m.zapisz, usunDostep: m.usun, usunZgloszenie: m.zamknij, zapiszAdresyOdprawy: m.adresy }))
import * as dostepy from './dostepy/route'
import * as odprawa from './odprawa/route'
import * as zgloszenia from './zgloszenia/route'

const zad = (method: string, body?: unknown, q = '') => new NextRequest(`http://x/api${q}`, { method, body: body === undefined ? undefined : JSON.stringify(body) })
const ID = '11111111-2222-3333-4444-555555555555'
beforeEach(() => {
  for (const f of Object.values(m)) f.mockReset()
  m.kto.mockResolvedValue({ rola: 'owner' })
})

describe('trasy Zespołu IT', () => {
  it('zarząd niczego nie zmienia', async () => {
    m.kto.mockResolvedValue({ rola: 'board' })
    const o = await Promise.all([
      dostepy.PUT(zad('PUT', { nazwa: 'a', rodzaj: 'konto' })), dostepy.DELETE(zad('DELETE', undefined, `?id=${ID}`)),
      zgloszenia.DELETE(zad('DELETE', undefined, '?id=abcdefghij1234567890')), odprawa.PUT(zad('PUT', { adresy: [] })),
    ])
    expect(o.map((x) => x.status)).toEqual([403, 403, 403, 403])
    for (const f of [m.zapisz, m.usun, m.zamknij, m.adresy]) expect(f).not.toHaveBeenCalled()
  })
  it('dostęp: nowy dostaje id, istniejący zostaje przy swoim', async () => {
    expect((await dostepy.PUT(zad('PUT', { nazwa: 'Domena', rodzaj: 'domena' }))).status).toBe(200)
    expect(m.zapisz.mock.calls[0][0].id).toMatch(/^[0-9a-f-]{36}$/)
    await dostepy.PUT(zad('PUT', { id: ID, nazwa: 'Domena', rodzaj: 'domena' }))
    expect(m.zapisz.mock.calls[1][0].id).toBe(ID)
    expect((await dostepy.PUT(zad('PUT', { id: '__proto__', nazwa: 'a', rodzaj: 'konto' }))).status).toBe(400)
    expect((await dostepy.DELETE(zad('DELETE', undefined, '?id=../x'))).status).toBe(400)
  })
  it('odprawa: czyści i sprawdza adresy', async () => {
    expect((await odprawa.PUT(zad('PUT', { adresy: [' Ola@X.pl ', 'ola@x.pl'] }))).status).toBe(200)
    expect(m.adresy).toHaveBeenCalledWith(['ola@x.pl'])
    expect((await odprawa.PUT(zad('PUT', { adresy: ['a@x.pl\nBcc: b@x.pl'] }))).status).toBe(400)
  })
})
