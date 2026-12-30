import { BladAsystenta, bezDlugichMyslnikow, type OdpowiedzGemini, type PytanieDoModelu, type Wariant } from './gemini'
import { samJson } from './json'

/**
 * Cloudflare Workers AI: darmowe 10 000 neuronów dziennie (odnawia się o 00:00 UTC).
 * Regulamin zakazuje uczenia modeli na naszych danych i zawiera umowę powierzenia,
 * dlatego idą tędy także wątki ze Skrzynki.
 */
export const MODELE_CLOUDFLARE = ['@cf/google/gemma-4-26b-a4b-it', '@cf/zai-org/glm-4.7-flash']
/** Większy, ale ok. 3 razy droższy w neuronach. Myślenia nie da się mu wyłączyć tym samym przełącznikiem. */
export const MODEL_MOCNY = '@cf/openai/gpt-oss-120b'

/**
 * Każdy model ma własny czas, żeby zawieszony pierwszy nie zabierał go zapasowemu.
 * Razem z Gemini (do 25 s) musi się to zmieścić w 60 s trasy.
 */
const LIMIT_CZASU_MS = 20_000
const LIMIT_ZAPASOWEGO_MS = 12_000
/** Mocny model pracuje w tle albo na wyraźną prośbę, na trasach z limitem 240 s. */
const LIMIT_MOCNEGO_MS = 60_000
const MAKS_ODPOWIEDZI = 3000
/** U mocnego w tym limicie mieści się też myślenie. */
const MAKS_MOCNEGO = 8000
/** Dane mają wychodzić wiernie, a nie barwnie. */
const TEMPERATURA = 0.3
/** Kod Cloudflare: skończył się dzienny przydział konta, więc inny model nie pomoże. */
const DZIENNY_LIMIT = 3036

function dostep(): { konto: string; token: string } | null {
  const konto = process.env.CLOUDFLARE_ACCOUNT_ID?.trim() ?? ''
  const token = process.env.CLOUDFLARE_AI_TOKEN?.trim() ?? ''
  return /^[0-9a-f]{32}$/i.test(konto) && token ? { konto, token } : null
}
export const cloudflarePodlaczony = () => dostep() !== null

function modele(wariant: Wariant, bezZapasu: boolean): string[] {
  const z = (process.env.CLOUDFLARE_MODEL ?? '').split(',').map((m) => m.trim()).filter(Boolean)
  const szybkie = z.length ? z : MODELE_CLOUDFLARE
  return (wariant === 'mocny' ? [MODEL_MOCNY, ...szybkie] : szybkie).slice(0, bezZapasu ? 1 : 2)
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

/** Cloudflare nie gwarantuje wymuszonego kształtu, więc prosi o niego także instrukcja, a wynik sprawdzamy sami. */
const zeSchematem = (instrukcja: string, schemat?: object) =>
  schemat ? `${instrukcja}\n\nOdpowiedz wyłącznie jednym obiektem JSON zgodnym z tym schematem, bez żadnego tekstu przed nim ani po nim:\n${JSON.stringify(naJsonSchema(schemat))}` : instrukcja

type Wiadomosc = { content?: string | null; reasoning_content?: string | null; reasoning?: string | null }
type Odpowiedz = { choices?: { finish_reason?: string; message?: Wiadomosc }[]; usage?: { prompt_tokens?: number; completion_tokens?: number }; errors?: { code?: number; message?: string }[] } | null

/** Z pola rozumowania bierzemy tylko JSON, bo zwykły tekst mógłby być myśleniem na głos. */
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

const odrzuconyKsztalt = (status: number, dane: Odpowiedz) =>
  status === 400 || status === 422 || Boolean(dane?.errors?.some((e) => /json mode|response_format/i.test(e.message ?? '')))

export async function zapytajCloudflare(o: PytanieDoModelu): Promise<OdpowiedzGemini> {
  const d = dostep()
  if (!d) throw new BladAsystenta('brak-klucza', 'Brak dostępu do Cloudflare')
  const messages = [
    { role: 'system', content: zeSchematem(o.instrukcja, o.schemat) },
    ...o.wiadomosci.map((w) => ({ role: w.rola === 'model' ? 'assistant' : 'user', content: w.tekst })),
  ]
  let ostatni: BladAsystenta | null = null
  for (const [i, model] of modele(o.wariant ?? 'szybki', o.bezZapasu ?? false).entries()) {
    const mocny = model === MODEL_MOCNY
    const limit = mocny ? LIMIT_MOCNEGO_MS : i === 0 ? LIMIT_CZASU_MS : LIMIT_ZAPASOWEGO_MS
    const przerwij = AbortSignal.timeout(limit)
    const zapytaj = async (wymusKsztalt: boolean) => {
      const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${d.konto}/ai/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${d.token}` },
        body: JSON.stringify({
          model,
          messages,
          temperature: TEMPERATURA,
          ...(mocny
            ? { max_tokens: MAKS_MOCNEGO }
            : // Oba szybkie modele domyślnie najpierw „myślą na głos”, a to zjada cały limit czasu.
              { max_completion_tokens: MAKS_ODPOWIEDZI, chat_template_kwargs: { enable_thinking: false } }),
          ...(wymusKsztalt && { response_format: { type: 'json_schema', json_schema: { name: 'odpowiedz', schema: naJsonSchema(o.schemat) } } }),
        }),
        signal: przerwij,
      })
      return { res, dane: (await res.json().catch(() => null)) as Odpowiedz }
    }
    let wynik: Awaited<ReturnType<typeof zapytaj>>
    try {
      wynik = await zapytaj(Boolean(o.schemat))
      if (o.schemat && odrzuconyKsztalt(wynik.res.status, wynik.dane)) {
        console.error(`[asystent] ${model}: serwer nie przyjął wymuszonego kształtu (${wynik.res.status})`)
        wynik = await zapytaj(false)
      }
    } catch {
      ostatni = new BladAsystenta('siec', przerwij.aborted ? `Cloudflare (${model}) nie odpowiedział w ${limit / 1000} s` : 'Nie udało się połączyć z Cloudflare')
      console.error('[asystent]', ostatni.message)
      continue
    }
    const { res, dane } = wynik
    if (res.ok) {
      const tekst = trescOdpowiedzi(dane?.choices?.[0]?.message, Boolean(o.schemat))
      const zlePola = Boolean(tekst && o.schemat && o.sprawdz && !o.sprawdz(JSON.parse(tekst)))
      if (tekst && !zlePola) return { tekst: bezDlugichMyslnikow(tekst), model, ...(dane?.usage && { tokeny: { wejscie: dane.usage.prompt_tokens ?? 0, wyjscie: dane.usage.completion_tokens ?? 0 } }) }
      ostatni = new BladAsystenta('format', `${model}: ${zlePola ? 'JSON z innymi polami, niż prosiliśmy' : 'odpowiedź pusta albo nie w JSON'} (${ksztalt(dane)})`)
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
