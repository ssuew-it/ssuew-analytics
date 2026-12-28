import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { BladDysku, LIMIT_EKSPORTU, folderNaDysku, zapiszNaDysku, zapiszPlikNaDysku } from '@/lib/dysk/google'

const fetchMock = vi.fn()
beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

const odp = (status: number, cialo: unknown) => new Response(typeof cialo === 'string' ? cialo : JSON.stringify(cialo), { status })

async function rodzaj(p: Promise<unknown>) {
  const e = await p.then(() => null, (x) => x)
  expect(e).toBeInstanceOf(BladDysku)
  return (e as BladDysku).rodzaj
}

describe('zapiszNaDysku', () => {
  it('wysyła multipart z konwersją do dokumentu Google i zwraca link', async () => {
    fetchMock.mockResolvedValue(odp(200, { id: 'f1', webViewLink: 'https://docs.google.com/document/d/f1' }))
    expect(await zapiszNaDysku('d', 'Dziennik Stratega - stan na 19.11.2026', '<p>ż</p>')).toEqual({ id: 'f1', link: 'https://docs.google.com/document/d/f1' })
    const [adres, init] = fetchMock.mock.calls[0]
    expect(adres).toContain('https://www.googleapis.com/upload/drive/v3/files?')
    expect(adres).toContain('uploadType=multipart')
    expect(adres).toContain('webViewLink')
    expect(init.method).toBe('POST')
    expect(init.headers.Authorization).toBe('Bearer d')
    expect(init.headers['Content-Type']).toMatch(/^multipart\/related; boundary=/)
    const cialo = String(init.body)
    expect(cialo).toContain('"mimeType":"application/vnd.google-apps.document"')
    expect(cialo).toContain('"name":"Dziennik Stratega - stan na 19.11.2026"')
    expect(cialo).toContain('Content-Type: text/html; charset=UTF-8')
    expect(cialo).toContain('<p>ż</p>')
  })

  it('plik JSON idzie bez konwersji', async () => {
    fetchMock.mockResolvedValue(odp(200, { id: 'f2' }))
    expect(await zapiszPlikNaDysku('d', 'kopia.json', '{"a":1}')).toEqual({ id: 'f2', link: 'https://drive.google.com/open?id=f2' })
    const cialo = String(fetchMock.mock.calls[0][1].body)
    expect(cialo).toContain('"mimeType":"application/json"')
    expect(cialo).toContain('Content-Type: application/json; charset=UTF-8\r\n\r\n{"a":1}')
  })

  it('mapuje błędy Google', async () => {
    fetchMock.mockResolvedValueOnce(odp(403, '{"error":{"errors":[{"reason":"accessNotConfigured"}]}}'))
    expect(await rodzaj(zapiszNaDysku('d', 'n', 'x'))).toBe('api-wylaczone')
    fetchMock.mockResolvedValueOnce(odp(403, '{"error":{"errors":[{"reason":"insufficientPermissions"}],"status":"PERMISSION_DENIED"}}'))
    expect(await rodzaj(zapiszNaDysku('d', 'n', 'x'))).toBe('brak-zgody')
    fetchMock.mockResolvedValueOnce(odp(429, 'rateLimitExceeded'))
    expect(await rodzaj(zapiszNaDysku('d', 'n', 'x'))).toBe('limit')
    fetchMock.mockResolvedValueOnce(odp(500, 'backendError'))
    expect(await rodzaj(zapiszNaDysku('d', 'n', 'x'))).toBe('google')
  })

  it('za duży HTML - odmowa bez wywołania Google', async () => {
    expect(await rodzaj(zapiszNaDysku('d', 'n', 'x'.repeat(LIMIT_EKSPORTU + 1)))).toBe('za-duzy')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('limit liczy bajty, nie znaki', async () => {
    expect(await rodzaj(zapiszNaDysku('d', 'n', 'ż'.repeat(LIMIT_EKSPORTU / 2 + 1)))).toBe('za-duzy')
  })
})

describe('folderNaDysku', () => {
  const FOLDER = { id: 'k1', webViewLink: 'https://drive/k1', trashed: false }

  it('zapamiętany folder zostaje, także po przeniesieniu', async () => {
    fetchMock.mockResolvedValue(odp(200, FOLDER))
    expect(await folderNaDysku('d', 'DECK - kopie', 'k1')).toEqual({ id: 'k1', link: 'https://drive/k1' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toContain('/files/k1?')
    // Folder może trafić na dysk współdzielony.
    expect(fetchMock.mock.calls[0][0]).toContain('supportsAllDrives=true')
  })

  it('bez zapamiętanego, usunięty albo w koszu - zakłada nowy', async () => {
    fetchMock.mockImplementation(async () => odp(200, { ...FOLDER, id: 'k2' }))
    expect((await folderNaDysku('d', 'DECK - kopie', null)).id).toBe('k2')
    expect(fetchMock.mock.calls[0][1].method).toBe('POST')
    expect(String(fetchMock.mock.calls[0][1].body)).toContain('application/vnd.google-apps.folder')
    fetchMock.mockResolvedValueOnce(odp(404, 'notFound'))
    expect((await folderNaDysku('d', 'DECK - kopie', 'k1')).id).toBe('k2')
    fetchMock.mockResolvedValueOnce(odp(200, { ...FOLDER, trashed: true }))
    expect((await folderNaDysku('d', 'DECK - kopie', 'k1')).id).toBe('k2')
  })

  it('awaria Google nie zakłada drugiego folderu', async () => {
    fetchMock.mockResolvedValue(odp(500, 'backendError'))
    expect(await rodzaj(folderNaDysku('d', 'DECK - kopie', 'k1'))).toBe('google')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('plik trafia do wskazanego folderu', async () => {
    fetchMock.mockResolvedValue(odp(200, { id: 'f' }))
    await zapiszPlikNaDysku('d', 'kopia.json', '{}', 'k1')
    expect(String(fetchMock.mock.calls[0][1].body)).toContain('"parents":["k1"]')
    expect(fetchMock.mock.calls[0][0]).toContain('supportsAllDrives=true')
  })
})
