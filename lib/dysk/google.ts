/** Kopie na Dysku kontakt@ - jedno żądanie multipart: HTML zamieniany na dokument Google albo plik JSON bez zmian. */
const ADRES = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink'

/** Drive przyjmuje multipart do 5 MB; zostawiamy zapas na metadane. */
export const LIMIT_EKSPORTU = 4 * 1024 * 1024

export type RodzajBleduDysku = 'brak-zgody' | 'api-wylaczone' | 'limit' | 'za-duzy' | 'google'

export class BladDysku extends Error {
  readonly rodzaj: RodzajBleduDysku
  constructor(rodzaj: RodzajBleduDysku, wiadomosc: string) {
    super(wiadomosc)
    this.name = 'BladDysku'
    this.rodzaj = rodzaj
  }
}

function rodzajBledu(status: number, tresc: string): RodzajBleduDysku {
  if (/accessNotConfigured|SERVICE_DISABLED/.test(tresc)) return 'api-wylaczone'
  if (status === 429 || /rateLimitExceeded|userRateLimitExceeded|quotaExceeded|RESOURCE_EXHAUSTED/.test(tresc)) return 'limit'
  // Samo PERMISSION_DENIED Google dokleja do każdego 403 - brak zgody to tylko brak zakresu.
  if (status === 401 || /insufficientPermissions|ACCESS_TOKEN_SCOPE_INSUFFICIENT/.test(tresc)) return 'brak-zgody'
  return 'google'
}

/** Strona HTML jako dokument Google. */
export const zapiszNaDysku = (dostep: string, nazwa: string, html: string) =>
  wyslij(dostep, nazwa, html, 'text/html', 'application/vnd.google-apps.document')

/** Plik JSON bez konwersji. */
export const zapiszPlikNaDysku = (dostep: string, nazwa: string, json: string) =>
  wyslij(dostep, nazwa, json, 'application/json', 'application/json')

async function wyslij(dostep: string, nazwa: string, tresc: string, typ: string, typNaDysku: string): Promise<{ id: string; link: string }> {
  if (Buffer.byteLength(tresc, 'utf8') > LIMIT_EKSPORTU) throw new BladDysku('za-duzy', `Plik „${nazwa}” przekracza 4 MB`)
  const granica = `deck-${crypto.randomUUID()}`
  const cialo = [
    `--${granica}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify({ name: nazwa, mimeType: typNaDysku }),
    `--${granica}`,
    `Content-Type: ${typ}; charset=UTF-8`,
    '',
    tresc,
    `--${granica}--`,
    '',
  ].join('\r\n')
  const res = await fetch(ADRES, {
    method: 'POST',
    headers: { Authorization: `Bearer ${dostep}`, 'Content-Type': `multipart/related; boundary=${granica}` },
    body: cialo,
    cache: 'no-store',
  })
  if (!res.ok) {
    const odmowa = await res.text().catch(() => '')
    throw new BladDysku(rodzajBledu(res.status, odmowa), `Google Drive ${res.status}: ${odmowa.slice(0, 300)}`)
  }
  const d = (await res.json().catch(() => ({}))) as { id?: string; webViewLink?: string }
  if (!d.id) throw new BladDysku('google', 'Google Drive nie zwrócił identyfikatora pliku')
  return { id: d.id, link: d.webViewLink ?? `https://drive.google.com/open?id=${d.id}` }
}
