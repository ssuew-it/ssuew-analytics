import { zespolItRef } from '@/lib/firebase/admin'
import { czytajUstawieniaNaDzis } from '@/lib/nadzis/dane'
import { wyslijNaTelefony } from '@/lib/nadzis/telefon'
import { czytajAwarie } from '@/lib/status/dane'
import { zlozAlarm, type StanAlarmu } from './alarm'

const PRZERWA_MS = 20_000

/** Trasa jest publiczna, więc zajęcie kolejki ogranicza zapytania do GitHuba. */
async function zajmij(teraz: number): Promise<boolean> {
  const ref = zespolItRef('alarm')
  return ref.firestore.runTransaction(async (t) => {
    const kiedy = (await t.get(ref)).data()?.kiedy
    if (typeof kiedy === 'number' && teraz - kiedy < PRZERWA_MS) return false
    t.set(ref, { kiedy: teraz }, { merge: true })
    return true
  })
}

const naStan = (d: unknown): StanAlarmu | null => {
  const s = d as Partial<StanAlarmu> | undefined
  return Array.isArray(s?.otwarte) && typeof s?.ostatni === 'number' ? { otwarte: s.otwarte, ostatni: s.ostatni } : null
}

/** Porównuje awarie z GitHuba z tym, co telefon już wie, i wysyła różnicę. */
export async function sprawdzAlarm(teraz: number): Promise<'za-czesto' | 'cisza' | 'wyslane' | 'blad'> {
  if (!(await zajmij(teraz))) return 'za-czesto'
  const [awarie, ustawienia] = await Promise.all([czytajAwarie(), czytajUstawieniaNaDzis()])
  const ref = zespolItRef('alarm')
  const { przed, powiadomienia } = await ref.firestore.runTransaction(async (t) => {
    const przed = naStan((await t.get(ref)).data())
    const wynik = zlozAlarm(przed, awarie)
    t.set(ref, wynik.stan, { merge: true })
    return { przed, powiadomienia: wynik.powiadomienia }
  })
  // Stan zapisuje się także przy wyłączonym alarmie, żeby włączenie nie wysłało zaległości.
  if (!ustawienia.alarm || !powiadomienia.length) return 'cisza'
  let wyslane = 0
  let nieudane = 0
  for (const p of powiadomienia) {
    const w = await wyslijNaTelefony(p).catch((e) => {
      console.error('[alarm] wysyłka:', e)
      return { wyslane: 0, nieudane: 1 }
    })
    wyslane += w.wyslane
    nieudane += w.nieudane
  }
  if (wyslane || !nieudane) return wyslane ? 'wyslane' : 'cisza'
  // Nic nie doszło: następny obieg strażnika spróbuje jeszcze raz.
  await ref.set(przed ?? { otwarte: [], ostatni: Math.max(0, ...awarie.map((a) => a.nr)) }, { merge: true })
  return 'blad'
}
