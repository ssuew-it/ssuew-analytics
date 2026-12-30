import { randomUUID } from 'node:crypto'
import { FieldValue } from 'firebase-admin/firestore'
import { zespolItRef } from '@/lib/firebase/admin'
import { czytajUstawieniaNaDzis } from '@/lib/nadzis/dane'
import { wyslijNaTelefony } from '@/lib/nadzis/telefon'
import type { RepoIt } from './model'
import { powiadomienieOPr, zlozPr } from './prTablica'
import { naZadania } from './zespolDane'

/**
 * Przenosi stan PR-ów na tablicę i mówi telefonowi o nowych. Woła to budzik co
 * kwadrans i każde wejście na ekran IT; transakcja pilnuje, żeby dwa naraz nie
 * założyły karty ani nie wysłały powiadomienia podwójnie.
 */
export async function dopilnujPr(repozytoria: RepoIt[], teraz: number): Promise<void> {
  const ref = zespolItRef('pr')
  const tablica = zespolItRef('zadania')
  const nowe = await ref.firestore.runTransaction(async (t) => {
    const znane: unknown = (await t.get(ref)).data()?.znane
    const zadania = naZadania((await t.get(tablica)).data() ?? {})
    const stare = Array.isArray(znane) ? (znane as string[]) : null
    const w = zlozPr(stare, repozytoria, zadania, teraz, randomUUID)
    if (w.zapisz.length || w.usun.length) {
      t.set(tablica, {
        ...Object.fromEntries(w.zapisz.map(({ id, ...z }) => [id, z])),
        ...Object.fromEntries(w.usun.map((id) => [id, FieldValue.delete()])),
      }, { merge: true })
    }
    if (!stare || stare.join() !== w.znane.join()) t.set(ref, { znane: w.znane })
    return w.nowe
  })
  if (!nowe.length || !(await czytajUstawieniaNaDzis()).pr) return
  await wyslijNaTelefony(powiadomienieOPr(nowe))
}
