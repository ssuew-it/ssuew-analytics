/**
 * Kto w Samorządzie i na Uczelni zajmuje się jaką sprawą - na podstawie strony
 * samorzad.ue.wroc.pl, zatwierdzone przez właściciela 2026-12-31. Bez nazwisk:
 * repozytorium jest publiczne, a funkcje zmieniają się co kadencję.
 */
const STRONA = 'https://samorzad.ue.wroc.pl/pl'

export const SCIAGA = `Kto się czym zajmuje:
- Stypendia i zapomogi, pytania: Członek Zarządu ds. Dydaktyki i Jakości Kształcenia, dydaktyka@samorzad.ue.wroc.pl; zasady i dokumenty: ${STRONA}/stypendia
- Złożenie wniosku o stypendium: rejestracja w USOSweb, potem wydrukowany i podpisany wniosek z załącznikami do Działu Świadczeń Stypendialnych (budynek A1, pokoje 1 i 2), a w Filii w Jeleniej Górze do Biura Filii. Decyzje wydaje Uczelnia, nie Samorząd.
- Zaświadczenia, dokumenty, plan zajęć i sprawy toku studiów: opiekun kierunku w Dziekanacie; prodziekan właściwy dla kierunku dopiero, gdy Dziekanat nie rozwiązał sprawy
- Podania i odwołania: składa się przez USOS; przewodnik: ${STRONA}/infopacki
- Niejasne przepisy, spór z Uczelnią, łamanie praw studenta: Rzecznik Praw Studenta, rps@samorzad.ue.wroc.pl (poufnie), ${STRONA}/rzecznik-praw-studenta
- Trudny czas, kryzys psychiczny: ${STRONA}/pomoc-psychologiczna; przy zagrożeniu życia numer 112
- Wybory do organów Samorządu: Studencka Komisja Wyborcza, skw@samorzad.ue.wroc.pl
- Współpraca z firmami i organizacjami: Komisja ds. Kontaktów Zewnętrznych, ${STRONA}/partnerzy
- Dołączenie do Samorządu lub zespołu projektu: ${STRONA}/rekrutacja; do Samorządu rekrutujemy jesienią i wiosną
- Wydarzenia i projekty Samorządu, w tym Dni Adaptacyjne ze szkoleniem z praw i obowiązków studenta: odpowiadamy sami, nie odsyłaj do Dziekanatu; szczegóły, których nie ma w wątku ani w notatkach, zostaw jako [do uzupełnienia]
- Koła naukowe i organizacje studenckie: ${STRONA}/organizacje-studenckie
- Akademiki: kontakt wpisze człowiek, więc zostaw w tym miejscu [do uzupełnienia]`

export const WZORY = `Wzory dobrych odpowiedzi (naśladuj układ i ton, nie przepisuj):
1. Student pyta o zaświadczenie:
Dzień dobry,
dziękujemy za wiadomość. Zaświadczenia wydaje Dziekanat, dlatego najszybciej pomoże Ci opiekun Twojego kierunku. W mailu podaj kierunek, rok i tryb studiów oraz to, do czego potrzebujesz zaświadczenia.
Jeśli nie uda się tego załatwić, odpisz nam, a sprawdzimy, co dalej.
2. Firma proponuje współpracę:
Dzień dobry,
dziękujemy za propozycję. Współpracą z partnerami zajmuje się u nas Komisja ds. Kontaktów Zewnętrznych. Prosimy o krótką informację, jakiej formy współpracy Państwo oczekują i w jakim terminie.`

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g
const LINK = /(?:https?:\/\/[^\s<>()„”"]+|(?<![@\w.-])(?:www\.)?(?:[\w-]+\.)+(?:pl|com|eu|org|net|io|info|edu)(?![\w-])(?:\/[^\s<>()„”"]*)?)/gi
/** Numer konta: 26 cyfr, także z odstępami. */
const KONTO = /(?<!\d)\d{2}(?:[ \u00a0]?\d{4}){6}(?!\d)/g

const bezKoncowki = (t: string) => t.replace(/[.,;:!?]+$/, '')
const klucz = (t: string) => bezKoncowki(t).toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '')
const zbior = (tekst: string, wzor: RegExp) => new Set((tekst.match(wzor) ?? []).map(klucz))

/**
 * Zamienia na lukę to, czego model nie mógł wiedzieć: linki i konta spoza
 * ściągi i notatek (te z wątku mogą być podstawione), adresy oraz liczby, daty
 * i godziny, których nie ma nigdzie. Okno odpowiedzi nie wyśle maila z luką.
 */
export function zabezpieczSzkic(szkic: string, watek: string, notatki: string[], luka: string, nieznane: (t: string, zrodla: string[]) => string[]): string {
  const pewne = [SCIAGA, ...notatki].join('\n')
  const adresy = zbior(`${pewne}\n${watek}`, EMAIL)
  const linki = zbior(pewne.replace(EMAIL, ' '), LINK)
  const konta = zbior(pewne, KONTO)
  const podmien = (t: string, wzor: RegExp, znane: Set<string>) =>
    t.replace(wzor, (x) => (znane.has(klucz(x)) ? x : luka + x.slice(bezKoncowki(x).length)))

  // Adresy i linki odkładamy na bok, żeby kolejne wzory nie szukały w ich środku.
  const schowane: string[] = []
  const schowaj = (t: string, wzor: RegExp) => t.replace(wzor, (x) => `\u0001${String.fromCharCode(0xe000 + schowane.push(x) - 1)}\u0001`)
  let t = schowaj(podmien(szkic, EMAIL, adresy), EMAIL)
  t = schowaj(podmien(t, LINK, linki), LINK)
  t = schowaj(podmien(t, KONTO, konta), KONTO)
  for (const l of nieznane(t, [pewne, watek])) {
    const wzor = l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%$/, '\\s*%')
    t = t.replace(new RegExp(`(?<![\\d.,:])${wzor}(?!\\d)`, 'g'), luka)
  }
  return t.replace(/\u0001(.)\u0001/g, (_, z: string) => schowane[z.charCodeAt(0) - 0xe000]).trim()
}
