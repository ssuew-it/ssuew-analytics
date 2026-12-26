import { czyFormularz } from './formularz'
import { htmlNaTekst, tekstNaHtml } from './html'
import { bezOgonkow } from './klasyfikacja'
import { domena } from './kontakty'
import { AUTOMATY, kierunki } from './statusy'
import type { JezykZwrotki, Sprawa, UstawieniaZwrotki, WatekZGmaila } from './typy'

/** Ten sam adres dostaje zwrotkę najwyżej raz na tyle dni. */
export const DNI_MIEDZY_ZWROTKAMI = 7
/** Starsza wiadomość (np. po długiej przerwie synchronizacji) nie dostaje spóźnionego „dotarło”. */
export const MAKS_WIEK_MS = 24 * 3_600_000
const NIE_CZLOWIEK = /(^|[._-])(no-?reply|mailer-daemon|postmaster|bounces?)([._+-].*)?@/i

export type OcenaZwrotki =
  | { wyslij: false; powod: string }
  | { wyslij: true; do: string; jezyk: JezykZwrotki; wariant: 'pelna' | 'krotka' }

const POLSKIE = /\b(dzien dobry|czesc|witam|prosze|prosba|pozdrawiam|dziekuje|czy|jest|sie|nie|dla|oraz|szanowni|studentow|w sprawie)\b/
const ANGIELSKIE = /\b(the|dear|hello|hi|please|regards|thank|thanks|would|could|you|your|is|are|have|with|for|about|student|exchange)\b/g

/** Język z tematu i początku treści; przy niepewności obie wersje. */
export function jezykWiadomosci(tekst: string): JezykZwrotki {
  if (/[ąćęłńśźż]/i.test(tekst) || POLSKIE.test(bezOgonkow(tekst))) return 'pl'
  return new Set(tekst.toLowerCase().match(ANGIELSKIE) ?? []).size >= 2 ? 'en' : 'oba'
}

/**
 * Czy nowa sprawa dostaje zwrotkę (brief §7.1). Wszystkie warunki naraz;
 * pierwszy niespełniony trafia do `powod`. Limit dzienny i 7 dni sprawdza
 * dopiero rezerwacja w bazie - tuż przed wysyłką.
 */
export function ocenZwrotke(
  w: WatekZGmaila,
  s: Pick<Sprawa, 'status' | 'kategoria'>,
  u: UstawieniaZwrotki,
  k: { nasz: string; prefiksy: string[]; teraz: number },
): OcenaZwrotki {
  const nie = (powod: string): OcenaZwrotki => ({ wyslij: false, powod })
  const wariant = u.warianty[s.kategoria] ?? 'brak'
  if (wariant === 'brak') return nie('kategoria bez zwrotki')
  if (s.status !== 'do-odpowiedzi') return nie('sprawa nie czeka na odpowiedź')
  const nasz = k.nasz.toLowerCase()
  if (kierunki(w.wiadomosci, nasz, k.prefiksy).includes('my')) return nie('w wątku jest już nasza wiadomość')
  const m = w.wiadomosci[0]
  if (k.teraz - m.kiedy > MAKS_WIEK_MS) return nie('wiadomość starsza niż dobę')
  const formularz = czyFormularz(m, k.prefiksy, nasz)
  const odbiorca = formularz ? m.odpowiedzDo : (m.odpowiedzDo ?? m.od)
  if (!odbiorca) return nie('formularz bez adresu')
  for (const a of formularz ? [odbiorca] : [odbiorca, ...(m.od ? [m.od] : [])]) {
    if (domena(a.email) === domena(nasz)) return nie('adres samorządu')
    if (AUTOMATY.test(a.email) || NIE_CZLOWIEK.test(a.email)) return nie('automat')
  }
  if (!formularz && (m.masowa || m.listaId || m.listaWypisu || m.automat || m.bezAutoodpowiedzi)) return nie('poczta masowa albo prośba o brak zwrotek')
  // Mail w UDW to zwykle wysyłka do wielu osób naraz.
  if (![...m.doTo, ...m.dw].some((a) => a.email.toLowerCase() === nasz)) return nie('kontakt@ tylko w UDW')
  return { wyslij: true, do: odbiorca.email, jezyk: jezykWiadomosci(`${m.temat.replace(/^\s*\[[^\]]*\]/, '')} ${m.fragment}`), wariant }
}

/** Włączyć można tylko treść, którą właściciel zatwierdził, z działającym linkiem do informacji o danych. */
export function czyGotowa(u: UstawieniaZwrotki): boolean {
  return u.zatwierdzona && /^https:\/\/\S+\.\S+/.test(u.linkRodo)
}

/** `SSUEW-2026-0142` → `ref. 2026-0142`. */
const dopisekNumeru = (numer: string | null) => (numer ? `ref. ${numer.split('-').slice(-2).join('-')}` : '')

/** Treść z dopiskami pod stopką: link do informacji o danych i drobny szary numer sprawy - bez słowa o nim w treści. */
export function trescZwrotki(
  u: UstawieniaZwrotki,
  o: { wariant: 'pelna' | 'krotka'; jezyk: JezykZwrotki; numer: string | null; stopka: string; stopkaHtml: string },
): { tekst: string; html: string } {
  const t = u.tresci[o.wariant]
  const tresc = (o.jezyk === 'oba' ? [t.pl, t.en] : [t[o.jezyk]]).map((x) => x.trim())
  const rodo = {
    pl: `Jak przetwarzamy dane: ${u.linkRodo}`,
    en: `How we process personal data: ${u.linkRodo}`,
    oba: `Jak przetwarzamy dane / How we process personal data: ${u.linkRodo}`,
  }[o.jezyk]
  const drobne = [u.linkRodo ? rodo : '', dopisekNumeru(o.numer)].filter(Boolean)
  const stopkaTekst = o.stopka || (o.stopkaHtml ? htmlNaTekst(o.stopkaHtml) : '')
  const tekst = [tresc.join('\n\n* * *\n\n'), stopkaTekst, drobne.join('\n')].filter(Boolean).join('\n\n')
  const html =
    '<!doctype html><html><head><meta charset="utf-8"></head><body>' +
    `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px">${tresc.map(tekstNaHtml).join('<br><br>* * *<br><br>')}</div><br>` +
    (o.stopkaHtml || (stopkaTekst ? `<div style="font-family:Arial,Helvetica,sans-serif;font-size:13px">${tekstNaHtml(stopkaTekst)}</div>` : '')) +
    (drobne.length ? `<div style="font-family:Arial,Helvetica,sans-serif;font-size:10px;color:#999999;margin-top:12px">${drobne.map(tekstNaHtml).join('<br>')}</div>` : '') +
    '</body></html>'
  return { tekst, html }
}
