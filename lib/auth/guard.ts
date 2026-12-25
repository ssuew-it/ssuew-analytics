import type { NextRequest } from 'next/server'
import { zweryfikujToken } from './verify'
import { odczytajSesjeKodu } from './session'
import { rolaDla, type Rola } from './role'
import { normalizujKod } from './kody'
import { gasList } from '@/lib/gas/client'
import { isConfigured } from '@/lib/gas/config'

export interface Pytajacy {
  /** Identyfikator konta Firebase albo `kod:<KOD>` przy wejściu na kod. */
  uid: string
  /** Adres e-mail przy koncie z hasłem; etykieta kodu przy wejściu na kod. */
  email: string
  rola: Rola
}

/** Podpis, gdy arkusz nie odpowiada. Nigdy sam kod - on otwiera drzwi. */
const BEZ_ETYKIETY = 'Zarząd'

/**
 * Bilet żyje 30 dni, więc sam podpis nie wystarcza: wyłączenie kodu w arkuszu
 * ma kończyć sesję. Lista jest cache'owana na 5 minut i tyle trwa opóźnienie.
 * Pusta kolumna `urzadzenie` nie wyrzuca - to odpięcie, nie odebranie dostępu.
 *
 * Awaria arkusza przepuszcza, inaczej każda czkawka Google wylogowywałaby zarząd.
 * Zwraca podpis osoby albo `null`, gdy kod już nie obowiązuje.
 */
async function podpisDlaKodu(sesja: { kod: string; urzadzenie: string }): Promise<string | null> {
  if (!isConfigured) return BEZ_ETYKIETY
  try {
    const kod = (await gasList('kody')).find((k) => normalizujKod(k.kod) === normalizujKod(sesja.kod))
    if (!kod?.aktywny || (kod.urzadzenie && kod.urzadzenie !== sesja.urzadzenie)) return null
    return kod.etykieta.trim() || BEZ_ETYKIETY
  } catch (e) {
    console.error('[kod] lista kodów:', e)
    return BEZ_ETYKIETY
  }
}

/**
 * Dwie drogi wejścia, jeden wynik. Konto z hasłem daje rolę z listy adresów;
 * kod daje zawsze `board`, bo pełne uprawnienia wymagają hasła.
 *
 * Prawdziwa weryfikacja: podpis, wystawca, odbiorca, termin ważności.
 * Middleware sprawdza jedynie obecność ciasteczka - bezpieczeństwo mieszka tutaj.
 *
 * Działa na samych wartościach ciasteczek, więc służy i trasom API (`ktoPyta`),
 * i stronom serwerowym (`ktoNaStronie`). Gdy strona sprawdzała tylko hasło,
 * osoba na kodzie krążyła między kokpitem a logowaniem.
 */
export async function ktoZCiasteczek(token?: string, bilet?: string): Promise<Pytajacy | null> {
  if (token) {
    const tozsamosc = await zweryfikujToken(token)
    const rola = tozsamosc ? rolaDla(tozsamosc.email) : null
    if (tozsamosc && rola) return { uid: tozsamosc.uid, email: tozsamosc.email, rola }
  }

  if (bilet) {
    const sesja = await odczytajSesjeKodu(bilet)
    const podpis = sesja ? await podpisDlaKodu(sesja) : null
    if (sesja && podpis) return { uid: `kod:${sesja.kod}`, email: podpis, rola: sesja.rola }
  }

  return null
}

export async function ktoPyta(req: NextRequest): Promise<Pytajacy | null> {
  return ktoZCiasteczek(req.cookies.get('deck_session')?.value, req.cookies.get('deck_kod')?.value)
}
