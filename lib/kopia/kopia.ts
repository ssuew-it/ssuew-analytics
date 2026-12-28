import { dzisWarszawa } from '@/lib/czas'
import { BladDysku, folderNaDysku, zapiszPlikNaDysku, type RodzajBleduDysku } from '@/lib/dysk/google'
import { bazaAdmin, kopiaStanRef } from '@/lib/firebase/admin'
import { czytajStan } from '@/lib/skrzynka/dane'
import { naIso } from '@/lib/planer/trwanie'
import { BladSkrzynki, odswiezDostep } from '@/lib/skrzynka/google'
import { odszyfruj } from '@/lib/skrzynka/szyfr'
import { zbierzKopie } from './zbierz'

const DZIEN_MS = 86_400_000
/** Zadanie rusza codziennie, a kopię robi co tydzień - nieudaną ponawia następnego dnia. */
const CO_ILE_MS = 6.5 * DZIEN_MS
const FOLDER = 'DECK - kopie'

export interface StanKopii {
  /** Ostatnia udana. */
  kiedy: number | null
  link: string | null
  /** Folder z kopiami - można go przenieść na Dysku w dowolne miejsce. */
  folder: string | null
  /** Czemu nie powiodła się ostatnia próba; `null` - powiodła się. */
  blad: string | null
}

const KOMUNIKATY: Record<'brak-dysku' | RodzajBleduDysku, string> = {
  'brak-dysku': 'Dysk nie jest połączony - połącz go w Skrzynka → Ustawienia',
  'api-wylaczone': 'Włącz Google Drive API w projekcie deck-samorzad',
  'brak-zgody': 'Połącz Dysk ponownie w Ustawieniach Skrzynki',
  limit: 'Google chwilowo odmawia - spróbuj za kilka minut',
  'za-duzy': 'Kopia przekracza 4 MB i nie zmieści się w jednym pliku',
  google: 'Dysk nie odpowiedział - spróbuj ponownie',
}

export async function czytajStanKopii(): Promise<StanKopii> {
  const d = (await kopiaStanRef().get()).data()
  return {
    kiedy: typeof d?.kiedy === 'number' ? d.kiedy : null,
    link: typeof d?.link === 'string' ? d.link : null,
    folder: typeof d?.folder === 'string' ? d.folder : null,
    blad: typeof d?.blad === 'string' ? d.blad : null,
  }
}

export const nazwaKopii = (teraz: Date) => `deck-kopia-${naIso(dzisWarszawa(teraz))}.json`

async function wyslij(teraz: Date): Promise<{ link: string } | { blad: string }> {
  try {
    const stan = await czytajStan()
    if (!stan?.polaczona || !stan.dysk) return { blad: KOMUNIKATY['brak-dysku'] }
    const tresc = JSON.stringify(await zbierzKopie(bazaAdmin(), teraz))
    const dostep = await odswiezDostep(odszyfruj(stan.token))
    const zapisany = (await kopiaStanRef().get()).data()?.folderId
    const folder = await folderNaDysku(dostep, FOLDER, typeof zapisany === 'string' ? zapisany : null)
    // Przed wysłaniem pliku: gdy on się nie uda, następna próba nie założy drugiego folderu.
    await kopiaStanRef().set({ folderId: folder.id, folder: folder.link }, { merge: true })
    const { link } = await zapiszPlikNaDysku(dostep, nazwaKopii(teraz), tresc, folder.id)
    return { link }
  } catch (e) {
    console.error('[kopia]', e)
    if (e instanceof BladDysku) return { blad: KOMUNIKATY[e.rodzaj] }
    if (e instanceof BladSkrzynki && e.rodzaj === 'rozlaczona') return { blad: KOMUNIKATY['brak-zgody'] }
    return { blad: 'Nie udało się zebrać danych - spróbuj ponownie' }
  }
}

/** Kopia całości na Dysk kontakt@. Wynik, także zły, zostaje w bazie - stąd bierze go „Na dziś”. */
export async function zrobKopieCalosci(teraz: Date): Promise<StanKopii> {
  const w = await wyslij(teraz)
  await kopiaStanRef().set('link' in w ? { kiedy: teraz.getTime(), link: w.link, blad: null } : { blad: w.blad }, { merge: true })
  return czytajStanKopii()
}

export async function kopiaTygodniowa(teraz: Date): Promise<StanKopii | 'jeszcze-nie'> {
  const { kiedy } = await czytajStanKopii()
  return kiedy !== null && teraz.getTime() - kiedy < CO_ILE_MS ? 'jeszcze-nie' : zrobKopieCalosci(teraz)
}
