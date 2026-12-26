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

/** Projekt §9, E4: ludzki ton, bez numeru sprawy w treści. Niezatwierdzona, dopóki właściciel jej nie przeczyta. */
export const DOMYSLNA_ZWROTKA: UstawieniaZwrotki = {
  tresci: {
    pelna: {
      pl: 'Dzień dobry,\n\ndziękujemy za wiadomość - dotarła do Samorządu Studentów Uniwersytetu Ekonomicznego we Wrocławiu. Ktoś z nas ją przeczyta i odpisze, zwykle w ciągu 3 dni roboczych.\n\nJeśli chcesz coś dodać, po prostu odpowiedz na tego maila.\n\nPozdrawiamy',
      en: 'Hello,\n\nthank you for your message - it has reached the Student Union of Wroclaw University of Economics and Business. One of us will read it and reply, usually within 3 working days.\n\nIf you would like to add anything, just reply to this email.\n\nBest regards',
    },
    krotka: {
      pl: 'Dzień dobry,\n\ndziękujemy, prośba do nas dotarła. Dostajemy ich dużo i nie na każdą odpisujemy - jeśli ją opublikujemy, damy znać.\n\nPozdrawiamy',
      en: 'Hello,\n\nthank you, we have received your request. We get many of them and cannot reply to each one - if we publish it, we will let you know.\n\nBest regards',
    },
  },
  warianty: { studenci: 'pelna', uczelnia: 'pelna', promocja: 'krotka', oferta: 'brak', nieokreslona: 'brak' },
  linkRodo: '',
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
