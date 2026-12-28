# D.E.C.K. - Skrzynka 4: obsługa zgłoszeń kontakt@ (CRM)

Data: 2026-11-23. Status: projekt do akceptacji.
Źródło wymagań: `docs/kontakt-crm-brief-2026-11-22.md` (dalej „brief”, odwołania jako „brief §N”).
Poprzedni projekt modułu: `docs/superpowers/specs/2026-10-13-deck-skrzynka-crm-design.md` (części 1-3, na produkcji).

Ten dokument ustala decyzje dla wszystkich etapów E0-E8, a szczegółowo opisuje dwa pierwsze (E1 i E2), które pójdą do pierwszego planu. Każdy kolejny etap dostaje własny plan, a jeśli potrzeba, krótki dopisek do tego projektu.

## 1. Po co

Zarząd zmienia się co roku i razem z nim znika wiedza o tym, kto napisał, co mu obiecano i na jakim etapie jest sprawa. Skrzynka kontakt@ ma działać jak prosty system zgłoszeń: każda sprawa ma kategorię, właściciela i termin; nadawca wie, że mail dotarł; Mikołaj widzi liczby; następny zarząd dostaje działający system z instrukcją.

Zasada z brief §5 zostaje: **Gmail jest miejscem pracy, D.E.C.K. jest źródłem prawdy o sprawach i liczbach.**

## 2. Decyzje użytkownika (2026-11-23)

1. **Rozbudowa Skrzynki w D.E.C.K., nie nowe repo.** Repo `ssuew-it/ssuew-analytics` jest już w organizacji ssuew-it. Dane zostają w Firestore (bez Supabase). Integracja z Gmailem z części 1-3 jest fundamentem.
2. **Wariant A: zarząd pracuje w Gmailu kontakt@.** Dostęp przez delegację skrzynki w Workspace albo z własnych adresów @samorzad.ue.wroc.pl. Panel Skrzynki w D.E.C.K. zostaje tylko dla właściciela (`owner`, czyli konto kontakt@). Rola `board` dostanie w D.E.C.K. same statystyki (E5).
3. **Nowy sposób pracy: odpowiedź z DW zamiast przekazywania.** Na maila odpisujemy nadawcy z kontakt@ i dodajemy do DW osobę z danego obszaru. Ta osoba dalej odpowiada w tym samym wątku przez „Odpowiedz wszystkim”.
4. **Numer sprawy jest dla systemu, nie dla ludzi.** Numeru nie ma w temacie. W autozwrotce może być najwyżej drobny, szary dopisek pod stopką. Numer widać w panelu i w digeście. Ton ma być ludzki, bez „Twoje zgłoszenie ma numer…”.
5. **Pozostałe otwarte decyzje z brief §17** przyjmują wartości domyślne z briefu, z dwoma poprawkami: §17.4 jest rozstrzygnięte (konto jest w Workspace, bo ekran zgody „Internal” w projekcie `deck-samorzad` działa tylko w Workspace) i §17.9 jest nieaktualne (nie ma nowego repo).

## 3. Rozważone podejścia

| Podejście | Zysk | Koszt | Wynik |
|---|---|---|---|
| Nowe repo `kontakt-crm` (Next.js + Supabase), jak w briefie | czysty schemat SQL, RLS | dubluje działającą integrację z Gmailem; dwa watche na jednej skrzynce, dwa źródła prawdy o statusach | odrzucone |
| **Rozbudowa Skrzynki w D.E.C.K.** | OAuth, push, history, cron, kontakty, statusy i asystent już działają na produkcji | Firestore zamiast SQL; dostęp oparty na rolach D.E.C.K. | **wybrane** |
| W ramach rozbudowy, B: zarząd pracuje w panelu D.E.C.K. | jeden ekran dla wszystkich | szerszy dostęp do danych studentów, uprawnienia na każdej trasie, audyt per osoba | odrzucone |
| **W ramach rozbudowy, A: zarząd pracuje w Gmailu** | zero nauki nowego narzędzia, mały E1, panel z danymi osobowymi zostaje u jednego konta | system widzi tylko to, co trafia do kontakt@ | **wybrane** |

## 4. Cele, nie-cele, anty-cele

**Cele (całość):** kategoria, właściciel i termin każdej sprawy; autozwrotka; etykiety stanu w Gmailu zgodne z bazą; liczby (FRT, TTR, zaległości, SLA); digest i eskalacje; szablony i szkice; dokumentacja przekazania.

**Nie-cele:** USOS, inne skrzynki samorządu, aplikacja mobilna, wielodzierżawność (ale nazwa organizacji, prefiks numeru i domena nie są wpisane na sztywno w logice, tylko w ustawieniach lub zmiennych), GitHub Actions (bramką zostaje build na Vercelu i lokalne testy), Resend (digest idzie przez Gmail API).

**Anty-cele (porażka, nawet jeśli „działa”):**
- autozwrotka do bota, do samego kontakt@ albo w pętli;
- numer sprawy w temacie albo korporacyjny ton zwrotki;
- jakakolwiek zmiana w Gmailu, gdy włączony jest tryb próbny;
- sprawa z `@ue.wroc.pl` schowana przez regułę;
- dane studentów trafiają przez panel do osób, które wcześniej ich nie widziały;
- zarząd musi nauczyć się nowego narzędzia, żeby odpowiedzieć na maila.

## 5. Stan kodu, na którym budujemy (ograniczenia)

- **Zakresy Gmaila:** dziś `gmail.readonly` i `gmail.send` (`lib/skrzynka/google.ts`). E3 potrzebuje `gmail.modify`, a E7 `gmail.compose`. Każdy nowy zakres wymaga dopisania go na ekranie zgody w `deck-samorzad` i ponownego połączenia skrzynki (Ustawienia → Rozłącz → Połącz). E1 i E2 nie potrzebują nowych zakresów, bo `labels.list` mieści się w `gmail.readonly`.
- **Watch i historia:** watch obejmuje tylko `INBOX` i `SENT`, a `history.list` czyta tylko `messageAdded`. Zmiana etykiety nie budzi serwera. E3 musi to zmienić.
- **Dostęp:** trasy panelu Skrzynki przechodzą przez `tylkoWlasciciel` (`lib/asystent/tylkoWlasciciel.ts`); `cron` i `push` mają własne zabezpieczenia (sekret crona, token powiadomień). Role: `owner` (`DECK_OWNER_EMAIL`), `board` (`DECK_BOARD_EMAILS` albo wejście na kod).
- **Formularz to dziś błąd:** `kierunki()` zwraca „my” dla każdej wiadomości od kontakt@, zanim sprawdzi wątek wewnętrzny. Mail z formularza (kontakt@ → kontakt@) liczy się więc jako nasz, a sprawa trafia do `czeka-na-nich` zamiast do `do-odpowiedzi`.
- **Przeliczenie nadpisuje statusy:** `przetworzWatki(..., { odNowa: true })` liczy status od zera z całego wątku, więc nadpisuje statusy ustawione ręcznie. Nic dziś nie odróżnia statusu ręcznego od automatycznego.
- **Skład zarządu:** `ustawienia/sklad` to lista samych imion, używana przez Planer. `Sprawa.przypisana` przechowuje imię z tej listy.
- **Kierunek wiadomości:** `kierunki()` w `lib/skrzynka/statusy.ts` liczy każdy adres z domeny samorządu jako „my”. Odpowiedź osoby z DW z jej własnego adresu liczy się więc jako nasza bez zmian.
- **Nagłówki:** `NAGLOWKI_META` czyta `From`, `To`, `Cc`, `Subject`, `List-Unsubscribe`, `Precedence`, `Auto-Submitted`. `WiadomoscMeta.do` łączy To i Cc w jedną listę. Nie czytamy `Reply-To`, `List-Id` ani `X-Auto-Response-Suppress`.
- **Automat statusów:** `ocenSprawe()`. Status `w-toku` jest „lepki”: nowe wiadomości go nie zmieniają.
- **Skala:** około 200 wątków rocznie, fale po wydarzeniach do około 40 wątków. Limit Gmaila to 15 000 jednostek na minutę na użytkownika i jest już obsłużony.
- **Firestore:** dane Skrzynki czyta i zapisuje tylko serwer (`lib/firebase/admin.ts`). Zmiana kształtu danych idzie przez `WERSJA_DANYCH` i jednorazowe przeliczenie (`przetworzWatki(..., { odNowa: true })`).

## 6. Mapa etapów

| Etap | Zakres w D.E.C.K. | Gmail | Plan |
|---|---|---|---|
| E0 | ręcznie (Mikołaj): podpis HTML, nazwa nadawcy „Samorząd Studentów UEW \| Kontakt”, delegacja skrzynki dla zarządu. Natywnej odpowiedzi automatycznej Gmaila **nie włączamy**, bo E4 ją zastąpi i dwie zwrotki to już błąd | - | brak |
| **E1** | przełączniki, tryb próbny z dziennikiem działań, Zespół i obszary, przypisanie i przekazanie z DW | bez zmian | **plan 1** |
| **E2** | klasyfikator regułowy, kategorie, dziennik decyzji, porównanie z ręcznymi etykietami | tylko odczyt | **plan 1** |
| E3 | etykiety w obie strony, statusy z kategorii, uzgodnienie z obecnymi 71 wątkami | `gmail.modify` | plan 2 |
| E4 | numer sprawy, autozwrotka | `gmail.send` (jest) | plan 3 |
| E5 | kalendarz roboczy, SLA, liczby, statystyki dla `board`, eksport CSV | - | plan 4 |
| E6 | digest o 8:00, eskalacje, alerty | wysyłka digestu | plan 5 |
| E7 | szablony S1-S12, szkice w Gmailu, akcja zbiorcza | `gmail.compose` | plan 6 |
| E8 | instrukcja dla zarządu, `docs/handover.md`, runbook, retencja | - | plan 7 |

## 7. E1: fundament

### 7.1 Przełączniki

W ustawieniach Skrzynki (`skrzynka/ustawienia`) pojawia się grupa przełączników, widoczna i zmieniana w panelu Ustawienia:

| Przełącznik | Domyślnie | Co blokuje |
|---|---|---|
| `synchronizacja` | włączony | push, cron i „Dociągnij”; wyłączony = nic nie czyta Gmaila (dzisiejsze zachowanie przy włączonym) |
| `trybProbny` | **włączony** | każdą automatyczną zmianę w Gmailu; zamiast niej wpis w dzienniku działań |
| `etykiety` | wyłączony | zapis etykiet (E3) |
| `autozwrotka` | wyłączony | wysyłkę autozwrotek (E4) |
| `szkice` | wyłączony | tworzenie szkiców w Gmailu (E7) |
| `asystent` | włączony | wywołania modelu („Streść”, „Szkic odpowiedzi”, sekcja odprawy); wyłączony = przyciski nieaktywne z wyjaśnieniem |

Automatyczna akcja wobec Gmaila wykona się tylko wtedy, gdy jej przełącznik jest włączony, a `trybProbny` wyłączony. Ręczna odpowiedź właściciela z panelu (część 2b) nie jest automatyczna i przełączniki jej nie dotyczą.

Przełączniki są w dokumencie `skrzynka/ustawienia` (`skrzynkaUstawieniaRef`), razem ze stopką i listą pomijanych. Przetrwają więc „Rozłącz i usuń dane”, tak jak dziś stopka. Jeśli dokumentu nie da się odczytać albo brakuje w nim pola, obowiązują wartości bezpieczne: `trybProbny` włączony, automatyczne akcje wyłączone, `synchronizacja` i `asystent` włączone. Wyłączona `synchronizacja` blokuje też ręczne „Dociągnij” i import (komunikat w panelu).

### 7.2 Tryb próbny i dziennik działań

- Wszystkie automatyczne zmiany w Gmailu (etykiety, szkice, autozwrotki, archiwizacja) przechodzą przez jedną funkcję wykonawczą w `lib/skrzynka`. Funkcja sprawdza przełączniki i albo wykonuje zmianę, albo tylko ją zapisuje. Funkcja obejmuje tylko te przyszłe metody. Odnowienie watcha (`obserwuj`), `zatrzymaj` przy rozłączeniu i ręczna wysyłka z panelu (`wyslij`) działają poza nią, bo tryb próbny nie może zatrzymać odbioru poczty.
- Dziennik działań to osobna kolekcja. „Rozłącz i usuń dane” usuwa go razem ze sprawami, bo zawiera identyfikatory wątków.
- Każda decyzja trafia do dziennika działań (nowa kolekcja Firestore). Wpis zawiera: kiedy, wątek, rodzaj akcji, szczegóły (np. „dodaj `CRM/4 Studenci i formularz`, zdejmij `INBOX`”), powód (reguła albo status) i wynik (`wykonano`, `probnie`, `blad`).
- Panel pokazuje dziennik w Ustawieniach jako listę od najnowszych, z filtrem „tylko próbne”.
- Retencja dziennika: 90 dni. Przy tej skali to kilka tysięcy wpisów.

### 7.3 Zespół i obszary

W Ustawieniach Skrzynki pojawia się sekcja **Zespół**. Jeden wpis to:
- osoba: imię ze Składu zarządu (lista wyboru, Planer bez zmian);
- adresy: własny adres @samorzad.ue.wroc.pl oraz aliasy, za które odpowiada (np. `dniadaptacyjne@`);
- obszary: krótkie nazwy wpisywane ręcznie (np. „Dni Adaptacyjne”, „Juwenalia”, „Dydaktyka”) i opcjonalnie kategorie z E2, którymi się zajmuje.

Wpisy edytuje tylko właściciel. Po zmianie kadencji nowy zarząd poprawia Skład w Planerze i adresy tutaj. Adres może należeć tylko do jednej osoby. Panel pilnuje tego przy zapisie.

### 7.4 Przypisanie i przekazanie z DW

To jest sedno nowego sposobu pracy (decyzja 3).

**Przekazanie:** nasza wiadomość (kierunek „my”) ma w To albo DW adres z sekcji Zespół, inny niż kontakt@. Liczą się wszystkie nasze wiadomości z wątku, także ręczna odpowiedź z panelu, bo wraca przez synchronizację. Adresy z Zespołu w wiadomości od drugiej strony nie wywołują przekazania. Po wykryciu:
- sprawa dostaje `przypisana` = ta osoba, chyba że przypisanie jest ręczne. Przy kilku osobach w DW wygrywa pierwsza;
- sprawa dostaje osobne pole przekazania (osoba, od kiedy) i przechodzi w `w-toku`, a nie w `czeka-na-nich`. Wiadomość „Anna się tym zajmie” nie załatwia sprawy, tylko oznacza, że czekamy na Annę.

**Źródło przypisania:** obok `przypisana` sprawa przechowuje źródło: `reczne` albo `auto`. Każda zmiana w panelu, także wyczyszczenie przypisania, daje `reczne` i blokuje automat dla tej sprawy. Przypisanie `auto` system może poprawić, np. gdy osoba zniknie z Zespołu. Dzisiejsze przypisania traktujemy jako `reczne`.

**Koniec przekazania:**
- w wątku pojawia się wiadomość od adresu przekazanej osoby albo od jej aliasu. Sprawa wraca do zwykłego automatu: ostatnie słowo nasze daje `czeka-na-nich`, a nowa wiadomość nadawcy `do-odpowiedzi`. Dzieje się tak także wtedy, gdy `w-toku` ustawiono wcześniej ręcznie, bo przekazanie jest nowszą informacją;
- właściciel ręcznie zmienia status sprawy.

Nowa wiadomość nadawcy w trakcie przekazania niczego nie kończy: sprawa zostaje `w-toku` u Anny i dostaje znacznik „nowa”. Nasza wiadomość z kontakt@ bez Anny też nie kończy przekazania.

**Bez przekazania** `w-toku` zachowuje się jak dziś.

Przypadek, w którym osoba z obszaru odpowie bez kontakt@ w odbiorcach, jest dla systemu niewidoczny. Sprawa zostaje wtedy `w-toku` z przekazaniem bez odpowiedzi. E6 pokaże ją w digeście jako „przekazana, w wątku cisza od N dni”, a E8 opisze w instrukcji zasadę „Odpowiedz wszystkim”.

Wiadomości wysłane przez delegata z konta kontakt@ mają w `From` adres kontakt@, a adres delegata zwykle w nagłówku `Sender`. Odczyt `Sender` (do dopisania w `NAGLOWKI_META`) pozwala przypisać taką odpowiedź osobie. Jeśli nagłówka nie ma, odpowiedź liczy się jako nasza, bez osoby.

Zmiany działają od razu (to tylko baza D.E.C.K., nie Gmail).

**Przeliczenie istniejących spraw (E1 i E2 razem, jedno podbicie `WERSJA_DANYCH`)** liczy tylko nowe pola: kategorię, przekazanie i przypisanie `auto`. **Nie liczy statusów od zera.** Wyjątki są dwa:
- sprawa otwarta (`do-odpowiedzi`, `czeka-na-nich`) z wykrytym trwającym przekazaniem przechodzi w `w-toku`;
- sprawa z formularza w `czeka-na-nich` przechodzi w `do-odpowiedzi`, jeśli po zgłoszeniu nikt z nas nie odpisał (naprawa błędu z §5).

Statusy `zalatwiona`, `pominieta`, `do-przejrzenia` i `w-toku` zostają nietknięte.

### 7.5 Panel (E1)

- Ustawienia: przełączniki z jednozdaniowym opisem każdego; sekcja Zespół; dziennik działań.
- Lista spraw i karta sprawy: przy przekazanej sprawie znacznik „u: Anna, od 3 dni”.
- Kokpit i prawy panel Skrzynki: ostrzeżenie, gdy `trybProbny` jest włączony, a inne przełączniki automatyczne też („Tryb próbny: zmiany w Gmailu tylko w dzienniku”).

### 7.6 Kryteria odbioru E1

- Przy włączonym `trybProbny` żadna trasa, `cron` ani `push` nie wywołuje modyfikującej metody Gmaila (poza odnowieniem watcha). Testy sprawdzają to na atrapie klienta Gmaila.
- Przeliczenie nie zmienia statusu żadnej sprawy w `zalatwiona`, `pominieta`, `do-przejrzenia`, `w-toku`.
- Wyłączony `synchronizacja` zatrzymuje push i cron (odpowiedź 200 bez pracy, wpis w logu).
- Wyłączony `asystent` blokuje „Streść” i „Szkic” na serwerze, nie tylko w przycisku.
- Wątek testowy „student → kontakt@ → odpowiedź z Anną w DW” daje: przypisana Anna, `w-toku`, przekazanie. Po odpowiedzi Anny w wątku sprawa jest w `czeka-na-nich`, a przekazanie się kończy.
- Ręczne przypisanie zostaje po przeliczeniu.

## 8. E2: klasyfikator regułowy (tryb próbny)

### 8.1 Kategorie

Sprawa dostaje pole `kategoria`. Nazwy etykiet Gmaila żyją w ustawieniach i system rozwiązuje je po nazwie w chwili użycia (brief §3), nigdy po ID.

| Kategoria | Etykieta Gmaila (domyślna nazwa) | Sprawa do obsługi |
|---|---|---|
| `uczelnia` | `CRM/1 Uczelnia i władze` | tak |
| `promocja` | `CRM/2 Prośby o promocję` | tak |
| `oferta` | `CRM/3 Oferty handlowe i współpraca` | tak (odpowiedź opcjonalna) |
| `studenci` | `CRM/4 Studenci i formularz` | tak |
| `nieokreslona` | brak | tak, do ręcznego przejrzenia |
| `wewnetrzna` | brak | nie (kontekst) |
| `systemy-ci` | `Systemy/GitHub CI` | nie |
| `systemy-kody` | `Systemy/Narzędzia i kody` | nie |
| `systemy-google` | `Systemy/Google i SEO` | nie |
| `newsletter` | `Newslettery` | nie |
| `blad-doreczenia` | brak (alert w digeście, E6) | nie |

**W E2 kategoria nie zmienia statusu.** Statusy dalej liczy dzisiejszy automat. Jedyny wyjątek to naprawa formularza z 8.3: zgłoszenie z formularza jest wiadomością „oni”, więc trafia do `do-odpowiedzi`. Wpływ kategorii na status („bez sprawy” przechodzi w `pominieta`, z wyjątkiem uczelni) wchodzi w E3 razem z etykietami, kiedy dziennik z E2 pokaże, że reguły trafiają. Kategoria widnieje w panelu od razu.

### 8.2 Reguły

Kolejność za brief §8.1, wygrywa pierwsza pasująca:

1. Wszyscy nadawcy w wątku z domeny samorządu, bez nikogo z zewnątrz → `wewnetrzna`. Wyjątek: formularz (reguła 5) ma pierwszeństwo, bo przychodzi od kontakt@ do kontakt@.
2. Formularz: temat zaczyna się od `[Formularz kontaktowy]` albo `[Kaizen]` → `studenci`, prawdziwy nadawca z `Reply-To` (patrz 8.3).
3. `mailer-daemon@`, `postmaster@` → `blad-doreczenia`; adres, którego dotyczy zwrot, zapisany do alertu, jeśli da się go wyciągnąć z fragmentu.
4. Systemy według listy nadawców: `notifications@github.com` → `systemy-ci`; `vercel.com`, `supabase`, `mailerlite`, `resend`, `fedex`, `jwk26` oraz słowa „kod weryfikacyjny”, „verification code” w temacie → `systemy-kody`; `google.com` z nadawcą automatu (np. `sc-noreply@`) → `systemy-google`.
5. `List-Unsubscribe`, `List-Id` albo kategoria Gmaila `CATEGORY_PROMOTIONS` → `newsletter`.
6. Domena `student.ue.wroc.pl` → `studenci`.
7. Domena `ue.wroc.pl` → `uczelnia`. Priorytet wysoki, jeśli kontakt@ jest w polu To (nie tylko w DW). **Reguły 4 i 5 nie mogą schować nadawcy z `@ue.wroc.pl`.** Uczelniany newsletter dostaje kategorię `uczelnia` z flagą „masowa”.
8. Słowa prośby o promocję w temacie lub fragmencie („prośba o udostępnienie”, „prośba o przekazanie”, „rozpowszechnienie”, „ankieta”, „zaproszenie”) → `promocja`.
9. Słowa oferty („propozycja współpracy”, „oferta”, „współpraca”) albo co najmniej 5 adresatów spoza naszej domeny w To i DW (mail rozesłany do wielu samorządów) → `oferta`. Próg 5 jest w ustawieniach.
10. Reszta → `nieokreslona`.

Porównania nie rozróżniają wielkości liter ani polskich znaków.

**Gdzie żyją reguły:** kolejność i logika reguł są w kodzie (`lib/skrzynka/klasyfikacja.ts`), jako czysta funkcja z testami. Listy, które zmieniają się z czasem, są w ustawieniach Skrzynki i edytuje je właściciel w panelu: nadawcy systemów dla 4, słowa dla 8 i 9, nazwy etykiet. Wartości domyślne pochodzą z reguł powyżej. Pełny edytor reguł z kolejnością nie jest potrzebny przy tej skali.

Kategorię liczymy z pierwszej wiadomości od drugiej strony (nie od nas) i nie zmieniamy jej przy kolejnych wiadomościach. Wyjątek: `nieokreslona` liczymy od nowa przy każdej nowej wiadomości od drugiej strony. Ręczna zmiana kategorii w panelu wygrywa z regułami i zostaje na stałe.

### 8.3 Formularz i Reply-To

- Do `NAGLOWKI_META` dochodzą `Reply-To`, `List-Id`, `X-Auto-Response-Suppress` i `Sender`. `WiadomoscMeta` dostaje osobno `odpowiedzDo` (adres z `Reply-To`) i rozróżnienie To / DW. Obecna połączona lista `do` może zostać dla starego kodu.
- Dla wątku z formularza drugą stroną (`drugaStrona`, kontakt, organizacja) jest adres z `Reply-To`, nie kontakt@. Jeśli `Reply-To` nie ma, kontakt zostaje pusty, a sprawa dostaje znacznik „formularz bez adresu”. Autozwrotka (E4) takiej sprawy nie obsłuży.
- Wiadomość z formularza (temat z prefiksem z reguły 2, nadawca z naszej domeny) dostaje kierunek „oni”. `kierunki()` musi więc znać prefiksy formularza: wykrycie formularza to osobna mała funkcja, z której korzystają i `kierunki()`, i klasyfikator. Prefiksy są w ustawieniach.

### 8.4 Zapis decyzji

- Na sprawie: `kategoria`, `regula` (identyfikator reguły, która zdecydowała), `kategoriaReczna` (prawda po ręcznej zmianie), `priorytet` (`wysoki` albo brak).
- W dzienniku działań (7.2): wpis „etykieta, którą system by nadał” przy każdej nowej albo zmienionej kategorii, z wynikiem `probnie`. Przy włączonych etykietach w E3 ten sam wpis staje się prawdziwą zmianą.

### 8.5 Porównanie z ręcznymi etykietami

Wątki w kontakt@ mają już Twoje ręczne etykiety `CRM/1-4` i `Systemy/...`. System czyta listę etykiet (`labels.list`, nazwy po ID) i przy każdej sprawie porównuje swoją kategorię z ręczną etykietą. Odwzorowanie etykiet na kategorie bierze z tabeli w 8.1. Wątek z kilkoma etykietami kategorii jest zgodny, jeśli którakolwiek pasuje. Wątek bez etykiety kategorii nie wchodzi do porównania. Panel w Ustawieniach pokazuje zgodność („61 z 71 zgodnych”) i listę rozbieżności z linkiem do wątku. Na tej liście poprawia się listy słów i nadawców, zanim E3 włączy prawdziwe etykiety.

### 8.6 Przeliczenie istniejących spraw

To samo przeliczenie co w 7.4, z tymi samymi zasadami: nowe pola tak, statusy od zera nie. Wiadomości pochodzą z Gmaila (metadane), w tempie mieszczącym się w limicie jak przy dzisiejszym przeliczeniu. Ręcznych kategorii jeszcze nie ma, więc nie ma czego chronić.

### 8.7 Panel (E2)

- Lista spraw: znacznik kategorii i filtr po kategorii. Widok „Nieokreślone” jako filtr.
- Karta sprawy: kategoria z możliwością ręcznej zmiany i podpowiedź, która reguła zdecydowała.
- Ustawienia: listy słów i nadawców, nazwy etykiet, zgodność z ręcznymi etykietami.

### 8.8 Kryteria odbioru E2

- Testy jednostkowe na każdą regułę i na przypadki z brief §4 (formularz do siebie, numer albumu, Bcc, masowe w DW, alias dniadaptacyjne@, boty, pracownik uczelni z newsletterem).
- Zero wywołań modyfikujących Gmail w całym E2 (sprawdzone testem na atrapie).
- Po przeliczeniu na produkcji każda sprawa ma kategorię, a raport zgodności dla 71 wątków z `DO ODPOWIEDZI` jest widoczny w panelu.
- Sprawa z formularza ma kontakt z `Reply-To`, nie kontakt@.

## 9. Kolejne etapy: decyzje już podjęte

**E3 etykiety.**
- Mapowanie stanów: `do-odpowiedzi` i `w-toku` → `DO ODPOWIEDZI` w Odebranych; `czeka-na-nich` → `CZEKAMY` (nowa etykieta), archiwum; `zalatwiona` → `ZROBIONE`, archiwum; `pominieta` → etykieta kategorii, archiwum; `do-przejrzenia` → bez etykiety stanu, w Odebranych.
- Synchronizacja w obie strony: watch bez filtra etykiet, `history.list` z `labelAdded` i `labelRemoved`. Zmiany, które system zrobił sam, są rozpoznawane, żeby nie wracały echem.
- Kategorie „bez sprawy” przechodzą w `pominieta`, z wyjątkiem `@ue.wroc.pl`.
- Przed włączeniem: jednorazowe uzgodnienie z obecnymi 71 wątkami w trybie próbnym, z raportem do akceptacji.

**E4 autozwrotka.**
- Numer `SSUEW-RRRR-NNNN` z licznika w transakcji Firestore. Prefiks pochodzi z ustawień. Numer nadawany każdej sprawie z kategorii do obsługi.
- W mailu: numer **nie** w temacie; najwyżej drobny szary dopisek pod stopką, np. `ref. 2026-0142`. Treść bez zdań o numerze i o niezmienianiu tematu. Wersje PL, EN i dwujęzyczna przy niepewności.
- Warunki wysyłki z brief §7.1. Odbiorcą jest adres z `Reply-To` dla formularza. Wysyłka w tym samym wątku z `Auto-Submitted: auto-replied`.
- **Autozwrotka nie jest odpowiedzią człowieka.** Automat statusów musi ją pominąć, inaczej sprawa przeskoczy w `czeka-na-nich`. Licznik czasu pierwszej odpowiedzi też jej nie liczy.
- Domyślnie zwrotka dla `studenci`, `uczelnia`, krótka dla `promocja`, bez zwrotki dla `oferta`. Przełącznik zostaje wyłączony, dopóki Mikołaj nie zatwierdzi treści i nie zostanie uzupełniony link RODO.

**E5 liczby.**
- Kalendarz roboczy: weekendy, polskie święta, przerwy definiowane w panelu.
- SLA per kategoria z brief §6.3 jako wartości domyślne.
- FRT liczy każdą naszą wiadomość człowieka, także z adresu osoby z DW.
- Średnia, mediana i p90, liczone w locie (bez agregatów). Rola `board` widzi statystyki bez danych osobowych.

**E6 digest.** Wysyłka o 8:00 z kontakt@ do czasu założenia it@ (brief §17.7). Sekcje z brief §10 plus „przekazana, w wątku cisza od N dni” (7.4) i alarm o wygasłym watchu. Digest ma być wiadomością, która nie tworzy sprawy w kontakt@, gdy trafi z powrotem do tej skrzynki.

**E7 szablony i szkice.** S1-S12 z dokumentu `kontakt-zarzad-notatka-i-szablony.md` (do dostarczenia przez Mikołaja). Szkice w Gmailu, z osobą z obszaru podpowiedzianą w DW. Akcja zbiorcza na zaznaczonych sprawach tworzy szkice, niczego nie wysyła. Model zostaje Gemini, jak w asystencie, chyba że przy E7 zapadnie inna decyzja. Model nigdy nie dostaje wątków z etykietą `Archiwum/Zarząd 2022-23`.

**E8 przekazanie.** Instrukcja dla zarządu na jedną stronę (Odpowiedz wszystkim, DW do osoby z obszaru, etykiety), `docs/handover.md` (konto kontakt@, Google Cloud `deck-samorzad`, Vercel, delegacje), runbook (wygasły watch, odwołany token, limit zwrotek), retencja 24 miesiące.

## 10. Testy

- Czyste funkcje (klasyfikacja, przekazanie, przełączniki, warunki zwrotki) testowane jednostkowo w Vitest, jak dziś w `lib/skrzynka/*.test.ts`.
- Atrapa klienta `Gmail` liczy wywołania modyfikujące. Testy trybu próbnego sprawdzają, że jest ich zero.
- Przypadki z brief §4 jako zanonimizowane wątki testowe.
- Przed scaleniem: pełne testy, `tsc`, lint, build. Przed wdrożeniem: sprawdzenie w Chrome na produkcji, zgodnie z zasadą „UI sprawdzać na ekranie”.

## 11. Ryzyka

| Ryzyko | Zabezpieczenie |
|---|---|
| Reguła chowa sprawę od uczelni | reguła 7 ma pierwszeństwo przed regułami masowymi; w E2 kategoria nie zmienia statusu |
| Osoba z DW odpowiada bez kontakt@ | sprawa zostaje `w-toku` z przekazaniem; digest (E6); instrukcja (E8) |
| Przeliczenie zjada limit Gmaila | tempo jak przy obecnym przeliczeniu, wznowienie po limicie |
| Lepkie `w-toku` z przekazania wisi bez końca | znacznik z liczbą dni na liście; ręczna zmiana statusu działa jak dziś |
| Zmiana Składu po kadencji gubi przypisania | przypisanie jest imieniem; sekcja Zespół pokazuje osoby spoza Składu jako „nieaktualne” |

## 12. Zostawione wykonawcy

- Nazwy pól i kolekcji Firestore, kształt wpisu dziennika, podział na pliki w `lib/skrzynka`.
- Wygląd przełączników, sekcji Zespół i dziennika, w stylu obecnych Ustawień Skrzynki.
- Sposób wyciągnięcia adresu ze zwrotu `mailer-daemon` (wystarczy fragment; brak adresu nie jest błędem).
- Czy `WiadomoscMeta.do` rozdzielić, czy dodać osobne pola To i DW obok.
- Kolejność zadań w planie, pod warunkiem że tryb próbny i atrapa Gmaila powstaną przed klasyfikatorem.

## 13. Dopisek 2026-12-26: E3, E4 i E7 zbudowane

Odstępstwa od §9 i braki:

- Zgoda `gmail.modify` dochodzi osobnym przyciskiem, z zachowaniem kalendarza i Dysku. Rozłączanie skrzynki nie jest potrzebne.
- Poczta wewnętrzna i zwroty (`wewnetrzna`, `blad-doreczenia`) nie trafiają same do Pominiętych. Zwrot oznacza, że nasza odpowiedź nie doszła, więc człowiek ma go zobaczyć.
- Do Pominiętych automat przenosi dopiero wtedy, gdy zapis etykiet naprawdę działa (włączony, bez trybu próbnego, ze zgodą).
- Szablony S1-S12 nie zostały dostarczone. Szkice powstają bez nich.
- Szkice robi się dla zaznaczonych spraw, jedna sprawa na żądanie, bez zadania w tle.

## 14. Dopisek 2026-12-28: E5, E6 i E8 zbudowane

Uproszczenia względem §9:

- Jeden termin, 3 dni robocze, dla wszystkich kategorii. Bez osobnych terminów i bez edytowanych przerw, liczą się tylko weekendy i święta ustawowe. Uczelnia ma zamiast tego wcześniejsze przypomnienie.
- Mierzymy czas do pierwszej odpowiedzi człowieka. Czasu do zamknięcia nie, bo zależy od tego, kiedy ktoś kliknie.
- Osobnego maila z podsumowaniem nie ma. Przypomnienia weszły do „Na dziś” i porannego maila.
- Retencja: sprawy bez ruchu od 24 miesięcy usuwa cron, osoby razem z ostatnią sprawą.
