import { describe, it, expect, vi, beforeEach } from 'vitest'

const ktoPyta = vi.fn()
const dodajPropozycje = vi.fn()
const zmienDzien = vi.fn()
const trybWspolny = vi.fn()
const dodajKomentarz = vi.fn()
const zapiszObecnosc = vi.fn()
const wydarzeniaDocs = vi.fn((): { id: string; data: () => Record<string, unknown> }[] => [])
const dodajWydarzenie = vi.fn()
const komentarzeDocs = vi.fn((): { id: string; data: () => Record<string, unknown> }[] => [])
/** Wydarzenie w bazie; `undefined` = nie ma takiego. */
const wydarzenieDane = vi.fn((): Record<string, unknown> | undefined => undefined)
const skladDane = vi.fn((): Record<string, unknown> | undefined => undefined)

vi.mock('@/lib/auth/guard', () => ({ ktoPyta: (...a: unknown[]) => ktoPyta(...a) }))
vi.mock('@/lib/firebase/admin', () => ({
  propozycjeRef: () => ({ add: (d: unknown) => dodajPropozycje(d) }),
  wydarzeniaRef: () => ({
    doc: (id: string) => ({
      update: (d: unknown) => zmienDzien(id, d),
      get: async () => ({ id, data: () => wydarzenieDane() }),
    }),
    add: (d: unknown) => dodajWydarzenie(d),
    get: async () => ({ docs: wydarzeniaDocs() }),
  }),
  semestrRef: () => ({ get: async () => ({ data: () => ({ trybWspolny: trybWspolny() }) }) }),
  ustawieniaRef: () => ({ get: async () => ({ data: () => skladDane() }) }),
  komentarzeRef: () => ({ add: (d: unknown) => dodajKomentarz(d), get: async () => ({ docs: komentarzeDocs() }) }),
  obecnoscRef: () => ({ doc: (uid: string) => ({ set: (d: unknown) => zapiszObecnosc(uid, d) }) }),
}))

function zada(body: unknown) {
  return { json: () => Promise.resolve(body) } as never
}

const PRZENIESIENIE = {
  semestr: '2026Z', akcja: 'propozycja-przeniesienia',
  wydarzenieId: 'w1', zDnia: 7, naDzien: 9, tytulWydarzenia: 'ZEBRANIE',
}

const NOWE = {
  tytul: 'SKS', kategoria: 'SSUEW', rok: 2026, miesiac: 10, dzien: 8,
  godzina: '19:00', sala: null, osoby: ['Jula'],
}

describe('POST /api/planer', () => {
  beforeEach(() => {
    vi.resetModules()
    ktoPyta.mockReset()
    dodajPropozycje.mockReset()
    zmienDzien.mockReset()
    trybWspolny.mockReset().mockReturnValue(false)
    dodajKomentarz.mockReset()
    zapiszObecnosc.mockReset()
    wydarzeniaDocs.mockReset().mockReturnValue([])
    dodajWydarzenie.mockReset()
    wydarzenieDane.mockReset().mockReturnValue({ tytul: 'ZEBRANIE', kategoria: 'ZEBRANIA', rok: 2026, miesiac: 11, dzien: 7 })
    skladDane.mockReset().mockReturnValue(undefined)
  })

  it('bez sesji odmawia', async () => {
    ktoPyta.mockResolvedValue(null)
    const { POST } = await import('@/app/api/planer/route')
    expect((await POST(zada(PRZENIESIENIE))).status).toBe(401)
  })

  it('zarząd zgłasza propozycję przeniesienia', async () => {
    ktoPyta.mockResolvedValue({ uid: 'kod:482913', email: 'Jula', rola: 'board' })
    const { POST } = await import('@/app/api/planer/route')
    const res = await POST(zada(PRZENIESIENIE))
    expect(res.status).toBe(201)
    expect(dodajPropozycje).toHaveBeenCalledWith(
      expect.objectContaining({ rodzaj: 'przeniesienie', autor: 'Jula', naDzien: 9 }),
    )
  })

  it('zarząd NIE przesuwa wprost, gdy tryb wspólny jest wyłączony', async () => {
    ktoPyta.mockResolvedValue({ uid: 'kod:482913', email: 'Jula', rola: 'board' })
    const { POST } = await import('@/app/api/planer/route')
    const res = await POST(zada({ semestr: '2026Z', akcja: 'przenies', wydarzenieId: 'w1', naDzien: 9 }))
    expect(res.status).toBe(403)
    expect(zmienDzien).not.toHaveBeenCalled()
  })

  it('zarząd przesuwa wprost, gdy tryb wspólny jest włączony', async () => {
    // O tym decyduje SERWER, nie klient - klient wie tylko po to, żeby pokazać
    // właściwy interfejs.
    trybWspolny.mockReturnValue(true)
    ktoPyta.mockResolvedValue({ uid: 'kod:482913', email: 'Jula', rola: 'board' })
    const { POST } = await import('@/app/api/planer/route')
    const res = await POST(zada({ semestr: '2026Z', akcja: 'przenies', wydarzenieId: 'w1', naDzien: 9 }))
    expect(res.status).toBe(200)
    expect(zmienDzien).toHaveBeenCalledWith('w1', expect.objectContaining({ dzien: 9 }))
  })

  it('właściciel przesuwa wprost niezależnie od trybu', async () => {
    ktoPyta.mockResolvedValue({ uid: 'u1', email: 'kontakt@x.pl', rola: 'owner' })
    const { POST } = await import('@/app/api/planer/route')
    const res = await POST(zada({ semestr: '2026Z', akcja: 'przenies', wydarzenieId: 'w1', naDzien: 9 }))
    expect(res.status).toBe(200)
  })

  it.each([
    ['semestr ze ścieżką w środku', { semestr: '2026Z/wydarzenia/x' }],
    ['wydarzenie ze ścieżką w środku', { wydarzenieId: 'a/b/c' }],
    ['dzień spoza miesiąca', { naDzien: 31 }],
    ['dzień, który nie jest liczbą', { naDzien: '9' }],
  ])('odrzuca %s', async (_, zmiana) => {
    ktoPyta.mockResolvedValue({ uid: 'u1', email: 'a@b.c', rola: 'owner' })
    const { POST } = await import('@/app/api/planer/route')
    for (const akcja of ['przenies', 'propozycja-przeniesienia']) {
      expect((await POST(zada({ ...PRZENIESIENIE, akcja, ...zmiana }))).status).toBe(400)
    }
    expect(zmienDzien).not.toHaveBeenCalled()
    expect(dodajPropozycje).not.toHaveBeenCalled()
  })

  it('nieistniejące wydarzenie to 404, a nie surowy błąd bazy', async () => {
    wydarzenieDane.mockReturnValue(undefined)
    ktoPyta.mockResolvedValue({ uid: 'u1', email: 'a@b.c', rola: 'owner' })
    const { POST } = await import('@/app/api/planer/route')
    for (const tresc of [
      PRZENIESIENIE,
      { ...PRZENIESIENIE, akcja: 'przenies' },
      { ...PRZENIESIENIE, akcja: 'komentarz', tresc: 'hej' },
      { ...PRZENIESIENIE, akcja: 'zmien', wydarzenie: NOWE },
    ]) {
      expect((await POST(zada(tresc))).status).toBe(404)
    }
  })

  it('tytuł i dotychczasowy dzień propozycji bierze z bazy, nie z żądania', async () => {
    ktoPyta.mockResolvedValue({ uid: 'kod:111222', email: 'Jula', rola: 'board' })
    const { POST } = await import('@/app/api/planer/route')
    await POST(zada({ ...PRZENIESIENIE, tytulWydarzenia: 'PODMIENIONY', zDnia: 1 }))
    expect(dodajPropozycje).toHaveBeenCalledWith(expect.objectContaining({ tytulWydarzenia: 'ZEBRANIE', zDnia: 7 }))
  })

  it('zbyt długi komentarz to 400', async () => {
    ktoPyta.mockResolvedValue({ uid: 'kod:111222', email: 'Jula', rola: 'board' })
    const { POST } = await import('@/app/api/planer/route')
    const res = await POST(zada({ semestr: '2026Z', akcja: 'komentarz', wydarzenieId: 'w1', tresc: 'a'.repeat(2001) }))
    expect(res.status).toBe(400)
  })

  it('błąd bazy trafia do logów, a nie do przeglądarki', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    ktoPyta.mockResolvedValue({ uid: 'u1', email: 'a@b.c', rola: 'owner' })
    zmienDzien.mockRejectedValue(new Error('projects/tajny-projekt/databases'))
    const { POST } = await import('@/app/api/planer/route')
    const res = await POST(zada({ ...PRZENIESIENIE, akcja: 'przenies' }))
    expect(res.status).toBe(500)
    expect((await res.json()).error).not.toContain('tajny-projekt')
    expect(log).toHaveBeenCalled()
    log.mockRestore()
  })

  it('nieznana akcja to 400', async () => {
    ktoPyta.mockResolvedValue({ uid: 'u1', email: 'a@b.c', rola: 'owner' })
    const { POST } = await import('@/app/api/planer/route')
    expect((await POST(zada({ semestr: '2026Z', akcja: 'wysadz-baze' }))).status).toBe(400)
  })

  it('komentarz bez sesji odmawia', async () => {
    ktoPyta.mockResolvedValue(null)
    const { POST } = await import('@/app/api/planer/route')
    const res = await POST(zada({ semestr: '2026Z', akcja: 'komentarz', wydarzenieId: 'w1', tresc: 'hej' }))
    expect(res.status).toBe(401)
  })

  it('zarząd dopisuje komentarz', async () => {
    ktoPyta.mockResolvedValue({ uid: 'kod:482913', email: 'Jula', rola: 'board' })
    const { POST } = await import('@/app/api/planer/route')
    const res = await POST(zada({ semestr: '2026Z', akcja: 'komentarz', wydarzenieId: 'w1', tresc: 'przenieść?' }))
    expect(res.status).toBe(201)
    expect(dodajKomentarz).toHaveBeenCalledWith(
      expect.objectContaining({ wydarzenieId: 'w1', tresc: 'przenieść?', autor: 'Jula' }),
    )
  })

  it('pusty komentarz to 400', async () => {
    ktoPyta.mockResolvedValue({ uid: 'u1', email: 'a@b.c', rola: 'owner' })
    const { POST } = await import('@/app/api/planer/route')
    const res = await POST(zada({ semestr: '2026Z', akcja: 'komentarz', wydarzenieId: 'w1', tresc: '   ' }))
    expect(res.status).toBe(400)
  })

  it('znak obecności zapisuje uid z biletu, nie z treści żądania', async () => {
    // Inaczej dałoby się podszyć pod dowolną osobę w pasku obecności.
    ktoPyta.mockResolvedValue({ uid: 'kod:482913', email: 'Jula', rola: 'board' })
    const { POST } = await import('@/app/api/planer/route')
    await POST(zada({ semestr: '2026Z', akcja: 'obecnosc', uid: 'kod:PODSZYCIE', kto: 'Prezes', patrzyNa: 'w1' }))
    expect(zapiszObecnosc).toHaveBeenCalledWith(
      'kod:482913',
      expect.objectContaining({ kto: 'Jula', patrzyNa: 'w1' }),
    )
  })

  it('zarząd bez sesji nie dodaje wprost', async () => {
    ktoPyta.mockResolvedValue({ uid: 'kod:482913', email: 'Jula', rola: 'board' })
    const { POST } = await import('@/app/api/planer/route')
    const res = await POST(zada({ semestr: '2026Z', akcja: 'dodaj', wydarzenie: NOWE }))
    expect(res.status).toBe(403)
    expect(dodajWydarzenie).not.toHaveBeenCalled()
  })

  it('zarząd w sesji dodaje - zapisane są tylko znane pola', async () => {
    ktoPyta.mockResolvedValue({ uid: 'kod:482913', email: 'Jula', rola: 'board' })
    trybWspolny.mockReturnValue(true)
    const { POST } = await import('@/app/api/planer/route')
    const res = await POST(zada({ semestr: '2026Z', akcja: 'dodaj', wydarzenie: { ...NOWE, admin: true } }))
    expect(res.status).toBe(201)
    const zapisane = dodajWydarzenie.mock.calls[0][0]
    expect(zapisane).toMatchObject({ tytul: 'SKS', dni: 1, budynek: null })
    expect(zapisane).not.toHaveProperty('admin')
  })

  it('zarząd w sesji zmienia istniejące wydarzenie', async () => {
    ktoPyta.mockResolvedValue({ uid: 'kod:482913', email: 'Jula', rola: 'board' })
    trybWspolny.mockReturnValue(true)
    const { POST } = await import('@/app/api/planer/route')
    const res = await POST(zada({ semestr: '2026Z', akcja: 'zmien', wydarzenieId: 'w1', wydarzenie: NOWE }))
    expect(res.status).toBe(200)
    expect(zmienDzien).toHaveBeenCalledWith('w1', expect.objectContaining({ tytul: 'SKS' }))
  })

  it('błędne dane to 400 z opisem', async () => {
    ktoPyta.mockResolvedValue({ uid: 'u1', email: 'ja@example.com', rola: 'owner' })
    const { POST } = await import('@/app/api/planer/route')
    const res = await POST(zada({ semestr: '2026Z', akcja: 'dodaj', wydarzenie: { ...NOWE, godzina: '99:99' } }))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/GG:MM/)
  })

  it('propozycja nowego wydarzenia też przechodzi walidację', async () => {
    ktoPyta.mockResolvedValue({ uid: 'kod:482913', email: 'Jula', rola: 'board' })
    const { POST } = await import('@/app/api/planer/route')
    const res = await POST(zada({ semestr: '2026Z', akcja: 'propozycja-nowego', wydarzenie: { ...NOWE, tytul: '' } }))
    expect(res.status).toBe(400)
    expect(dodajPropozycje).not.toHaveBeenCalled()
  })

  it('serwer nie ma akcji usuwania - usuwa wyłącznie właściciel, wprost', async () => {
    ktoPyta.mockResolvedValue({ uid: 'kod:482913', email: 'Jula', rola: 'board' })
    trybWspolny.mockReturnValue(true)
    const { POST } = await import('@/app/api/planer/route')
    expect((await POST(zada({ semestr: '2026Z', akcja: 'usun', wydarzenieId: 'w1' }))).status).toBe(400)
  })
})

function pyta(adres: string) {
  return { nextUrl: new URL(adres, 'http://deck.test') } as never
}

describe('GET /api/planer', () => {
  beforeEach(() => {
    vi.resetModules()
    ktoPyta.mockReset().mockResolvedValue({ uid: 'kod:482913', email: 'Jula', rola: 'board' })
    trybWspolny.mockReset().mockReturnValue(true)
    wydarzeniaDocs.mockReset().mockReturnValue([
      { id: 'w1', data: () => ({ tytul: 'A', kategoria: 'ZEBRANIA', rok: 2026, miesiac: 10, dzien: 7 }) },
    ])
    skladDane.mockReset().mockReturnValue({ osoby: ['Jula', 'Kuba'] })
  })

  it('bez biletu odmawia', async () => {
    ktoPyta.mockResolvedValue(null)
    const { GET } = await import('@/app/api/planer/route')
    expect((await GET(pyta('/api/planer?semestr=2026Z'))).status).toBe(401)
  })

  it('zwraca wydarzenia, stan sesji i Skład naraz', async () => {
    const { GET } = await import('@/app/api/planer/route')
    const dane = await (await GET(pyta('/api/planer?semestr=2026Z'))).json()
    expect(dane.wydarzenia[0].id).toBe('w1')
    expect(dane.sesja.wlaczony).toBe(true)
    expect(dane.sklad).toEqual(['Jula', 'Kuba'])
  })

  it('zasob=komentarze zwraca rozmowy - osoby na kodzie nie mają subskrypcji', async () => {
    komentarzeDocs.mockReturnValue([
      { id: 'k1', data: () => ({ wydarzenieId: 'w1', tresc: 'hej', autor: 'Jula', utworzone: 5 }) },
    ])
    const { GET } = await import('@/app/api/planer/route')
    const dane = await (await GET(pyta('/api/planer?semestr=2026Z&zasob=komentarze'))).json()
    expect(dane).toEqual({ komentarze: [{ id: 'k1', wydarzenieId: 'w1', tresc: 'hej', autor: 'Jula', utworzone: 5 }] })
    expect(wydarzeniaDocs).not.toHaveBeenCalled()
  })

  it('zły semestr to 400', async () => {
    const { GET } = await import('@/app/api/planer/route')
    expect((await GET(pyta('/api/planer?semestr=a/b'))).status).toBe(400)
  })

  it('zasob=sesja zwraca sam stan sesji - bez czytania kalendarza', async () => {
    const { GET } = await import('@/app/api/planer/route')
    const dane = await (await GET(pyta('/api/planer?semestr=2026Z&zasob=sesja'))).json()
    expect(dane).toEqual({ sesja: { wlaczony: true, od: null, przez: null } })
    expect(wydarzeniaDocs).not.toHaveBeenCalled()
  })
})
