import { zespolItRef } from '@/lib/firebase/admin'
import { naIso, przesunDate, zIso } from '@/lib/planer/trwanie'
import { czytajRepozytoria } from './dane'
import type { KartaProjektu, RepoIt } from './model'

const DLUGOSC = 80

/** Odrzuca też 31 lutego: po przejściu przez kalendarz data musi zostać ta sama. */
const dobraData = (s: string) => {
  const d = zIso(s)
  return d !== null && naIso(przesunDate(d, 0)) === s
}

/** Karta z formularza albo z bazy; `null` - nie do użycia. */
export function naKarte(d: unknown): KartaProjektu | null {
  if (!d || typeof d !== 'object') return null
  const { opiekun = '', zastepca = '', przeglad = null } = d as Record<string, unknown>
  if (typeof opiekun !== 'string' || typeof zastepca !== 'string') return null
  if (przeglad !== null && (typeof przeglad !== 'string' || !dobraData(przeglad))) return null
  return { opiekun: opiekun.trim().slice(0, DLUGOSC), zastepca: zastepca.trim().slice(0, DLUGOSC), przeglad }
}

/** Repozytoria z GitHuba z dołożonymi kartami. Bez kart ekran dalej ma sens, więc ich awaria go nie gasi. */
export async function czytajItZKartami(): Promise<RepoIt[]> {
  const [repozytoria, karty] = await Promise.all([
    czytajRepozytoria(),
    zespolItRef().get().then((d) => d.data() ?? {}).catch((e): Record<string, unknown> => {
      console.error('[it] karty:', e)
      return {}
    }),
  ])
  return repozytoria.map((r) => {
    const karta = naKarte(karty[r.nazwa])
    return karta ? { ...r, karta } : r
  })
}

export async function zapiszKarte(repo: string, karta: KartaProjektu): Promise<void> {
  await zespolItRef().set({ [repo]: karta }, { merge: true })
}
