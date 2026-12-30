import { DOKUMENTACJA } from './dokumentacja'
import { kolejkaIt, type RepoIt } from './model'
import { narzedziaProjektu, type Narzedzie } from './uslugi'

export type StanProjektu = 'awaria' | 'blad' | 'trwa' | 'ok' | 'brak'

export interface Planeta {
  nazwa: string
  opis: string
  stan: StanProjektu
  /** Ile rzeczy czeka w tym projekcie. */
  sprawy: number
  opiekun: string
  narzedzia: Narzedzie[]
}

export const OPISY_STANU: Record<StanProjektu, string> = {
  awaria: 'nie działa', blad: 'kontrole nie przechodzą', trwa: 'trwa wdrożenie', ok: 'działa', brak: 'bez kontroli',
}

/** Kolejność alfabetyczna: projekt ma zawsze to samo miejsce na niebie, choć lista z GitHuba się przestawia. */
export function konstelacja(repozytoria: RepoIt[], teraz: number): Planeta[] {
  const awarie = new Set(repozytoria.flatMap((r) => r.awarie).filter((a) => a.do === null).map((a) => a.projekt))
  return repozytoria
    .map((r) => ({
      nazwa: r.nazwa,
      opis: DOKUMENTACJA[r.nazwa]?.opis ?? '',
      stan: awarie.has(r.nazwa) ? ('awaria' as const) : (r.testy ?? ('brak' as const)),
      sprawy: kolejkaIt([{ ...r, awarie: [] }], teraz).length,
      opiekun: r.karta?.opiekun ?? '',
      narzedzia: narzedziaProjektu(r),
    }))
    .sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl'))
}
