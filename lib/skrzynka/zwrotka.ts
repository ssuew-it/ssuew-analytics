import { czyFormularz } from './formularz'
import { tekstNaHtml } from './html'
import { bezOgonkow, czyProsba } from './klasyfikacja'
import { domena } from './kontakty'
import { AUTOMATY, kierunki } from './statusy'
import type { JezykZwrotki, Sprawa, TrescZwrotki, UstawieniaZwrotki, WatekZGmaila } from './typy'

/** Ten sam adres dostaje zwrotkę najwyżej raz na tyle dni. */
export const DNI_MIEDZY_ZWROTKAMI = 7
/** Starsza wiadomość (np. po długiej przerwie synchronizacji) nie dostaje spóźnionego „dotarło”. */
export const MAKS_WIEK_MS = 24 * 3_600_000
/** Więcej odbiorców to rozsyłka - automatyczne „potwierdzamy” byłoby w niej nie na miejscu. */
const MAKS_ODBIORCOW = 5
const NIE_CZLOWIEK = /(^|[._-])(no-?reply|mailer-daemon|postmaster|bounces?)([._+-].*)?@/i

export type OcenaZwrotki =
  | { wyslij: false; powod: string }
  | { wyslij: true; do: string; jezyk: JezykZwrotki; wariant: TrescZwrotki }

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
  // Potwierdza adresat, nie ktoś dołączony do wiadomości.
  if (!formularz && !m.doTo.some((a) => a.email.toLowerCase() === nasz)) return nie('kontakt@ tylko w DW albo UDW')
  if (!formularz && m.doTo.length + m.dw.length > MAKS_ODBIORCOW) return nie('wiadomość do wielu osób')
  const tekst = `${m.temat.replace(/^\s*\[[^\]]*\]/, '')} ${m.fragment}`
  // „Zaproszenie” też wpada do próśb o promocję, a na zaproszenie nie odpowiada się „dziękujemy za materiały”.
  const bezMaterialow = s.kategoria === 'promocja' && wariant === 'promocja' && !czyProsba(tekst)
  return { wyslij: true, do: odbiorca.email, jezyk: jezykWiadomosci(tekst), wariant: bezMaterialow ? 'ogolna' : wariant }
}

/** Włączyć można tylko treść, którą właściciel zatwierdził, z działającym linkiem do informacji o danych. */
export function czyGotowa(u: UstawieniaZwrotki): boolean {
  return u.zatwierdzona && /^https:\/\/\S+\.\S+/.test(u.linkRodo)
}

/** `SSUEW-2026-0142` → `ref. 2026-0142`. */
const dopisekNumeru = (numer: string | null) => (numer ? `ref. ${numer.split('-').slice(-2).join('-')}` : '')

const POGRUBIENIE = /\*\*(?=\S)(.+?)\*\*/g
const TLO_LINII = '#d9dfe5'

/** Akapity z pustych linii, `**pogrubienie**`, reszta to zwykły tekst - nic z treści nie staje się HTML-em. */
const akapity = (tresc: string) =>
  tresc
    .split(/\n\s*\n/)
    .map((a) => `<p style="margin:0 0 14px">${tekstNaHtml(a.trim()).replace(POGRUBIENIE, '<strong>$1</strong>')}</p>`)
    .join('')

/**
 * Automat podpisuje się Samorządem, nie osobą: stopka z Ustawień może mieć
 * czyjeś nazwisko i telefon, więc zwrotka jej nie używa.
 */
export const STOPKA_SAMORZADU = 'Samorząd Studentów Uniwersytetu Ekonomicznego we Wrocławiu\nkontakt@samorzad.ue.wroc.pl\nhttps://samorzad.ue.wroc.pl'
const LINK_STOPKI = 'color:#1a4f9c;text-decoration:none'
const STOPKA_SAMORZADU_HTML =
  '<img src="https://samorzad.ue.wroc.pl/sig/logo-h.png" width="216" height="68" alt="Samorząd Studentów Uniwersytetu Ekonomicznego we Wrocławiu" style="display:block;border:0;margin:0 0 10px">' +
  '<div style="font-size:13px;line-height:1.5;color:#4a5662">' +
  `<a href="mailto:kontakt@samorzad.ue.wroc.pl" style="${LINK_STOPKI}">kontakt@samorzad.ue.wroc.pl</a> &nbsp;·&nbsp; ` +
  `<a href="https://samorzad.ue.wroc.pl" style="${LINK_STOPKI}">samorzad.ue.wroc.pl</a></div>`

/**
 * Mail z lekkim układem: akapity, pogrubienia i cienka linia nad stopką. Bez
 * kolorowego tła, z samym logo w stopce - ma wyglądać jak list, nie jak newsletter. Pod
 * stopką drobno link do informacji o danych i numer sprawy.
 */
export function trescZwrotki(
  u: UstawieniaZwrotki,
  o: { wariant: TrescZwrotki; jezyk: JezykZwrotki; numer: string | null },
): { tekst: string; html: string } {
  const t = u.tresci[o.wariant]
  const tresc = (o.jezyk === 'oba' ? [t.pl, t.en] : [t[o.jezyk]]).map((x) => x.trim())
  const opisLinku = {
    pl: 'Jak przetwarzamy dane osobowe',
    en: 'How we process personal data',
    oba: 'Jak przetwarzamy dane osobowe / How we process personal data',
  }[o.jezyk]
  const ref = dopisekNumeru(o.numer)
  const drobneTekst = [u.linkRodo ? `${opisLinku}: ${u.linkRodo}` : '', ref].filter(Boolean).join('\n')
  const tekst = [tresc.join('\n\n* * *\n\n').replace(POGRUBIENIE, '$1'), STOPKA_SAMORZADU, drobneTekst].filter(Boolean).join('\n\n')

  const drobneHtml = [
    u.linkRodo ? `<a href="${tekstNaHtml(u.linkRodo)}" style="color:#8a949e;text-decoration:underline">${opisLinku}</a>` : '',
    ref,
  ].filter(Boolean).join(' &nbsp;·&nbsp; ')
  const linia = `<div style="border-top:1px solid ${TLO_LINII};margin:6px 0 18px;font-size:0;line-height:0">&nbsp;</div>`
  const html =
    `<!doctype html><html lang="${o.jezyk === 'en' ? 'en' : 'pl'}"><head><meta charset="utf-8"></head><body style="margin:0;padding:0">` +
    '<div style="max-width:600px;padding:8px 4px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#1f2a35">' +
    tresc.map(akapity).join(linia) +
    linia +
    STOPKA_SAMORZADU_HTML +
    (drobneHtml ? `<div style="margin-top:14px;font-size:11px;line-height:1.5;color:#8a949e">${drobneHtml}</div>` : '') +
    '</div></body></html>'
  return { tekst, html }
}
