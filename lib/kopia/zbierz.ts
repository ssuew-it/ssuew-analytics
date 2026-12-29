import type { Firestore } from 'firebase-admin/firestore'
import { gasListSwieza } from '@/lib/gas/client'
import { isConfigured } from '@/lib/gas/config'
import { TABELE, type Tabela } from '@/lib/gas/schema'

/**
 * Tylko to, czego nie da się odtworzyć skądinąd. Poza kopią świadomie zostają:
 * token Google, klucze powiadomień i kody dostępu (sekrety w zwykłym pliku),
 * sprawy i kontakty Skrzynki (są w Gmailu, a kopia przetrwałaby ich retencję),
 * zgłoszenia problemów (`zgloszeniaIt`, mają kontakt i znikają po zamknięciu),
 * rozmowy z asystentem, obecność i liczniki.
 */
const KOLEKCJE = [
  'ustawienia', 'dziennik', 'dziennikKadencje', 'dziennikWpisy', 'orbitaZadania',
  'asystentNotatki', 'strony', 'sprawozdania', 'skrzynkaOrganizacje', 'zespolIt',
] as const
const POJEDYNCZE = ['skrzynka/ustawienia'] as const
const W_SEMESTRZE = ['wydarzenia', 'propozycje', 'komentarze'] as const
const ZAKLADKI = TABELE.filter((t): t is Exclude<Tabela, 'kody'> => t !== 'kody')

export const FORMAT_KOPII = 1

export interface Kopia {
  format: number
  /** ISO, UTC. */
  utworzono: string
  /** Ścieżka dokumentu Firestore → jego treść. */
  dokumenty: Record<string, Record<string, unknown>>
  arkusz: Record<string, unknown[]>
}

/** Cokolwiek się nie odczyta, cała kopia się nie udaje - niepełna dawałaby fałszywy spokój. */
export async function zbierzKopie(db: Firestore, teraz: Date): Promise<Kopia> {
  if (!isConfigured) throw new Error('Arkusz nie jest podłączony (GAS_URL, GAS_TOKEN)')
  const dokumenty: Kopia['dokumenty'] = {}
  const kolekcja = async (sciezka: string) => {
    for (const d of (await db.collection(sciezka).get()).docs) dokumenty[`${sciezka}/${d.id}`] = d.data()
  }
  const pojedynczy = async (sciezka: string) => {
    const dane = (await db.doc(sciezka).get()).data()
    if (dane) dokumenty[sciezka] = dane
  }
  // `listDocuments` zwraca też semestry bez własnej treści, z samymi wydarzeniami.
  const semestry = await db.collection('semestry').listDocuments()
  const [arkusz] = await Promise.all([
    Promise.all(ZAKLADKI.map(async (t) => [t, await gasListSwieza(t)] as const)),
    ...KOLEKCJE.map(kolekcja),
    kolekcja('semestry'),
    ...semestry.flatMap((s) => W_SEMESTRZE.map((k) => kolekcja(`semestry/${s.id}/${k}`))),
    ...POJEDYNCZE.map(pojedynczy),
  ])
  return { format: FORMAT_KOPII, utworzono: teraz.toISOString(), dokumenty, arkusz: Object.fromEntries(arkusz) }
}
