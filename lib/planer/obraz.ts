import { komentarzeRef, semestrRef, ustawieniaRef, wydarzeniaRef } from '@/lib/firebase/admin'
import { naWydarzenie } from './mapowanie'
import { naSklad, naStanSesji, type StanSesjiWspolnej } from './stan'
import type { Komentarz } from './komentarze'
import type { Wydarzenie } from './typy'

/** Wszystko, czego Planer potrzebuje na start - dla osób bez konta Firebase. */
export interface ObrazPlanera {
  wydarzenia: Wydarzenie[]
  sesja: StanSesjiWspolnej
  sklad: string[]
}

/**
 * Odczyt przez Admin SDK omija reguły Firestore. Wołać wyłącznie po sprawdzeniu,
 * kto pyta (trasa API, strona serwerowa).
 */
export async function stanSesji(semestrId: string): Promise<StanSesjiWspolnej> {
  const zrzut = await semestrRef(semestrId).get()
  return naStanSesji(zrzut.data())
}

/** Osobno od obrazu: w sesji obraz leci co 15 sekund, a rozmowy są potrzebne rzadziej. */
export async function komentarzeSemestru(semestrId: string): Promise<Komentarz[]> {
  const zrzut = await komentarzeRef(semestrId).get()
  return zrzut.docs.map((d) => ({ ...d.data(), id: d.id }) as Komentarz)
}

export async function obrazPlanera(semestrId: string): Promise<ObrazPlanera> {
  const [wydarzenia, sesja, sklad] = await Promise.all([
    wydarzeniaRef(semestrId).get().then((z) => z.docs.map((d) => naWydarzenie(d.id, d.data()))),
    stanSesji(semestrId),
    ustawieniaRef('sklad').get().then((z) => naSklad(z.data())),
  ])
  return { wydarzenia, sesja, sklad }
}
