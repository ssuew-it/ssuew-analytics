import { dniMiedzy, zIso, type Data } from '@/lib/planer/trwanie'
import { dobraData } from './daty'
import type { SprawaIt } from './model'
import { bezpiecznyLink } from './uslugi'

export const RODZAJE_DOSTEPU = { konto: 'Konto', domena: 'Domena', usluga: 'Usługa', klucz: 'Klucz lub token' } as const
export type RodzajDostepu = keyof typeof RODZAJE_DOSTEPU

export interface Dostep {
  id: string
  nazwa: string
  rodzaj: RodzajDostepu
  url: string | null
  osoby: string[]
  /** RRRR-MM-DD albo `null`, gdy nie wygasa. */
  wygasa: string | null
  uwagi: string
}

const DNI_PRZYPOMNIENIA = 30
const DNI_PILNE = 7

export function naDostep(x: unknown): Omit<Dostep, 'id'> | null {
  if (!x || typeof x !== 'object') return null
  const { nazwa, rodzaj, url = null, osoby: kto = [], wygasa = null, uwagi = '' } = x as Record<string, unknown>
  if (typeof nazwa !== 'string' || !nazwa.trim() || typeof uwagi !== 'string') return null
  if (typeof rodzaj !== 'string' || !Object.hasOwn(RODZAJE_DOSTEPU, rodzaj)) return null
  if (!Array.isArray(kto) || kto.some((o) => typeof o !== 'string')) return null
  if (wygasa !== null && (typeof wygasa !== 'string' || !dobraData(wygasa))) return null
  const link = typeof url === 'string' && url.trim() ? bezpiecznyLink(url) : null
  if (url !== null && url !== '' && !link) return null
  return {
    nazwa: nazwa.trim().slice(0, 80), rodzaj: rodzaj as RodzajDostepu, url: link, wygasa, uwagi: uwagi.trim().slice(0, 300),
    osoby: [...new Set((kto as string[]).map((o) => o.trim().slice(0, 80)).filter(Boolean))].slice(0, 30),
  }
}

export const osoby = (lista: Dostep[]) => [...new Set(lista.flatMap((d) => d.osoby))].sort((a, b) => a.localeCompare(b, 'pl'))

export const polska = (iso: string) => iso.split('-').reverse().join('.')

export function sprawyDostepow(lista: Dostep[], dzis: Data): SprawaIt[] {
  return lista.flatMap((d): SprawaIt[] => {
    const koniec = d.wygasa ? zIso(d.wygasa) : null
    if (!koniec) return []
    const za = dniMiedzy(dzis, koniec) - 1
    if (za > DNI_PRZYPOMNIENIA) return []
    return [{
      id: `dostep:${d.id}:${d.wygasa}`,
      pilnosc: za <= DNI_PILNE ? 'pilne' : 'wkrotce',
      tytul: `${za < 0 ? 'Wygasło' : 'Kończy się'}: ${d.nazwa}`,
      szczegol: za < 0 ? `od ${polska(d.wygasa!)}` : za === 0 ? 'dzisiaj' : za === 1 ? 'jutro' : `za ${za} dni`,
      url: '/it/dostepy',
    }]
  })
}
