import { cache } from 'react'
import { zespolItRef } from '@/lib/firebase/admin'
import { czytajRepozytoria } from './dane'
import { dobraData } from './daty'
import type { KartaProjektu, LinkIt, RepoIt } from './model'
import { NAZWY_USLUG, bezpiecznyLink, rozpoznaj } from './uslugi'

const DLUGOSC = 80
const MAKS_LINKOW = 12

/** `null` - któryś adres jest zły. Link bez nazwy dostaje nazwę usługi. */
function naLinki(x: unknown): LinkIt[] | null {
  if (!Array.isArray(x) || x.length > MAKS_LINKOW) return null
  const wynik = x.map((l: { nazwa?: unknown; url?: unknown } | null): LinkIt | null => {
    const url = typeof l?.url === 'string' ? bezpiecznyLink(l.url) : null
    if (!url) return null
    const nazwa = typeof l?.nazwa === 'string' ? l.nazwa.trim().slice(0, 40) : ''
    return { nazwa: nazwa || NAZWY_USLUG[rozpoznaj(url)], url }
  })
  return wynik.every((l) => l !== null) ? wynik : null
}

/** Karta z formularza albo z bazy; `null` - nie do użycia. */
export function naKarte(d: unknown): KartaProjektu | null {
  if (!d || typeof d !== 'object') return null
  const { opiekun = '', zastepca = '', przeglad = null, linki = [] } = d as Record<string, unknown>
  if (typeof opiekun !== 'string' || typeof zastepca !== 'string') return null
  if (przeglad !== null && (typeof przeglad !== 'string' || !dobraData(przeglad))) return null
  const dobre = naLinki(linki)
  if (!dobre) return null
  return { opiekun: opiekun.trim().slice(0, DLUGOSC), zastepca: zastepca.trim().slice(0, DLUGOSC), przeglad, linki: dobre }
}

/** Repozytoria z GitHuba z dołożonymi kartami. Bez kart ekran dalej ma sens, więc ich awaria go nie gasi. */
export const czytajItZKartami = cache(async (): Promise<RepoIt[]> => {
  const [repozytoria, karty] = await Promise.all([
    czytajRepozytoria(),
    zespolItRef('karty').get().then((d) => d.data() ?? {}).catch((e): Record<string, unknown> => {
      console.error('[it] karty:', e)
      return {}
    }),
  ])
  return repozytoria.map((r) => {
    const karta = naKarte(karty[r.nazwa])
    return karta ? { ...r, karta } : r
  })
})

export async function zapiszKarte(repo: string, karta: KartaProjektu): Promise<void> {
  await zespolItRef('karty').set({ [repo]: karta }, { merge: true })
}
