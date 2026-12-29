import type { Usluga } from './uslugi'

export const ORGANIZACJA = 'ssuew-it'

/** Skróty do dokumentacji. README ma każde repozytorium, więc dokłada je ekran. */
export const DOKUMENTACJA: Record<string, {
  opis: string
  /** Gdy adres na GitHubie jest nieaktualny. */
  strona?: string
  /** Usługi, z których korzysta kod. */
  uslugi?: Usluga[]
  pliki: [nazwa: string, sciezka: string][]
}> = {
  'ssuew-analytics': { opis: 'D.E.C.K. - kokpit Stratega', uslugi: ['firebase', 'dysk'], pliki: [['Przekazanie Skrzynki', 'docs/skrzynka/przekazanie.md'], ['Apps Script', 'apps-script/README.md'], ['Projekty i plany', 'docs/superpowers']] },
  'samorzad-uew': { opis: 'Strona Samorządu i Strefa Działacza', pliki: [['Przekazanie', 'docs/PRZEKAZANIE.md'], ['Jak edytować', 'docs/JAK-EDYTOWAC.md'], ['Uruchamianie funkcji', 'docs/URUCHAMIANIE.md'], ['Zmienne', 'docs/ENV.md'], ['Plan', 'docs/PLAN.md']] },
  'admin-os': { opis: 'AdminOS - panel administracyjny i Biuro Podawcze', uslugi: ['supabase'], pliki: [['Dokumentacja techniczna', 'docs/DOKUMENTACJA_TECHNICZNA.md'], ['Mapa modułów', 'docs/PROJECT_CONTEXT.md'], ['Zmiany i migracje', 'docs/CHANGE_REQUESTS.md'], ['Znane ograniczenia', 'docs/VALIDATION.md'], ['Produkt', 'PRODUCT.md'], ['Wygląd', 'DESIGN.md'], ['Powiadomienia', 'docs/superpowers/specs/2026-10-06-powiadomienia-design.md']] },
  ssuacademy: { opis: 'SSUACADEMY - Matryca Kompetencji', uslugi: ['dysk'], pliki: [['Runbook dla następcy', 'docs/RUNBOOK.md'], ['Specyfikacja', 'SPEC-matryca-kompetencji.md'], ['Szablon modułu', 'docs/szablon-modulu/README.md']] },
  'baza-kz': { opis: 'CRM Samorządu (Baza Kontaktów)', uslugi: ['dysk'], pliki: [['Konfiguracja', 'docs/SETUP.md'], ['Projekt', 'docs/superpowers/specs/2026-12-09-baza-kz-design.md']] },
  'crmp-system': { opis: 'Centralny Rejestr Administracyjny Samorządu (CRA)', strona: 'https://cra-system.vercel.app', uslugi: ['supabase', 'firebase', 'resend'], pliki: [['Wdrożenie powiadomień', 'docs/superpowers/powiadomienia-wdrozenie.md'], ['Księga identyfikacji', 'KIWID_SSUEW.md'], ['Projekty i plany', 'docs/superpowers']] },
  'dni-adaptacyjne2026': { opis: 'Strona Dni Adaptacyjnych', pliki: [['Projekty i plany', 'docs/superpowers']] },
  '.github': { opis: 'Zasady, szablony i spis projektów', pliki: [['Jak pracujemy', 'CONTRIBUTING.md'], ['Zgłaszanie luk', 'SECURITY.md']] },
  adapciak: { opis: 'Strona Adapciaka', pliki: [] },
}
