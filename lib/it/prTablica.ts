import type { TrescPowiadomienia } from '@/lib/nadzis/tresc'
import { krotkaNazwa } from '@/lib/status/uslugi'
import { DOKUMENTACJA } from './dokumentacja'
import type { RepoIt } from './model'
import { MAKS_TYTULU, MAKS_ZADAN, type ZadanieIt } from './zadania'

export interface NowyPr {
  projekt: string
  tytul: string
  autor: string
}

/**
 * Tablica nadąża za GitHubem: nowy PR dostaje kartę, scalony przechodzi do gotowych.
 * `znane` to PR-y, które już obsłużyliśmy - dzięki nim karta usunięta albo cofnięta
 * ręcznie zostaje tak, jak zostawił ją człowiek. `null` - pierwsze uruchomienie.
 */
export function zlozPr(znane: string[] | null, repozytoria: RepoIt[], zadania: ZadanieIt[], teraz: number, noweId: () => string) {
  const bylo = new Set(znane)
  const zapisz: ZadanieIt[] = []
  const usun: string[] = []
  const nowe: NowyPr[] = []
  const terazZnane: string[] = []
  for (const r of repozytoria) {
    for (const p of r.pr) {
      if (bylo.has(p.url)) {
        terazZnane.push(p.url)
        continue
      }
      if (p.stan === 'szkic') continue
      terazZnane.push(p.url)
      if (znane) nowe.push({ projekt: r.nazwa, tytul: p.tytul, autor: p.autor })
      if (zadania.some((z) => z.link === p.url) || zadania.length + zapisz.length >= MAKS_ZADAN) continue
      zapisz.push({ id: noweId(), tytul: p.tytul.slice(0, MAKS_TYTULU), projekt: Object.hasOwn(DOKUMENTACJA, r.nazwa) ? r.nazwa : null, kto: p.autor.slice(0, 80), termin: null, link: p.url, stan: 'robie', przypiete: false, zmiana: teraz })
    }
    for (const p of r.zamkniete ?? []) {
      if (!bylo.has(p.url)) continue
      for (const z of zadania.filter((x) => x.link === p.url && x.stan !== 'gotowe')) {
        if (p.scalony) zapisz.push({ ...z, stan: 'gotowe', zmiana: teraz })
        else if (z.tytul === p.tytul.slice(0, MAKS_TYTULU) && !z.termin) usun.push(z.id)
      }
    }
  }
  return { znane: terazZnane, zapisz, usun, nowe }
}

export function powiadomienieOPr(nowe: NowyPr[]): TrescPowiadomienia {
  const wspolne = { link: '/it', ile: 0, tag: 'pr' }
  if (nowe.length === 1) return { ...wspolne, tytul: `Nowy PR: ${krotkaNazwa(nowe[0].projekt)}`, tresc: `${nowe[0].tytul} · ${nowe[0].autor}` }
  return { ...wspolne, tytul: `Nowe PR do sprawdzenia: ${nowe.length}`, tresc: nowe.slice(0, 4).map((n) => `${krotkaNazwa(n.projekt)}: ${n.tytul}`).join('\n') }
}
