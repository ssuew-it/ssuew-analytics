import webpush from 'web-push'
import { nasz } from '@/lib/skrzynka/synchronizacja'
import { kluczePowiadomien, urzadzenia, usunUrzadzenie } from './dane'
import type { TrescPowiadomienia } from './tresc'

/** Po tym czasie usługa odrzuca niedostarczone powiadomienie - wczorajsza lista nie ma sensu. */
const WAZNE_SEKUND = 12 * 3600
const LIMIT_MS = 10_000

/** Wysyła na wszystkie urządzenia. Wypisane (404, 410) usuwa; reszta błędów trafia do logów. */
export async function wyslijNaTelefony(t: TrescPowiadomienia): Promise<{ wyslane: number; nieudane: number }> {
  const lista = await urzadzenia()
  if (!lista.length) return { wyslane: 0, nieudane: 0 }
  const k = await kluczePowiadomien()
  const wyniki = await Promise.all(
    lista.map(async (u) => {
      try {
        await webpush.sendNotification(u.subskrypcja, JSON.stringify(t), {
          vapidDetails: { subject: `mailto:${nasz()}`, publicKey: k.publiczny, privateKey: k.prywatny },
          TTL: WAZNE_SEKUND,
          timeout: LIMIT_MS,
        })
        return true
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode
        if (status === 404 || status === 410) await usunUrzadzenie(u.id).catch(() => {})
        else console.error('[na dziś] powiadomienie:', u.nazwa, status ?? e)
        return false
      }
    }),
  )
  const wyslane = wyniki.filter(Boolean).length
  return { wyslane, nieudane: wyniki.length - wyslane }
}
