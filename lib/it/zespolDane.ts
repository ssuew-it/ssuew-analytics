import { cache } from 'react'
import { FieldValue } from 'firebase-admin/firestore'
import { dzisWarszawa } from '@/lib/czas'
import { bazaAdmin, zespolItRef, zgloszeniaItRef } from '@/lib/firebase/admin'
import { naDostep, sprawyDostepow, type Dostep } from './dostepy'
import type { SprawaIt } from './model'
import { MAKS_ZADAN, naZadanie, przedawnione, sprawyZadan, type ZadanieIt } from './zadania'
import { naZgloszenie, sprawyZgloszen, type Zgloszenie } from './zgloszenia'

/** Więcej otwartych zgłoszeń naraz to już spam, nie praca. */
export const MAKS_ZGLOSZEN = 200

export async function czytajDostepy(): Promise<Dostep[]> {
  const dane = (await zespolItRef('dostepy').get()).data() ?? {}
  return Object.entries(dane)
    .flatMap(([id, x]) => {
      const d = naDostep(x)
      return d ? [{ id, ...d }] : []
    })
    .sort((a, b) => (a.wygasa ?? '9').localeCompare(b.wygasa ?? '9') || a.nazwa.localeCompare(b.nazwa, 'pl'))
}

export const zapiszDostep = ({ id, ...d }: Dostep) => zespolItRef('dostepy').set({ [id]: d }, { merge: true })
export const usunDostep = (id: string) => zespolItRef('dostepy').set({ [id]: FieldValue.delete() }, { merge: true })

export const naZadania = (dane: Record<string, unknown>): ZadanieIt[] =>
  Object.entries(dane).flatMap(([id, x]) => {
    const z = naZadanie(x)
    return z ? [{ id, ...z, zmiana: Number((x as { zmiana?: unknown }).zmiana) || 0 }] : []
  })

/** Jedno wejście na ekran pyta o tablicę dwa razy (tablica i przyciski „Przypnij”). */
export const czytajZadania = cache(async (): Promise<ZadanieIt[]> => naZadania((await zespolItRef('zadania').get()).data() ?? {}))

/** `false` - tablica pełna. Przy okazji usuwa dawno skończone. */
export const zapiszZadanie = ({ id, ...z }: ZadanieIt): Promise<boolean> =>
  bazaAdmin().runTransaction(async (t) => {
    const ref = zespolItRef('zadania')
    const lista = naZadania((await t.get(ref)).data() ?? {})
    const zbedne = lista.filter((x) => x.id !== id && przedawnione(x, z.zmiana))
    if (!lista.some((x) => x.id === id) && lista.length - zbedne.length >= MAKS_ZADAN) return false
    t.set(ref, { ...Object.fromEntries(zbedne.map((x) => [x.id, FieldValue.delete()])), [id]: z }, { merge: true })
    return true
  })
export const usunZadanie = (id: string) => zespolItRef('zadania').set({ [id]: FieldValue.delete() }, { merge: true })

export async function czytajZgloszenia(): Promise<Zgloszenie[]> {
  const q = await zgloszeniaItRef().orderBy('kiedy', 'desc').limit(MAKS_ZGLOSZEN).get()
  return q.docs.flatMap((x) => {
    const z = naZgloszenie(x.data())
    return z ? [{ id: x.id, ...z, kiedy: Number(x.data().kiedy) || 0 }] : []
  })
}

/** `false` - skrzynka zgłoszeń pełna. */
export async function dodajZgloszenie(z: Omit<Zgloszenie, 'id' | 'kiedy'>, teraz: number): Promise<boolean> {
  if ((await zgloszeniaItRef().count().get()).data().count >= MAKS_ZGLOSZEN) return false
  await zgloszeniaItRef().add({ ...z, kiedy: teraz })
  return true
}

/** Zamknięcie usuwa zgłoszenie razem z kontaktem - nie trzymamy danych, których już nie potrzebujemy. */
export const usunZgloszenie = (id: string) => zgloszeniaItRef().doc(id).delete()

/** Sprawy, które nie pochodzą z GitHuba. */
export async function sprawyZespolu(teraz: Date): Promise<SprawaIt[]> {
  const [dostepy, zgloszenia, zadania] = await Promise.all([czytajDostepy(), czytajZgloszenia(), czytajZadania()])
  const dzis = dzisWarszawa(teraz)
  return [...sprawyZgloszen(zgloszenia), ...sprawyZadan(zadania, dzis), ...sprawyDostepow(dostepy, dzis)]
}

const ADRES = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/
/** `null` - któryś adres jest zły. Pusta lista wyłącza odprawę. */
export function naAdresy(x: unknown): string[] | null {
  if (!Array.isArray(x) || x.length > 20 || x.some((a) => typeof a !== 'string' || a.length > 200 || !ADRES.test(a.trim()))) return null
  return [...new Set((x as string[]).map((a) => a.trim().toLowerCase()))]
}

export async function czytajAdresyOdprawy(): Promise<string[]> {
  return naAdresy((await zespolItRef('odprawa').get()).data()?.adresy) ?? []
}
export const zapiszAdresyOdprawy = (adresy: string[]) => zespolItRef('odprawa').set({ adresy }, { merge: true })

/** Zajmuje dzień przed wysyłką, żeby powtórzony cron nie wysłał odprawy drugi raz. */
export const zajmijOdprawe = (dzien: string) =>
  bazaAdmin().runTransaction(async (t) => {
    const ref = zespolItRef('odprawa')
    if ((await t.get(ref)).data()?.wyslano === dzien) return false
    t.set(ref, { wyslano: dzien }, { merge: true })
    return true
  })
export const zwolnijOdprawe = () => zespolItRef('odprawa').set({ wyslano: null }, { merge: true })
