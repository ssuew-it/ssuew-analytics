export const ORGANIZACJA = 'ssuew-it'

/** Skróty do dokumentacji. README ma każde repozytorium, więc dokłada je ekran. */
export const DOKUMENTACJA: Record<string, { opis: string; pliki: [nazwa: string, sciezka: string][] }> = {
  'ssuew-analytics': { opis: 'D.E.C.K. - kokpit Stratega', pliki: [['Przekazanie Skrzynki', 'docs/skrzynka/przekazanie.md'], ['Apps Script', 'apps-script/README.md'], ['Projekty i plany', 'docs/superpowers']] },
  'samorzad-uew': { opis: 'Strona Samorządu i Strefa Działacza', pliki: [['Przekazanie', 'docs/PRZEKAZANIE.md'], ['Jak edytować', 'docs/JAK-EDYTOWAC.md'], ['Uruchamianie funkcji', 'docs/URUCHAMIANIE.md'], ['Zmienne', 'docs/ENV.md'], ['Plan', 'docs/PLAN.md']] },
  'admin-os': { opis: 'Panel administracyjny i Biuro Podawcze', pliki: [['Mapa modułów', 'docs/PROJECT_CONTEXT.md'], ['Zmiany i migracje', 'docs/CHANGE_REQUESTS.md'], ['Znane ograniczenia', 'docs/VALIDATION.md']] },
  ssuacademy: { opis: 'Matryca Kompetencji', pliki: [['Runbook dla następcy', 'docs/RUNBOOK.md'], ['Specyfikacja', 'SPEC-matryca-kompetencji.md'], ['Szablon modułu', 'docs/szablon-modulu/README.md']] },
  'baza-kz': { opis: 'Baza kontaktów zewnętrznych', pliki: [['Konfiguracja', 'docs/SETUP.md'], ['Projekt', 'docs/superpowers/specs/2026-12-09-baza-kz-design.md']] },
  'crmp-system': { opis: 'Rezerwacje stoisk i sal', pliki: [['Wdrożenie powiadomień', 'docs/superpowers/powiadomienia-wdrozenie.md'], ['Księga identyfikacji', 'KIWID_SSUEW.md'], ['Projekty i plany', 'docs/superpowers']] },
  'dni-adaptacyjne2026': { opis: 'Strona Dni Adaptacyjnych', pliki: [['Projekty i plany', 'docs/superpowers']] },
  '.github': { opis: 'Zasady, szablony i spis projektów', pliki: [['Jak pracujemy', 'CONTRIBUTING.md'], ['Zgłaszanie luk', 'SECURITY.md']] },
  adapciak: { opis: 'Strona Adapciaka', pliki: [] },
}
