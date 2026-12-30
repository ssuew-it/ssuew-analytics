export interface UstawieniaNaDzis {
  /** Poranny mail włączony. */
  mail: boolean
  adres: string
  /** Powiadomienie, gdy strona Samorządu padnie i gdy wróci. */
  alarm: boolean
  /** Powiadomienie o nowym PR do sprawdzenia. */
  pr: boolean
}

/** To, co przeglądarka oddaje po zgodzie na powiadomienia. */
export interface Subskrypcja {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

const EMAIL = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]{2,}$/
const BASE64URL = /^[\w-]{10,200}={0,2}$/

export function sprawdzUstawieniaNaDzis(x: unknown): UstawieniaNaDzis | string {
  if (typeof x !== 'object' || x === null) return 'Nieprawidłowe ustawienia'
  const { mail, adres, alarm, pr } = x as Record<string, unknown>
  if (typeof mail !== 'boolean' || typeof adres !== 'string' || typeof alarm !== 'boolean' || typeof pr !== 'boolean') return 'Nieprawidłowe ustawienia'
  const a = adres.trim()
  if (a.length > 200 || (a && !EMAIL.test(a))) return 'To nie wygląda na adres e-mail'
  if (mail && !a) return 'Podaj adres, na który ma przychodzić mail'
  return { mail, adres: a, alarm, pr }
}

export function sprawdzSubskrypcje(x: unknown): Subskrypcja | null {
  const s = x as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null
  const { endpoint, keys } = s ?? {}
  if (typeof endpoint !== 'string' || endpoint.length > 1000 || !URL.canParse(endpoint)) return null
  const u = new URL(endpoint)
  if (u.protocol !== 'https:' || !u.hostname.includes('.')) return null
  if (typeof keys?.p256dh !== 'string' || typeof keys.auth !== 'string' || !BASE64URL.test(keys.p256dh) || !BASE64URL.test(keys.auth)) return null
  return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } }
}
