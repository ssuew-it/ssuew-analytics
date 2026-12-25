'use client'
import type { Subskrypcja } from './ustawienia'

/** Czy ta przeglądarka pokaże powiadomienia: tak, dopiero po dodaniu do ekranu głównego (iPhone), wcale. */
export type Mozliwosc = 'tak' | 'dodaj-do-ekranu' | 'nie'

export function mozliwosc(): Mozliwosc {
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) return 'tak'
  // iPad przedstawia się jako Mac - poznajemy go po ekranie dotykowym.
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  const przypieta = window.matchMedia?.('(display-mode: standalone)').matches
  return ios && !przypieta ? 'dodaj-do-ekranu' : 'nie'
}

export function nazwaUrzadzenia(ua = navigator.userAgent): string {
  const system = ([[/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Android/, 'Android'], [/Windows/, 'Windows'], [/Macintosh/, 'Mac'], [/Linux/, 'Linux']] as const)
    .find(([r]) => r.test(ua))?.[1] ?? 'Urządzenie'
  const program = ([[/Edg\//, 'Edge'], [/Firefox\//, 'Firefox'], [/Chrome\//, 'Chrome']] as const).find(([r]) => r.test(ua))?.[1]
  return program && !system.startsWith('iP') ? `${system}, ${program}` : system
}

function naBajty(base64url: string): Uint8Array<ArrayBuffer> {
  const b = atob(base64url.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(b, (z) => z.charCodeAt(0))
}

const rejestracja = () => navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })

/** Ten sam skrót co na serwerze (`idUrzadzenia`) - po nim poznajemy na liście to urządzenie. */
async function idZAdresu(endpoint: string): Promise<string> {
  const skrot = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint))
  return [...new Uint8Array(skrot)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 40)
}

export async function toUrzadzenie(): Promise<string | null> {
  const s = await (await rejestracja()).pushManager.getSubscription()
  return s && Notification.permission === 'granted' ? idZAdresu(s.endpoint) : null
}

/** Prosi o zgodę i zapisuje przeglądarkę w usłudze powiadomień. Wołać wprost z kliknięcia - iPhone inaczej odmówi. */
export async function wlaczPowiadomienia(klucz: string): Promise<Subskrypcja> {
  if ((await Notification.requestPermission()) !== 'granted') {
    throw new Error('Powiadomienia są zablokowane - zezwól na nie w ustawieniach telefonu albo przeglądarki.')
  }
  await rejestracja()
  const { pushManager } = await navigator.serviceWorker.ready
  // Stara zgoda mogła powstać na innym kluczu - przeglądarka odrzuciłaby wtedy nową.
  await (await pushManager.getSubscription())?.unsubscribe()
  const s = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: naBajty(klucz) })
  return s.toJSON() as Subskrypcja
}

export async function wylaczPowiadomienia(): Promise<void> {
  await (await (await rejestracja()).pushManager.getSubscription())?.unsubscribe()
}
