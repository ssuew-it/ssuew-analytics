import type { ListyKlasyfikacji, Przelaczniki, Sprawa, UstawieniaZwrotki } from './typy'

/** Spec Skrzynki 4 §7.1: brak dokumentu albo pola = te wartości. Tryb próbny domyślnie włączony. */
export const DOMYSLNE_PRZELACZNIKI: Przelaczniki = {
  synchronizacja: true,
  trybProbny: true,
  etykiety: false,
  autozwrotka: false,
  szkice: false,
  asystent: true,
}

/** Spec §8.1-8.2 i brief §8.1 - punkt wyjścia, który właściciel poprawia w Ustawieniach. */
export const DOMYSLNA_KLASYFIKACJA: ListyKlasyfikacji = {
  prefiksyFormularza: ['[Formularz kontaktowy]', '[Kaizen]'],
  nadawcy: {
    'systemy-ci': ['notifications@github.com'],
    'systemy-kody': ['vercel.com', 'supabase', 'mailerlite', 'resend', 'fedex', 'jwk26'],
    'systemy-google': ['@google.com'],
  },
  slowaKodow: ['kod weryfikacyjny', 'verification code'],
  slowaPromocji: ['prośba o udostępnienie', 'prośba o przekazanie', 'rozpowszechnienie', 'ankieta', 'zaproszenie'],
  slowaOferty: ['propozycja współpracy', 'oferta', 'współpraca'],
  progAdresatow: 5,
  etykiety: {
    uczelnia: 'CRM/1 Uczelnia i władze',
    promocja: 'CRM/2 Prośby o promocję',
    oferta: 'CRM/3 Oferty handlowe i współpraca',
    studenci: 'CRM/4 Studenci i formularz',
    'systemy-ci': 'Systemy/GitHub CI',
    'systemy-kody': 'Systemy/Narzędzia i kody',
    'systemy-google': 'Systemy/Google i SEO',
    newsletter: 'Newslettery',
  },
}

/** Treści uzgodnione 2026-12-28; numeru sprawy w nich nie ma. `**tak**` pogrubia. Niezatwierdzona, dopóki właściciel jej nie przeczyta. */
export const DOMYSLNA_ZWROTKA: UstawieniaZwrotki = {
  tresci: {
    student: {
      pl: 'Dzień dobry,\n\ndziękujemy za wiadomość. Dotarła do Samorządu Studentów Uniwersytetu Ekonomicznego we Wrocławiu, a Twoją sprawą zajmie się osoba odpowiedzialna za ten obszar.\n\nOdpowiadamy zwykle **w ciągu 3 dni roboczych**. Jeśli chcesz coś dodać, odpowiedz na tego maila.\n\nPozdrawiamy',
      en: 'Hello,\n\nthank you for your message. It has reached the Student Union of Wroclaw University of Economics and Business, and the person responsible for this area will look into it.\n\nWe usually reply **within 3 working days**. If you would like to add anything, just reply to this email.\n\nBest regards',
    },
    uczelnia: {
      pl: 'Szanowni Państwo,\n\npotwierdzamy otrzymanie wiadomości. Przekażemy ją właściwej osobie w Zarządzie Samorządu Studentów i odpowiemy najszybciej, jak to możliwe.\n\nZ wyrazami szacunku',
      en: 'Dear Sir or Madam,\n\nwe confirm that we have received your message. We will pass it on to the appropriate member of the Student Union Board and reply as soon as possible.\n\nYours faithfully',
    },
    promocja: {
      pl: 'Dzień dobry,\n\ndziękujemy za przesłanie materiałów. Sprawdzimy, czy możemy je opublikować w naszych kanałach, i odezwiemy się, jeśli będziemy potrzebowali szczegółów.\n\nPozdrawiamy',
      en: 'Hello,\n\nthank you for sending us your materials. We will check whether we can publish them in our channels and get in touch if we need any details.\n\nBest regards',
    },
    ogolna: {
      pl: 'Dzień dobry,\n\npotwierdzamy, że wiadomość dotarła do Samorządu Studentów Uniwersytetu Ekonomicznego we Wrocławiu. Jeśli sprawa wymaga odpowiedzi, wrócimy do niej najszybciej, jak to możliwe.\n\nPozdrawiamy',
      en: 'Hello,\n\nwe confirm that your message has reached the Student Union of Wroclaw University of Economics and Business. If it requires a reply, we will get back to you as soon as possible.\n\nBest regards',
    },
  },
  warianty: { studenci: 'student', uczelnia: 'uczelnia', promocja: 'promocja', oferta: 'brak', nieokreslona: 'ogolna' },
  // Polityka prywatności strony Samorządu obejmuje też korespondencję (pkt 3a).
  linkRodo: 'https://samorzad.ue.wroc.pl/pl/prywatnosc',
  limitDzienny: 200,
  zatwierdzona: false,
  prefiksNumeru: 'SSUEW',
}

/** Pola Skrzynki 4 sprawy, której jeszcze nikt nie sklasyfikował. */
export const PUSTE_POLA_SPRAWY: Pick<
  Sprawa,
  'kategoria' | 'regula' | 'kategoriaReczna' | 'priorytet' | 'przypisanaZrodlo' | 'przekazanie' | 'formularzBezAdresu' | 'kategorieWGmailu'
> = {
  kategoria: 'nieokreslona',
  regula: null,
  kategoriaReczna: false,
  priorytet: null,
  przypisanaZrodlo: null,
  przekazanie: null,
  formularzBezAdresu: false,
  kategorieWGmailu: [],
}
