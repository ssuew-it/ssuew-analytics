import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BladAsystenta } from './gemini'
import { MODEL_MOCNY, MODELE_CLOUDFLARE } from './cloudflare'
import { modelPodlaczony, zapytajModel } from './model'

const KONTO = 'a'.repeat(32)
const PYTANIE = { instrukcja: 'Jesteś D.E.C.K.', wiadomosci: [{ rola: 'user' as const, tekst: 'Obraz' }, { rola: 'model' as const, tekst: 'Mam.' }, { rola: 'user' as const, tekst: 'Co dziś?' }] }
const SCHEMAT = { type: 'OBJECT', properties: { odpowiedz: { type: 'STRING' }, notatka: { type: 'STRING', nullable: true } }, required: ['odpowiedz'] }
const cf = (content: string) => ({ choices: [{ message: { content } }] })
const gemini = { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'z Gemini' }] } }] }

const kolejno = (...odp: [number, unknown][]) => {
  const f = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()
  for (const [status, body] of odp) f.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }))
  vi.stubGlobal('fetch', f)
  return f
}

beforeEach(() => {
  vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', KONTO)
  vi.stubEnv('CLOUDFLARE_AI_TOKEN', 'token')
  vi.stubEnv('CLOUDFLARE_MODEL', '')
  vi.stubEnv('GEMINI_API_KEY', '')
  vi.stubEnv('GEMINI_MODEL', 'gemini-x')
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('zapytajModel', () => {
  it('pyta Cloudflare: token w nagłówku, role OpenAI, tekst bez długich myślników', async () => {
    const f = kolejno([200, cf('Dziś \u2014 rekrutacja')])
    expect(await zapytajModel(PYTANIE)).toEqual({ tekst: 'Dziś - rekrutacja', model: MODELE_CLOUDFLARE[0] })
    const [url, init] = f.mock.calls[0]
    expect(url).toBe(`https://api.cloudflare.com/client/v4/accounts/${KONTO}/ai/v1/chat/completions`)
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer token')
    const body = JSON.parse(init.body as string)
    expect(body.messages.map((m: { role: string }) => m.role)).toEqual(['system', 'user', 'assistant', 'user'])
    expect(body.messages[0].content).toBe('Jesteś D.E.C.K.')
  })

  it('ze schematem dopisuje go do instrukcji i wyłuskuje sam JSON', async () => {
    const f = kolejno([200, cf('Oto odpowiedź:\n```json\n{"odpowiedz":"Tak {ok}"}\n```')])
    expect(JSON.parse((await zapytajModel({ ...PYTANIE, schemat: SCHEMAT })).tekst)).toEqual({ odpowiedz: 'Tak {ok}' })
    const instrukcja = JSON.parse(f.mock.calls[0][1].body as string).messages[0].content
    expect(instrukcja).toContain('"type":"object"')
    expect(instrukcja).toContain('"type":["string","null"]')
    expect(instrukcja).not.toContain('OBJECT')
  })

  it('odpowiedź, która nie jest JSON-em, oddaje pytanie następnemu modelowi', async () => {
    kolejno([200, cf('Nie wiem')], [200, cf('{"odpowiedz":"Już tak"}')])
    expect((await zapytajModel({ ...PYTANIE, schemat: SCHEMAT })).model).toBe(MODELE_CLOUDFLARE[1])
  })

  it('zajęty model (3040) - następny model; wyczerpany dzień (3036) - od razu limit', async () => {
    kolejno([429, { errors: [{ code: 3040, message: 'busy' }] }], [200, cf('ok')])
    expect((await zapytajModel(PYTANIE)).model).toBe(MODELE_CLOUDFLARE[1])
    const f = kolejno([429, { errors: [{ code: 3036, message: 'daily' }] }], [200, cf('ok')])
    await expect(zapytajModel(PYTANIE)).rejects.toMatchObject({ kod: 'limit' })
    expect(f).toHaveBeenCalledTimes(1)
  })

  it('wyłącza myślenie modelu - inaczej nie zdąży odpowiedzieć w limicie czasu', async () => {
    const f = kolejno([200, cf('ok')])
    await zapytajModel(PYTANIE)
    expect(JSON.parse(f.mock.calls[0][1].body as string).chat_template_kwargs).toEqual({ enable_thinking: false })
  })

  it('model, który nie zdążył, oddaje pytanie następnemu, a ten ma własny czas', async () => {
    const f = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()
      .mockRejectedValueOnce(new DOMException('timeout', 'TimeoutError'))
      .mockResolvedValueOnce(new Response(JSON.stringify(cf('ok')), { status: 200 }))
    vi.stubGlobal('fetch', f)
    expect((await zapytajModel(PYTANIE)).model).toBe(MODELE_CLOUDFLARE[1])
    expect(f.mock.calls[1][1].signal).not.toBe(f.mock.calls[0][1].signal)
  })

  it('JSON odłożony do pola rozumowania też się liczy, ale zwykły tekst stamtąd nie', async () => {
    const wRozumowaniu = (tekst: string) => ({ choices: [{ finish_reason: 'stop', message: { content: null, reasoning_content: tekst } }] })
    kolejno([200, wRozumowaniu('{"odpowiedz":"Tak"}')])
    expect(await zapytajModel({ ...PYTANIE, schemat: SCHEMAT })).toEqual({ tekst: '{"odpowiedz":"Tak"}', model: MODELE_CLOUDFLARE[0] })
    kolejno([200, wRozumowaniu('Zastanówmy się...')], [200, cf('Dzień dobry')])
    expect((await zapytajModel(PYTANIE)).tekst).toBe('Dzień dobry')
  })

  it('nieczytelna odpowiedź zostawia w logu swój kształt, nigdy treść', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    kolejno([200, { choices: [{ finish_reason: 'length', message: { role: 'assistant', content: 'Jan Kowalski prosi {' } }] }], [200, cf('{"odpowiedz":"ok"}')])
    await zapytajModel({ ...PYTANIE, schemat: SCHEMAT })
    const wpis = log.mock.calls.flat().join(' ')
    log.mockRestore()
    expect(wpis).toContain('koniec: length')
    expect(wpis).toContain('content: 20 zn.')
    expect(wpis).not.toContain('Kowalski')
  })

  const cialo = (f: ReturnType<typeof kolejno>, nr = 0) => JSON.parse(f.mock.calls[nr][1].body as string)

  it('kształt odpowiedzi wymusza serwer, a zwykły tekst idzie bez tego', async () => {
    const f = kolejno([200, cf('{"odpowiedz":"ok"}')], [200, cf('ok')])
    await zapytajModel({ ...PYTANIE, schemat: SCHEMAT })
    expect(cialo(f).response_format).toEqual({
      type: 'json_schema',
      json_schema: { name: 'odpowiedz', schema: { type: 'object', properties: { odpowiedz: { type: 'string' }, notatka: { type: ['string', 'null'] } }, required: ['odpowiedz'] } },
    })
    await zapytajModel(PYTANIE)
    expect(cialo(f, 1)).not.toHaveProperty('response_format')
  })

  it('serwer odrzuca wymuszony kształt - ten sam model dostaje pytanie bez niego', async () => {
    const f = kolejno([400, { errors: [{ code: 5025, message: "JSON Mode couldn't be met" }] }], [200, cf('{"odpowiedz":"ok"}')])
    expect((await zapytajModel({ ...PYTANIE, schemat: SCHEMAT })).model).toBe(MODELE_CLOUDFLARE[0])
    expect(cialo(f, 1)).not.toHaveProperty('response_format')
  })

  it('naprawia drobne błędy składni: polski cudzysłów, nowy wiersz, przecinek na końcu', async () => {
    kolejno([200, cf('{"odpowiedz":"Sprawa „Wigilia", pilna\ndziś","notatka":null,}')])
    const { tekst, model } = await zapytajModel({ ...PYTANIE, schemat: SCHEMAT })
    expect(model).toBe(MODELE_CLOUDFLARE[0])
    expect(JSON.parse(tekst)).toEqual({ odpowiedz: 'Sprawa „Wigilia", pilna\ndziś', notatka: null })
  })

  it('poprawny JSON z innymi polami, niż prosiliśmy, oddaje pytanie następnemu modelowi', async () => {
    kolejno([200, cf('{"answer":"ok"}')], [200, cf('{"odpowiedz":"ok"}')])
    const sprawdz = (x: unknown) => Boolean((x as { odpowiedz?: string }).odpowiedz)
    expect((await zapytajModel({ ...PYTANIE, schemat: SCHEMAT, sprawdz })).model).toBe(MODELE_CLOUDFLARE[1])
  })

  it('wariant mocny: większy model bez przełącznika myślenia, w zapasie szybki', async () => {
    const f = kolejno([500, { errors: [{ message: 'x' }] }], [200, cf('ok')])
    expect((await zapytajModel({ ...PYTANIE, wariant: 'mocny' })).model).toBe(MODELE_CLOUDFLARE[0])
    expect(cialo(f).model).toBe(MODEL_MOCNY)
    expect(cialo(f)).not.toHaveProperty('chat_template_kwargs')
    expect(cialo(f).max_tokens).toBeGreaterThan(3000)
  })

  it('porównanie modeli nie sięga po zapas - inaczej porównałoby model sam ze sobą', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'klucz')
    const f = kolejno([500, { errors: [{ message: 'x' }] }], [200, cf('ok')])
    await expect(zapytajModel({ ...PYTANIE, wariant: 'mocny', bezZapasu: true })).rejects.toBeInstanceOf(BladAsystenta)
    expect(f).toHaveBeenCalledTimes(1)
  })

  it('oddaje zużycie, żeby policzyć darmowy limit', async () => {
    kolejno([200, { ...cf('ok'), usage: { prompt_tokens: 100, completion_tokens: 20 } }])
    expect((await zapytajModel(PYTANIE)).tokeny).toEqual({ wejscie: 100, wyjscie: 20 })
  })

  it('zły token to brak dostępu, nie „przeciążony”', async () => {
    const f = kolejno([401, { errors: [{ code: 10000, message: 'Authentication error' }] }])
    await expect(zapytajModel(PYTANIE)).rejects.toMatchObject({ kod: 'brak-klucza' })
    expect(f).toHaveBeenCalledTimes(1)
  })

  it('gdy Cloudflare zawiedzie, odpowiada Gemini', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'klucz')
    kolejno([429, { errors: [{ code: 3036 }] }], [200, gemini])
    expect(await zapytajModel(PYTANIE)).toEqual({ tekst: 'z Gemini', model: 'gemini-x' })
  })

  it('gdy zawiodą oba, zostaje błąd pierwszego', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'klucz')
    kolejno([429, { errors: [{ code: 3036 }] }], [403, { error: { message: 'free tier' } }])
    await expect(zapytajModel(PYTANIE)).rejects.toMatchObject({ kod: 'limit' })
  })

  it('bez Cloudflare działa samo Gemini, a bez obu nic nie wychodzi', async () => {
    vi.stubEnv('CLOUDFLARE_AI_TOKEN', '')
    expect(modelPodlaczony()).toBe(false)
    const f = kolejno([200, gemini])
    await expect(zapytajModel(PYTANIE)).rejects.toBeInstanceOf(BladAsystenta)
    expect(f).not.toHaveBeenCalled()
    vi.stubEnv('GEMINI_API_KEY', 'klucz')
    expect(modelPodlaczony()).toBe(true)
    expect((await zapytajModel(PYTANIE)).tekst).toBe('z Gemini')
  })

  it('zły identyfikator konta nie trafia do adresu', async () => {
    vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', '../../user')
    expect(modelPodlaczony()).toBe(false)
  })
})
