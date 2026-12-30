import { BladAsystenta, bezDlugichMyslnikow, type OdpowiedzGemini, type PytanieDoModelu } from './gemini'

/**
 * Cloudflare Workers AI: darmowe 10 000 neuronów dziennie (odnawia się o 00:00 UTC).
 * Regulamin zakazuje uczenia modeli na naszych danych i zawiera umowę powierzenia,
 * dlatego idą tędy także wątki ze Skrzynki.
 */
export const MODELE_CLOUDFLARE = ['@cf/google/gemma-4-26b-a4b-it', '@cf/zai-org/glm-4.7-flash']

/**
 * Każdy model ma własny czas, żeby zawieszony pierwszy nie zabierał go zapasowemu.
 * Razem z Gemini (do 25 s) musi się to zmieścić w 60 s trasy.
 */
const LIMIT_CZASU_MS = 20_000
const LIMIT_ZAPASOWEGO_MS = 12_000
const MAKS_ODPOWIEDZI = 3000
/** Kod Cloudflare: skończył się dzienny przydział konta, więc inny model nie pomoże. */
const DZIENNY_LIMIT = 3036

function dostep(): { konto: string; token: string } | null {
  const konto = process.env.CLOUDFLARE_ACCOUNT_ID?.trim() ?? ''
  const token = process.env.CLOUDFLARE_AI_TOKEN?.trim() ?? ''
  return /^[0-9a-f]{32}$/i.test(konto) && token ? { konto, token } : null
}
export const cloudflarePodlaczony = () => dostep() !== null

function modele(): string[] {
  const z = (process.env.CLOUDFLARE_MODEL ?? '').split(',').map((m) => m.trim()).filter(Boolean)
  return z.length ? z : MODELE_CLOUDFLARE
}

/** Schematy w kodzie mają zapis Gemini („OBJECT”, `nullable`) - tu potrzebny zwykły JSON Schema. */
function naJsonSchema(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(naJsonSchema)
  if (!x || typeof x !== 'object') return x
  const { type, nullable, format, ...reszta } = x as Record<string, unknown>
  const wynik = Object.fromEntries(Object.entries(reszta).map(([k, v]) => [k, naJsonSchema(v)]))
  if (typeof type === 'string') wynik.type = nullable ? [type.toLowerCase(), 'null'] : type.toLowerCase()
  if (format && format !== 'enum') wynik.format = format
  return wynik
}

/** Tryb JSON nie obejmuje tych modeli, więc o kształt prosi instrukcja, a wynik sprawdzamy sami. */
const zeSchematem = (instrukcja: string, schemat?: object) =>
  schemat ? `${instrukcja}\n\nOdpowiedz wyłącznie jednym obiektem JSON zgodnym z tym schematem, bez żadnego tekstu przed nim ani po nim:\n${JSON.stringify(naJsonSchema(schemat))}` : instrukcja

function samJson(tekst: string): string | null {
  const json = tekst.slice(tekst.indexOf('{'), tekst.lastIndexOf('}') + 1)
  try {
    JSON.parse(json)
    return json
  } catch {
    return null
  }
}

type Wiadomosc = { content?: string | null; reasoning_content?: string | null; reasoning?: string | null }
type Odpowiedz = { choices?: { finish_reason?: string; message?: Wiadomosc }[]; errors?: { code?: number; message?: string }[] } | null

/**
 * Przy wyłączonym myśleniu serwer potrafi odłożyć gotową odpowiedź do pola rozumowania.
 * Bierzemy ją stamtąd tylko jako JSON, bo zwykły tekst mógłby być myśleniem na głos.
 */
function trescOdpowiedzi(w: Wiadomosc | undefined, jakoJson: boolean): string | null {
  const surowy = w?.content?.trim() ?? ''
  if (!jakoJson) return surowy || null
  return samJson(surowy) ?? samJson(w?.reasoning_content ?? '') ?? samJson(w?.reasoning ?? '')
}

/** Do logu idzie sam kształt odpowiedzi - w treści mogą być dane z maili. */
function ksztalt(dane: Odpowiedz): string {
  const wybor = dane?.choices?.[0]
  if (!wybor) return `pola: ${Object.keys(dane ?? {}).join(', ') || 'brak'}`
  const pola = Object.entries(wybor.message ?? {}).map(([k, v]) => `${k}: ${typeof v === 'string' ? `${v.length} zn.` : v === null ? 'null' : typeof v}`)
  return `koniec: ${wybor.finish_reason ?? '?'}, ${pola.join(', ')}`
}

export async function zapytajCloudflare(o: PytanieDoModelu): Promise<OdpowiedzGemini> {
  const d = dostep()
  if (!d) throw new BladAsystenta('brak-klucza', 'Brak dostępu do Cloudflare')
  const messages = [
    { role: 'system', content: zeSchematem(o.instrukcja, o.schemat) },
    ...o.wiadomosci.map((w) => ({ role: w.rola === 'model' ? 'assistant' : 'user', content: w.tekst })),
  ]
  let ostatni: BladAsystenta | null = null
  for (const [i, model] of modele().slice(0, 2).entries()) {
    const limit = i === 0 ? LIMIT_CZASU_MS : LIMIT_ZAPASOWEGO_MS
    const przerwij = AbortSignal.timeout(limit)
    let res: Response
    let dane: Odpowiedz
    try {
      res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${d.konto}/ai/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${d.token}` },
        body: JSON.stringify({
          model,
          messages,
          max_completion_tokens: MAKS_ODPOWIEDZI,
          // Oba modele domyślnie najpierw „myślą na głos”, a to zjada cały limit czasu.
          chat_template_kwargs: { enable_thinking: false },
        }),
        signal: przerwij,
      })
      dane = (await res.json().catch(() => null)) as Odpowiedz
    } catch {
      ostatni = new BladAsystenta('siec', przerwij.aborted ? `Cloudflare (${model}) nie odpowiedział w ${limit / 1000} s` : 'Nie udało się połączyć z Cloudflare')
      console.error('[asystent]', ostatni.message)
      continue
    }
    if (res.ok) {
      const tekst = trescOdpowiedzi(dane?.choices?.[0]?.message, Boolean(o.schemat))
      if (tekst) return { tekst: bezDlugichMyslnikow(tekst), model }
      ostatni = new BladAsystenta('format', `${model}: odpowiedź pusta albo nie w JSON (${ksztalt(dane)})`)
      console.error('[asystent]', ostatni.message)
      continue
    }
    const blad = dane?.errors?.[0]
    const opis = `Cloudflare (${model}) ${res.status}: ${blad?.message ?? 'bez opisu'}`
    if (res.status === 401) throw new BladAsystenta('brak-klucza', opis)
    if (blad?.code === DZIENNY_LIMIT) throw new BladAsystenta('limit', opis)
    ostatni = new BladAsystenta(res.status === 429 || res.status >= 500 ? 'przeciazenie' : 'siec', opis)
  }
  throw ostatni ?? new BladAsystenta('siec', 'Brak modelu Cloudflare do zapytania')
}
