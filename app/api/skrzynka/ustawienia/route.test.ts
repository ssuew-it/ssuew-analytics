import { describe, it, expect, vi, beforeEach } from 'vitest'
import { DOMYSLNA_KLASYFIKACJA, DOMYSLNA_ZWROTKA, DOMYSLNE_PRZELACZNIKI } from '@/lib/skrzynka/domyslne'
import { GET as ustawienia, PATCH as zmienUstawienia } from '@/app/api/skrzynka/ustawienia/route'
import { POST as rozlacz } from '@/app/api/skrzynka/rozlacz/route'
import { GET as kontakty } from '@/app/api/skrzynka/kontakty/route'
import { GET as organizacje, PATCH as zmienOrganizacje } from '@/app/api/skrzynka/organizacje/route'

const { ktoPyta, dane, rozlaczSkrzynke, odnowObserwacje } = vi.hoisted(() => ({
  ktoPyta: vi.fn(),
  dane: {
    czytajUstawienia: vi.fn(), zapiszUstawienia: vi.fn(), listaKontaktow: vi.fn(), kartaKontaktu: vi.fn(), skladZarzadu: vi.fn(),
    wyczyscNieaktualne: vi.fn(), czytajStan: vi.fn(),
    listaOrganizacji: vi.fn(), kartaOrganizacji: vi.fn(), zmienOrganizacje: vi.fn(),
  },
  rozlaczSkrzynke: vi.fn(),
  odnowObserwacje: vi.fn(),
}))
vi.mock('next/server', async (oryginal) => ({ ...(await oryginal<typeof import('next/server')>()), after: (f: () => unknown) => f() }))
vi.mock('@/lib/auth/guard', () => ({ ktoPyta: (...a: unknown[]) => ktoPyta(...a) }))
vi.mock('@/lib/skrzynka/dane', () => dane)
vi.mock('@/lib/skrzynka/synchronizacja', () => ({
  rozlaczSkrzynke: (...a: unknown[]) => rozlaczSkrzynke(...a),
  odnowObserwacje: (...a: unknown[]) => odnowObserwacje(...a),
  nasz: () => 'kontakt@samorzad.ue.wroc.pl',
}))

const BAZA = 'https://ssuew-analytics.vercel.app'
const zadanie = (sciezka: string, body?: unknown) =>
  ({ url: `${BAZA}${sciezka}`, nextUrl: new URL(`${BAZA}${sciezka}`), json: async () => body }) as never
const U = { stopka: 'S', pomijaneAdresy: [], pomijaneDomeny: [] }

beforeEach(() => {
  ktoPyta.mockReset().mockResolvedValue({ uid: 'u', email: 'kontakt@samorzad.ue.wroc.pl', rola: 'owner' })
  Object.values(dane).forEach((f) => f.mockReset())
  dane.skladZarzadu.mockResolvedValue([])
  rozlaczSkrzynke.mockReset()
  odnowObserwacje.mockReset().mockResolvedValue(undefined)
})

describe('ustawienia Skrzynki 4', () => {
  it('PATCH przełączników scala z obecnymi; zespół sprawdzany ze Składem', async () => {
    const obecne = {
      ...U, stopkaHtml: '', przelaczniki: DOMYSLNE_PRZELACZNIKI, zespol: [], klasyfikacja: DOMYSLNA_KLASYFIKACJA, zwrotka: DOMYSLNA_ZWROTKA,
    }
    dane.czytajUstawienia.mockResolvedValue(obecne)
    dane.skladZarzadu.mockResolvedValue(['Jula'])
    dane.zapiszUstawienia.mockResolvedValue(obecne)
    expect((await zmienUstawienia(zadanie('/api/skrzynka/ustawienia', { przelaczniki: { trybProbny: false } }))).status).toBe(200)
    expect(dane.zapiszUstawienia).toHaveBeenLastCalledWith({ przelaczniki: { ...DOMYSLNE_PRZELACZNIKI, trybProbny: false } })
    await zmienUstawienia(zadanie('/api/skrzynka/ustawienia', { klasyfikacja: { progAdresatow: 7, nadawcy: { 'systemy-ci': ['ci@x.pl'] } } }))
    expect(dane.zapiszUstawienia).toHaveBeenLastCalledWith({
      klasyfikacja: { ...DOMYSLNA_KLASYFIKACJA, progAdresatow: 7, nadawcy: { ...DOMYSLNA_KLASYFIKACJA.nadawcy, 'systemy-ci': ['ci@x.pl'] } },
    })
    expect(dane.wyczyscNieaktualne).not.toHaveBeenCalled()
    dane.zapiszUstawienia.mockResolvedValue({ ...obecne, zespol: [{ imie: 'Jula', adresy: ['jula@samorzad.ue.wroc.pl'], obszary: [], kategorie: [] }] })
    await zmienUstawienia(zadanie('/api/skrzynka/ustawienia', { zespol: [{ imie: 'Jula', adresy: ['jula@samorzad.ue.wroc.pl'] }] }))
    expect(dane.wyczyscNieaktualne).toHaveBeenCalledWith(['Jula'])
    const zla = await zmienUstawienia(zadanie('/api/skrzynka/ustawienia', { zespol: [{ imie: 'Ola', adresy: ['ola@samorzad.ue.wroc.pl'] }] }))
    expect(zla.status).toBe(400)
    expect(await zla.json()).toEqual({ error: 'Osoby Ola nie ma w Składzie zarządu.' })
  })
})

describe('zapis w Gmailu i autozwrotka', () => {
  const obecne = (n: object = {}) => ({
    ...U, stopkaHtml: '', przelaczniki: DOMYSLNE_PRZELACZNIKI, zespol: [], klasyfikacja: DOMYSLNA_KLASYFIKACJA, zwrotka: DOMYSLNA_ZWROTKA, ...n,
  })
  const wyslij = (b: object) => zmienUstawienia(zadanie('/api/skrzynka/ustawienia', b))

  it('etykiety dopiero ze zgodą Google, a obserwacja odnawia się po zmianie', async () => {
    dane.czytajUstawienia.mockResolvedValue(obecne())
    dane.zapiszUstawienia.mockResolvedValue(obecne())
    dane.czytajStan.mockResolvedValue({ zmiany: false })
    expect((await wyslij({ przelaczniki: { etykiety: true } })).status).toBe(400)
    expect(odnowObserwacje).not.toHaveBeenCalled()
    dane.czytajStan.mockResolvedValue({ zmiany: true })
    expect((await wyslij({ przelaczniki: { etykiety: true } })).status).toBe(200)
    expect(odnowObserwacje).toHaveBeenCalledTimes(1)
  })

  it('zmiana treści cofa zatwierdzenie i wyłącza zwrotkę', async () => {
    const zwrotka = { ...DOMYSLNA_ZWROTKA, zatwierdzona: true, linkRodo: 'https://a.pl/rodo' }
    dane.czytajUstawienia.mockResolvedValue(obecne({ zwrotka, przelaczniki: { ...DOMYSLNE_PRZELACZNIKI, autozwrotka: true } }))
    await wyslij({ zwrotka: { tresci: { student: { pl: 'Nowa treść' } } } })
    expect(dane.zapiszUstawienia).toHaveBeenLastCalledWith({
      przelaczniki: { ...DOMYSLNE_PRZELACZNIKI, autozwrotka: false },
      zwrotka: { ...zwrotka, zatwierdzona: false, tresci: { ...zwrotka.tresci, student: { ...zwrotka.tresci.student, pl: 'Nowa treść' } } },
    })
    await wyslij({ zwrotka: { limitDzienny: 50 } })
    expect(dane.zapiszUstawienia).toHaveBeenLastCalledWith({ zwrotka: { ...zwrotka, limitDzienny: 50 } })
  })
})

describe('dostęp', () => {
  it('bez sesji 401, zarząd 403 - każda trasa', async () => {
    ktoPyta.mockResolvedValue(null)
    expect((await ustawienia(zadanie('/api/skrzynka/ustawienia'))).status).toBe(401)
    ktoPyta.mockResolvedValue({ uid: 'kod:1', email: 'Jula', rola: 'board' })
    for (const r of [
      await ustawienia(zadanie('/api/skrzynka/ustawienia')),
      await zmienUstawienia(zadanie('/api/skrzynka/ustawienia', { stopka: 'x' })),
      await rozlacz(zadanie('/api/skrzynka/rozlacz', { usunDane: true })),
      await kontakty(zadanie('/api/skrzynka/kontakty')),
      await organizacje(zadanie('/api/skrzynka/organizacje')),
      await zmienOrganizacje(zadanie('/api/skrzynka/organizacje', { domena: 'firma.pl', typ: 'sponsor' })),
    ]) expect(r.status).toBe(403)
    expect(rozlaczSkrzynke).not.toHaveBeenCalled()
    expect(dane.zapiszUstawienia).not.toHaveBeenCalled()
  })
})

describe('ustawienia', () => {
  it('odczyt; zapis po walidacji; zła domena 400 z komunikatem', async () => {
    dane.czytajUstawienia.mockResolvedValue(U)
    expect(await (await ustawienia(zadanie('/api/skrzynka/ustawienia'))).json()).toEqual(U)
    dane.zapiszUstawienia.mockResolvedValue({ ...U, pomijaneAdresy: ['news@sklep.pl'] })
    const r = await zmienUstawienia(zadanie('/api/skrzynka/ustawienia', { pomijaneAdresy: ['News@Sklep.pl'] }))
    expect((await r.json()).pomijaneAdresy).toEqual(['news@sklep.pl'])
    expect(dane.zapiszUstawienia).toHaveBeenCalledWith({ pomijaneAdresy: ['news@sklep.pl'] })
    const zla = await zmienUstawienia(zadanie('/api/skrzynka/ustawienia', { pomijaneDomeny: ['gmail.com'] }))
    expect(zla.status).toBe(400)
    expect((await zla.json()).error).toMatch(/gmail\.com/)
  })
})

describe('rozłączenie', () => {
  it('z usuwaniem danych tylko przy jawnym true', async () => {
    expect(await (await rozlacz(zadanie('/api/skrzynka/rozlacz', { usunDane: true }))).json()).toEqual({ ok: true })
    expect(rozlaczSkrzynke).toHaveBeenLastCalledWith(true)
    await rozlacz(zadanie('/api/skrzynka/rozlacz', { usunDane: 'tak' }))
    expect(rozlaczSkrzynke).toHaveBeenLastCalledWith(false)
  })

  it('błąd - 500 z komunikatem', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    rozlaczSkrzynke.mockRejectedValue(new Error('firestore'))
    const r = await rozlacz(zadanie('/api/skrzynka/rozlacz', {}))
    expect(r.status).toBe(500)
    expect((await r.json()).error).toMatch(/Nie udało się rozłączyć/)
  })
})

describe('kontakty i organizacje', () => {
  it('lista kontaktów z kursorem; karta po adresie małymi literami; brak - 404', async () => {
    dane.listaKontaktow.mockResolvedValue({ kontakty: [], nastepna: null })
    await kontakty(zadanie('/api/skrzynka/kontakty?po=jan%40firma.pl'))
    expect(dane.listaKontaktow).toHaveBeenCalledWith('jan@firma.pl')
    dane.kartaKontaktu.mockResolvedValueOnce({ kontakt: { email: 'anna@firma.pl' }, sprawy: [] })
    expect((await kontakty(zadanie('/api/skrzynka/kontakty?email=Anna%40Firma.pl'))).status).toBe(200)
    expect(dane.kartaKontaktu).toHaveBeenCalledWith('anna@firma.pl')
    dane.kartaKontaktu.mockResolvedValueOnce(null)
    expect((await kontakty(zadanie('/api/skrzynka/kontakty?email=brak%40x.pl'))).status).toBe(404)
  })

  it('organizacje: lista, karta, zmiana po walidacji; zła zmiana 400, brak 404', async () => {
    dane.listaOrganizacji.mockResolvedValue([{ domena: 'firma.pl', nazwa: 'Firma', typ: 'inne' }])
    expect(await (await organizacje(zadanie('/api/skrzynka/organizacje'))).json()).toEqual({ organizacje: [{ domena: 'firma.pl', nazwa: 'Firma', typ: 'inne' }] })
    dane.kartaOrganizacji.mockResolvedValueOnce(null)
    expect((await organizacje(zadanie('/api/skrzynka/organizacje?domena=brak.pl'))).status).toBe(404)
    dane.zmienOrganizacje.mockResolvedValueOnce({ domena: 'firma.pl', nazwa: 'Firma S.A.', typ: 'sponsor' })
    const r = await zmienOrganizacje(zadanie('/api/skrzynka/organizacje', { domena: 'firma.pl', nazwa: ' Firma S.A. ', typ: 'sponsor' }))
    expect((await r.json()).nazwa).toBe('Firma S.A.')
    expect(dane.zmienOrganizacje).toHaveBeenCalledWith('firma.pl', { nazwa: 'Firma S.A.', typ: 'sponsor' })
    expect((await zmienOrganizacje(zadanie('/api/skrzynka/organizacje', { domena: 'firma.pl', typ: 'wrog' }))).status).toBe(400)
    dane.zmienOrganizacje.mockResolvedValueOnce(null)
    expect((await zmienOrganizacje(zadanie('/api/skrzynka/organizacje', { domena: 'brak.pl', typ: 'media' }))).status).toBe(404)
  })
})
