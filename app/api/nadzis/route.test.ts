import { beforeEach, describe, it, expect, vi } from 'vitest'

const m = vi.hoisted(() => ({
  ktoPyta: vi.fn(), zapiszDecyzje: vi.fn(), zapiszUstawieniaNaDzis: vi.fn(), dodajUrzadzenie: vi.fn(), usunUrzadzenie: vi.fn(), proba: vi.fn(), zapiszCzystyDzien: vi.fn(),
}))
vi.mock('@/lib/auth/guard', () => ({ ktoPyta: () => m.ktoPyta() }))
vi.mock('@/lib/nadzis/dane', () => ({
  zapiszCzystyDzien: m.zapiszCzystyDzien, zapiszDecyzje: m.zapiszDecyzje, zapiszUstawieniaNaDzis: m.zapiszUstawieniaNaDzis, dodajUrzadzenie: m.dodajUrzadzenie, usunUrzadzenie: m.usunUrzadzenie,
}))
vi.mock('@/lib/nadzis/poranne', () => ({ probaPowiadomienia: m.proba }))

import { POST as decyzja } from './route'
import { POST as czysto } from './czysto/route'
import { PUT as ustawienia } from './ustawienia/route'
import { DELETE as usun, POST as dodaj } from './urzadzenia/route'
import { POST as proba } from './proba/route'

const z = (body: unknown) => ({ headers: new Headers(), json: async () => body }) as never
const SUB = { endpoint: 'https://web.push.apple.com/abc', keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } }

beforeEach(() => {
  Object.values(m).forEach((f) => f.mockReset())
  m.ktoPyta.mockResolvedValue({ uid: 'u', email: 'kontakt@samorzad.ue.wroc.pl', rola: 'owner' })
})

describe('/api/nadzis', () => {
  it('bez sesji 401, zarząd 403 na każdej trasie', async () => {
    const wszystkie = () => Promise.all([decyzja, czysto, ustawienia, dodaj, usun, proba].map((f) => f(z({})).then((r) => r.status)))
    m.ktoPyta.mockResolvedValue(null)
    expect(await wszystkie()).toEqual([401, 401, 401, 401, 401, 401])
    m.ktoPyta.mockResolvedValue({ uid: 'kod:1', email: 'Jula', rola: 'board' })
    expect(await wszystkie()).toEqual([403, 403, 403, 403, 403, 403])
  })

  it('decyzja trafia do zapisu, nieprawidłowa nie', async () => {
    expect((await decyzja(z({ id: 'a', akcja: 'odloz', dni: 3 }))).status).toBe(200)
    expect(m.zapiszDecyzje).toHaveBeenCalledWith('a', 'odloz', 3, expect.any(Number))
    expect((await decyzja(z({ id: 'a', akcja: 'usun' }))).status).toBe(400)
    expect(m.zapiszDecyzje).toHaveBeenCalledTimes(1)
  })

  it('pusta lista dolicza dzień i mówi, który z rzędu', async () => {
    m.zapiszCzystyDzien.mockResolvedValue(4)
    const r = await czysto(z({}))
    expect(await r.json()).toEqual({ ile: 4 })
    expect(m.zapiszCzystyDzien).toHaveBeenCalledWith(expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/))
  })

  it('ustawienia: zły adres 400 z komunikatem', async () => {
    const r = await ustawienia(z({ mail: true, adres: 'x', alarm: true, pr: true }))
    expect(r.status).toBe(400)
    expect((await r.json()).error).toBe('To nie wygląda na adres e-mail')
    expect((await ustawienia(z({ mail: true, adres: 'ktos@example.com', alarm: true, pr: true }))).status).toBe(200)
    expect(m.zapiszUstawieniaNaDzis).toHaveBeenCalledWith({ mail: true, adres: 'ktos@example.com', alarm: true, pr: true })
  })

  it('urządzenia: dodanie po zgodzie i usunięcie po id', async () => {
    m.dodajUrzadzenie.mockResolvedValue('id1')
    const r = await dodaj(z({ nazwa: 'iPhone', subskrypcja: SUB }))
    expect(r.status).toBe(201)
    expect(await r.json()).toMatchObject({ id: 'id1', nazwa: 'iPhone' })
    expect((await dodaj(z({ nazwa: 'x', subskrypcja: { endpoint: 'http://x' } }))).status).toBe(400)
    expect((await usun(z({ id: '../x' }))).status).toBe(400)
    expect((await usun(z({ id: 'a'.repeat(40) }))).status).toBe(200)
  })

  it('próba: 409, gdy nie ma dokąd wysłać, i 500 bez szczegółów przy awarii', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    m.proba.mockResolvedValueOnce(true)
    expect((await proba(z({ kanal: 'mail' }))).status).toBe(200)
    m.proba.mockResolvedValueOnce(false)
    expect((await proba(z({ kanal: 'telefon' }))).status).toBe(409)
    expect((await proba(z({ kanal: 'sms' }))).status).toBe(400)
    m.proba.mockRejectedValueOnce(new Error('tajne'))
    const r = await proba(z({ kanal: 'mail' }))
    expect(r.status).toBe(500)
    expect(JSON.stringify(await r.json())).not.toContain('tajne')
    log.mockRestore()
  })
})
