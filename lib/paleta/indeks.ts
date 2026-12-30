import type { Rola } from '@/lib/auth/role'
import { pobierzPlaner } from '@/lib/asystent/dane'
import { czytajKsiege } from '@/lib/dziennik/dane'
import { czytajZadania } from '@/lib/orbita/dane'
import { adresMiesiaca, biezacySemestr } from '@/lib/planer/semestry'
import { listaSpraw } from '@/lib/skrzynka/dane'
import { adresSprawy } from '@/lib/skrzynka/typy'
import type { WpisPalety } from './szukaj'

const dwie = (n: number) => String(n).padStart(2, '0')

export interface IndeksPalety {
  wpisy: WpisPalety[]
  /** Moduły, których nie dało się odczytać - inaczej „nic nie znaleziono” byłoby nieprawdą. */
  zawiodly: string[]
}

/** Treść do przeszukania. Zarząd dostaje wyłącznie wydarzenia z kalendarza. */
export async function indeksPalety(rola: Rola, teraz: Date): Promise<IndeksPalety> {
  const zawiodly: string[] = []
  const albo = (nazwa: string, p: Promise<WpisPalety[]>) =>
    p.catch((e) => {
      console.error(`[paleta] ${nazwa}:`, e)
      zawiodly.push(nazwa)
      return []
    })
  const planer = pobierzPlaner(biezacySemestr(teraz).id, 'board').then((p) => {
    if (!p.ok) throw new Error('brak odpowiedzi')
    return p.wydarzenia.map((w) => ({
      tytul: w.tytul,
      opis: `Sesja Operacyjna · ${dwie(w.dzien)}.${dwie(w.miesiac)}.${w.rok}`,
      link: adresMiesiaca({ m: w.miesiac, y: w.rok }),
    }))
  })
  const zrodla = [albo('Sesja Operacyjna', planer)]
  if (rola === 'owner') {
    zrodla.push(
      albo('Orbita', czytajZadania().then((z) => z.map((x) => ({ tytul: x.tytul, opis: x.zamkniete ? 'Orbita · zamknięte' : 'Orbita', link: '/orbita?widok=lista' })))),
      albo('Dziennik', czytajKsiege().then((k) => k.wpisy.map((x) => ({ tytul: x.tytul, opis: 'Dziennik Stratega', link: `/dziennik?dzial=${x.dzial}` })))),
      albo('Skrzynka', Promise.all((['do-odpowiedzi', 'w-toku', 'do-przejrzenia'] as const).map((s) => listaSpraw(s, null))).then((l) =>
        l.flatMap((s) => s.sprawy).map((x) => ({ tytul: x.temat, opis: ['Skrzynka', x.organizacja].filter(Boolean).join(' · '), link: adresSprawy(x.id) })))),
    )
  }
  return { wpisy: (await Promise.all(zrodla)).flat(), zawiodly }
}
