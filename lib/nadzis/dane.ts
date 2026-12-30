import { createHash } from 'node:crypto'
import webpush from 'web-push'
import { naDzisRef, urzadzeniaRef } from '@/lib/firebase/admin'
import { odszyfruj, zaszyfruj } from '@/lib/skrzynka/szyfr'
import { nowaDecyzja, zbieramDecyzje, type Akcja, type Decyzja } from './decyzje'
import { kolejnaSeria } from './seria'
import type { Subskrypcja, UstawieniaNaDzis } from './ustawienia'

const naDecyzje = (x: unknown): Decyzja[] =>
  Array.isArray(x) ? x.filter((d): d is Decyzja => typeof d?.id === 'string' && typeof d?.kiedy === 'number') : []

export async function czytajDecyzje(): Promise<Decyzja[]> {
  return naDecyzje((await naDzisRef('decyzje').get()).data()?.lista)
}

/** Transakcja, bo dwa szybkie kliknięcia nadpisałyby się nawzajem. */
export async function zapiszDecyzje(id: string, akcja: Akcja, dni: number, teraz: number): Promise<void> {
  const ref = naDzisRef('decyzje')
  await ref.firestore.runTransaction(async (t) => {
    const stare = naDecyzje((await t.get(ref)).data()?.lista)
    t.set(ref, { lista: zbieramDecyzje(stare, id, nowaDecyzja(id, akcja, dni, teraz), teraz) })
  })
}

/** Dolicza czysty dzień; w transakcji, bo telefon i komputer mogą opróżnić listę naraz. */
export async function zapiszCzystyDzien(dzis: string): Promise<number> {
  const ref = naDzisRef('seria')
  return ref.firestore.runTransaction(async (t) => {
    const d = (await t.get(ref)).data()
    const stara = typeof d?.dzien === 'string' && typeof d?.ile === 'number' ? { dzien: d.dzien, ile: d.ile } : null
    const nowa = kolejnaSeria(stara, dzis)
    if (nowa !== stara) t.set(ref, nowa)
    return nowa.ile
  })
}

export async function czytajUstawieniaNaDzis(): Promise<UstawieniaNaDzis> {
  const d = (await naDzisRef('ustawienia').get()).data()
  return { mail: d?.mail === true, adres: typeof d?.adres === 'string' ? d.adres : '', alarm: d?.alarm !== false, pr: d?.pr !== false }
}

export async function zapiszUstawieniaNaDzis(u: UstawieniaNaDzis): Promise<void> {
  await naDzisRef('ustawienia').set(u)
}

/**
 * Klucze VAPID, którymi podpisujemy powiadomienia. Powstają raz, przy
 * pierwszym użyciu, i leżą zaszyfrowane jak token skrzynki - dzięki temu nie
 * trzeba ich wklejać do zmiennych Vercela. Nowe klucze unieważniłyby
 * wszystkie urządzenia, więc istniejących nigdy nie nadpisujemy.
 */
export async function kluczePowiadomien(): Promise<{ publiczny: string; prywatny: string }> {
  const ref = naDzisRef('klucze')
  return ref.firestore.runTransaction(async (t) => {
    const d = (await t.get(ref)).data()
    if (typeof d?.publiczny === 'string' && typeof d?.prywatny === 'string') {
      return { publiczny: d.publiczny, prywatny: odszyfruj(d.prywatny) }
    }
    const k = webpush.generateVAPIDKeys()
    t.set(ref, { publiczny: k.publicKey, prywatny: zaszyfruj(k.privateKey) })
    return { publiczny: k.publicKey, prywatny: k.privateKey }
  })
}

export interface Urzadzenie {
  id: string
  nazwa: string
  dodane: number
  subskrypcja: Subskrypcja
}

export const idUrzadzenia = (endpoint: string) => createHash('sha256').update(endpoint).digest('hex').slice(0, 40)

export async function urzadzenia(): Promise<Urzadzenie[]> {
  const z = await urzadzeniaRef().get()
  return z.docs.map((d) => ({ ...(d.data() as Omit<Urzadzenie, 'id'>), id: d.id })).sort((a, b) => a.dodane - b.dodane)
}

export async function dodajUrzadzenie(nazwa: string, subskrypcja: Subskrypcja, teraz: number): Promise<string> {
  const id = idUrzadzenia(subskrypcja.endpoint)
  await urzadzeniaRef().doc(id).set({ nazwa, subskrypcja, dodane: teraz })
  return id
}

export async function usunUrzadzenie(id: string): Promise<void> {
  await urzadzeniaRef().doc(id).delete()
}

/** Raz dziennie: Vercel może uruchomić cron dwa razy, a drugi mail byłby spamem. */
export async function zajmijDzien(dzien: string): Promise<boolean> {
  const ref = naDzisRef('wysylka')
  return ref.firestore.runTransaction(async (t) => {
    if ((await t.get(ref)).data()?.dzien === dzien) return false
    t.set(ref, { dzien })
    return true
  })
}

/** Nic nie wyszło - ponowne uruchomienie crona może spróbować jeszcze raz. */
export async function zwolnijDzien(): Promise<void> {
  await naDzisRef('wysylka').delete()
}
