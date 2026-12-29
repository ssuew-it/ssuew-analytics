import { DNI_BEZ_RUCHU, DNI_NA_SPRAWDZENIE } from './model'

/** Jedno miejsce z zasadami zespołu - stąd bierze je ekran `/it/zasady`. */
export const ZASADY_IT = [
  { tytul: 'Pracujesz na własnym koncie', tekst: 'Każdy ma swoje konto GitHub z logowaniem dwuskładnikowym. Wspólne konto służy tylko do zarządzania organizacją, nie do pisania kodu, bo inaczej nie wiadomo, kto co zmienił.' },
  { tytul: 'Jedna zmiana, jedna gałąź', tekst: 'Zakładasz gałąź od najnowszej głównej (main, a w admin-os master) i nazywasz ją od tego, co robi: feat/kalendarz-sal, fix/logowanie, docs/instrukcja. Krótkie gałęzie łatwiej sprawdzić i scalić.' },
  { tytul: 'Na główną tylko przez PR', tekst: `Otwórz Pull Request najpóźniej po tygodniu, choćby jako szkic. Opisz, co się zmienia i jak to sprawdzić. Gałąź bez PR po ${DNI_BEZ_RUCHU} dniach trafia na listę zaległości.` },
  { tytul: 'Sprawdzenie w dwa dni', tekst: `PR czeka na sprawdzenie najwyżej ${DNI_NA_SPRAWDZENIE} dni. Sprawdza ktoś inny niż autor. Gdy w zespole jest jedna osoba, przegląda własną zmianę na GitHubie i scala ją, dopiero gdy testy są zielone.` },
  { tytul: 'Czerwone testy mają pierwszeństwo', tekst: 'Nie scalamy z czerwonymi testami. Gdy zepsuje się gałąź główna, najpierw ją naprawiamy albo cofamy ostatnią zmianę, a dopiero potem robimy nowe rzeczy.' },
  { tytul: 'Żadnych haseł i danych osobowych w kodzie', tekst: 'Repozytoria są publiczne. Klucze trzymamy w zmiennych Vercela, a w repozytorium jest tylko .env.example bez wartości. Jeśli klucz wyciekł, od razu wystaw nowy: samo usunięcie z kodu nie pomaga, bo zostaje w historii.' },
  { tytul: 'Obejście ochrony tylko przy awarii', tekst: 'Zespół it-core może wypchnąć zmianę z pominięciem PR. Robimy to wyłącznie wtedy, gdy strona nie działa, i zapisujemy w opisie commita dlaczego.' },
  { tytul: 'Dokumentacja razem ze zmianą', tekst: 'Zmieniasz uruchamianie, zmienne albo sposób działania? Popraw README w tym samym PR. Osoba, która przyjdzie po Tobie, ma uruchomić projekt bez pytania.' },
]

export const PIERWSZY_DZIEN = [
  'Załóż konto GitHub i włącz logowanie dwuskładnikowe, potem poproś o zaproszenie do organizacji.',
  'Wybierz projekt na ekranie IT i przeczytaj jego README.',
  'Uruchom projekt u siebie według README. Jeśli coś się nie zgadza, popraw README - to dobry pierwszy PR.',
  'Weź jedno małe zadanie, załóż gałąź i otwórz PR.',
]
