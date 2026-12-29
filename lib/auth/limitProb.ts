import { createHmac } from 'node:crypto'
import { bazaAdmin, probyKoduRef } from '@/lib/firebase/admin'

export const LIMIT_PROB = 20
export const OKNO_MS = 15 * 60 * 1000

/** Adres IP to dana osobowa, a do liczenia wystarcza jego skrót. */
function ref(ip: string, rodzaj = '') {
  const skrot = createHmac('sha256', process.env.DECK_SESSION_SECRET ?? '').update(rodzaj + ip).digest('hex')
  return probyKoduRef(skrot.slice(0, 32))
}

/**
 * Zmienia licznik prób w bieżącym oknie i zwraca jego stan po zmianie.
 * Transakcja, bo zgadywanie maszyną idzie wieloma żądaniami naraz.
 */
async function zmienLicznik(ip: string, teraz: number, zmiana: 1 | -1, rodzaj?: string): Promise<number> {
  const dokument = ref(ip, rodzaj)
  return bazaAdmin().runTransaction(async (t) => {
    const d = (await t.get(dokument)).data()
    const trwa = typeof d?.od === 'number' && teraz - d.od < OKNO_MS
    const od = trwa ? (d.od as number) : teraz
    const ile = Math.max(0, (trwa ? Number(d?.ile) || 0 : 0) + zmiana)
    t.set(dokument, { od, ile })
    return ile
  })
}

/**
 * Liczy próbę przed sprawdzeniem kodu. `false` = za dużo prób z tego adresu.
 * `rodzaj` rozdziela liczniki: zgłoszenia z formularza nie zużywają prób kodu.
 * Awaria licznika przepuszcza: ma utrudniać zgadywanie, nie zamykać zarządowi drzwi.
 */
export async function policzProbe(ip: string, teraz = Date.now(), { limit = LIMIT_PROB, rodzaj = '' } = {}): Promise<boolean> {
  try {
    return (await zmienLicznik(ip, teraz, 1, rodzaj)) <= limit
  } catch (e) {
    console.error('[kod] licznik prób:', e)
    return true
  }
}

/** Udane wejście nie zużywa limitu - cały zarząd bywa w jednej sieci uczelni. */
export async function oddajProbe(ip: string, teraz = Date.now()): Promise<void> {
  try {
    await zmienLicznik(ip, teraz, -1)
  } catch (e) {
    console.error('[kod] licznik prób:', e)
  }
}
