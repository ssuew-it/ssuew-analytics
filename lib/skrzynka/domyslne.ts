import type { ListyKlasyfikacji, Przelaczniki, Sprawa } from './typy'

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
