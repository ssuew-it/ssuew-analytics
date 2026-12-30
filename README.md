# DECK

Prywatne centrum dowodzenia wspierające Wiceprzewodniczącego ds. Strategii i Działań Operacyjnych
**Samorządu Studentów Uniwersytetu Ekonomicznego we Wrocławiu**.

Kokpit z kafelkami, z którego prowadzi się wszystkie działania. Pierwszym i na razie jedynym
działającym modułem jest **SSUEW Analytics** - dashboard analityczny samorządu.

## Moduły

| Kafelek | Co robi | Stan |
|---|---|---|
| **SSUEW Analytics** | Rekrutacje, retencja kohort, KPI rok-do-roku, lejek, korelacje, prognozy, alerty | działa |
| **Orbita** | Co dziś jest priorytetem i od czego zacząć: zadania z etapami, „dziś” liczone wstecz od terminu, gotowy wstęp do rozmowy z Claude | działa |
| **Planer semestru** | Kalendarz semestru, kolizje osób i sal, propozycje zmian od zarządu, tryb wspólnej sesji, rozmowa przy wydarzeniu i podgląd obecności | działa |
| **Strony** | Kliknięcia, wyświetlenia i pozycje nadzorowanych witryn z Search Console | etap 4 |
| **Dziennik Stratega** | Księga przechodnia funkcji: kalendarz obowiązków, luki, wątki w toku, pole do innowacji, strategie, przemyślenia - dopisywana przez kolejne kadencje | działa |

Analytics liczy statystyki **bez zewnętrznych bibliotek matematycznych** - korelacja Pearsona,
test t Welcha, regresja wieloraka OLS i z-score są zaimplementowane od zera
w [`lib/stats.ts`](lib/stats.ts).

## Stack

- **Next.js 16** (App Router) + **React 19** + **TypeScript 5** + **Tailwind CSS 4**
- **Recharts** - wykresy
- **Firebase Auth** - logowanie e-mailem i hasłem, weryfikacja tokenu przez `jose`
- **Arkusze Google + Apps Script** - baza danych bez bazy danych

### Dlaczego taki backend

Aplikacja nie ma własnej bazy. Dane analityczne mieszkają w arkuszu Google, prowadzonym i tak
ręcznie, a [Apps Script](apps-script/README.md) wystawia je jako JSON. Trasy `/api/*` w Next.js
istnieją po to, żeby robić dwie rzeczy, których przeglądarka zrobić nie może: chronić token
do skryptu i cache'ować wolne odpowiedzi (Apps Script odpowiada 1-3 s).

### Region funkcji

[`vercel.json`](vercel.json) przypina funkcje serwera do **Frankfurtu (`fra1`)**. Domyślny
Vercel to Waszyngton (`iad1`): każde kliknięcie leciało wtedy przez Atlantyk i z powrotem,
a Planer pytał Firestore (`eur3`, Europa) z USA - zmierzone ~230 ms na samo zapytanie
i ~1 s na obraz Planera. Użytkownicy, Firestore i arkusz są w Europie; serwer też ma być.

## Asystent D.E.C.K. (Cloudflare, w zapasie Gemini)

Odprawa w kokpicie i czat „Zapytaj D.E.C.K.” oraz „Streść” i „Szkic odpowiedzi” w Skrzynce korzystają z Cloudflare Workers AI
na darmowym poziomie (10 000 neuronów dziennie, odnawia się o 00:00 UTC). Gdy Cloudflare zawiedzie, a jest klucz Gemini, odpowiada Gemini.
Wejście jest jedno: `lib/asystent/model.ts`.
Widzi je wyłącznie właściciel; zarząd ma w tym miejscu panel faktów bez AI.

| Zmienna | Gdzie | Co |
|---|---|---|
| `CLOUDFLARE_ACCOUNT_ID` | `.env.local` i zmienne Vercela (Production) | 32 znaki z panelu Cloudflare: Workers AI, „Use REST API” |
| `CLOUDFLARE_AI_TOKEN` | `.env.local` i zmienne Vercela (Production) | token z tej samej strony, z uprawnieniem tylko do Workers AI |
| `CLOUDFLARE_MODEL` | opcjonalnie | model albo lista po przecinku; domyślnie `@cf/google/gemma-4-26b-a4b-it,@cf/zai-org/glm-4.7-flash` |
| `GEMINI_API_KEY` | `.env.local` i zmienne Vercela (Production) | opcjonalny zapas: klucz z Google AI Studio |
| `GEMINI_MODEL` | opcjonalnie | model albo lista po przecinku, próbowane po kolei; domyślnie `gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-2.5-flash,gemini-flash-lite-latest,gemini-3.8-flash` |

- `npm run gemini -- modele` - modele dostępne na kluczu; `npm run gemini -- proba` - jedno zapytanie ze schematem i czas odpowiedzi.
- Odprawa jest w Firestore `asystent/odprawa` (czyta i pisze tylko serwer; reguły klienta jej nie wpuszczają).
  Kokpit pokazuje zapisaną od razu, a nową liczy w tle (`after()`), najwyżej raz na godzinę i tylko po zmianie danych albo dnia.
- Cloudflare nie uczy modeli na naszych danych, a umowa powierzenia (DPA) jest częścią regulaminu. Dane mogą być przetwarzane poza EOG,
  a przez asystenta Skrzynki przechodzi treść maili, więc Cloudflare powinien być wymieniony w klauzuli RODO Samorządu.
- Do dostawcy AI trafia obraz projektu z imionami i nazwiskami osób z Planera - świadoma decyzja z projektu
  `docs/superpowers/specs/2026-10-02-deck-asystent-kokpit-design.md`. W EOG darmowy poziom podlega warunkom przetwarzania jak płatny.

## Strony (Google Search Console)

Panel `/strony` czyta Search Console kontem serwisowym z `SEARCH_CONSOLE_SERVICE_ACCOUNT` (plik JSON klucza; obecnie konto `deck-strony` w projekcie `deck-samorzad` organizacji samorzad.ue.wroc.pl). Bez tej zmiennej używa `FIREBASE_SERVICE_ACCOUNT`. Osobny projekt, bo projekt Firebase żyje na innym koncie Google. Jednorazowo:

1. Google Cloud, projekt konta serwisowego → APIs & Services → Library → włącz „Google Search Console API”.
2. Search Console każdej strony → Ustawienia → Użytkownicy i uprawnienia → Dodaj użytkownika: `client_email` z konta serwisowego, uprawnienie „Ograniczone”.
3. Strony, których nie ma w Search Console, najpierw tam dodaj i zweryfikuj.

Potem „Dodaj stronę” w panelu. Lista żyje w Firestore `strony/lista` (tylko serwer). Statystyki mają cache 6 h.

## Skrzynka kontakt@ (Gmail)

Moduł 05 łączy się ze skrzynką kontakt@ wewnętrzną aplikacją OAuth w projekcie Google Cloud `deck-samorzad` (organizacja samorzad.ue.wroc.pl). Jednorazowo:

1. `deck-samorzad` → APIs & Services → Library: włącz **Gmail API** i **Cloud Pub/Sub API**.
2. OAuth consent screen: typ **Internal**, zakresy `gmail.readonly` i `gmail.send`.
3. Credentials → Create credentials → OAuth client ID → **Web application**, Authorized redirect URI: `https://ssuew-analytics.vercel.app/api/skrzynka/oauth`. Client ID i secret → `SKRZYNKA_CLIENT_ID`, `SKRZYNKA_CLIENT_SECRET`.
4. Pub/Sub → Topics → Create topic `skrzynka`; Permissions → Add principal `gmail-api-push@system.gserviceaccount.com`, rola **Pub/Sub Publisher**.
5. IAM → Service accounts → Create `skrzynka-push` (bez ról).
6. Temat `skrzynka` → Create subscription: typ **Push**, endpoint `https://ssuew-analytics.vercel.app/api/skrzynka/push`, **Enable authentication** kontem `skrzynka-push`, audience = ten sam endpoint.
7. Vercel (zespół DZIAŁ IT SAMORZĄDU, Production): `SKRZYNKA_CLIENT_ID`, `SKRZYNKA_CLIENT_SECRET`, `SKRZYNKA_ADRES`, `SKRZYNKA_TEMAT`, `SKRZYNKA_PUSH_KONTO`, `SKRZYNKA_KLUCZ`, `CRON_SECRET` (wzory w `.env.example`).
8. D.E.C.K. zalogowanym jako kontakt@ → Skrzynka → **Połącz skrzynkę** → zgoda Google → import 12 miesięcy.

Stan połączenia (z zaszyfrowanym tokenem) leży w Firestore `skrzynka/stan`, sprawy w `skrzynkaSprawy`, kontakty i organizacje w `skrzynkaKontakty` i `skrzynkaOrganizacje` - wszystko tylko dla serwera. Push budzi synchronizację przy każdej zmianie w Odebranych i Wysłanych; gdy zamilknie, co kwadrans robi to budzik strażnika (`dopilnujSkrzynki`); cron raz dziennie odnawia obserwację Gmaila (wygasa po 7 dniach). Kokpit czyta wyłącznie liczniki z Firestore.

Panel `/skrzynka`: zakładki statusów z liczbami, wyszukiwarka (składnia Gmaila, wyniki tylko z zaimportowanych 12 miesięcy), lista spraw i wątek z treścią pobieraną z Gmaila na żywo. HTML maila wyświetla się w ramce bez skryptów i bez zewnętrznych obrazków; załączniki zawsze się pobierają. Ze sprawy: zmiana statusu, przypisanie osoby ze Składu zarządu (Planer → Skład), „Pomiń” i „Pomiń zawsze” (adres; domena tylko dla organizacji). Lista czyta pole `klucz` (`status|czas|id`) - bez indeksu złożonego w Firestore.

Odpowiedź z widoku sprawy idzie z kontakt@ jako „Samorząd Studentów UEW” w tym samym wątku - do Reply-To albo nadawcy ostatniej ich wiadomości (okno pokazuje adresata) - ze stopką z Ustawień; załączniki łącznie do 4 MB (limit żądania funkcji Vercela to 4,5 MB). Zgoda Google bez uprawnienia do wysyłki jest odrzucana przy połączeniu. Zakładki Kontakty i Organizacje: karta osoby albo organizacji z jej sprawami; nazwę i typ organizacji zmienia się na karcie, synchronizacja tego nie nadpisuje. Ustawienia: stopka, listy „zawsze pomijaj” (domeny skrzynek prywatnych i studentów odrzucane) i „Rozłącz” - odwołuje dostęp w Google, opcjonalnie usuwa sprawy, kontakty i organizacje (koniec kadencji). Po „Rozłącz” bez usuwania ponowne połączenie robi import od nowa.

Asystent: odprawa i czat widzą skrzynkę - liczby spraw, sprawy po terminie (temat, organizacja, dni czekania) i organizacje z ruchem w 7 dni. Bez treści maili i pól z adresami; tematy idą tak, jak są w Gmailu. Bez połączenia albo przy błędzie odczytu sekcji skrzynki nie ma. Odprawa ma obszar „Skrzynka” z odnośnikiem do `/skrzynka`. W widoku sprawy „Streść” i „Szkic odpowiedzi” wysyłają do modelu temat, notatki i treść jednego wątku (bez cytowanych linii „>” z wersji tekstowej, do 20 000 znaków od końca) - dopiero po kliknięciu, bez zapisu. Szkic tylko wpisuje się do okna odpowiedzi; miejsca „[do uzupełnienia]” (także pisane wielkimi literami, bez ogonków albo z podpowiedzią po dwukropku) blokują wysyłkę.

Skrzynka 4, etapy E1 i E2 (projekt `docs/superpowers/specs/2026-11-23-deck-skrzynka-4-zgloszenia-design.md`). Zarząd pracuje w Gmailu kontakt@: odpisujemy nadawcy i dodajemy do DW osobę z danego obszaru, a ona odpowiada w tym samym wątku („Odpowiedz wszystkim”). Ustawienia → **Zespół i obszary**: imię ze Składu zarządu i adresy (własny i aliasy). Nasza wiadomość z taką osobą w DW przekazuje jej sprawę: sprawa przechodzi w „W toku” i dostaje przypisanie, a odpowiedź tej osoby w wątku kończy przekazanie. Ręczne przypisanie z panelu ma pierwszeństwo przed automatem. **Przełączniki**: synchronizacja, tryb próbny (domyślnie włączony), asystent; etykiety, autozwrotka i szkice w Gmailu (niżej: E3, E4 i E7). **Reguły kategorii**: klasyfikator nadaje każdej sprawie kategorię (uczelnia, promocja, oferta, studenci, systemy, newslettery, wewnętrzne, zwroty, bez kategorii). Logika jest w `lib/skrzynka/klasyfikacja.ts`, a listy słów, nadawców i nazwy etykiet edytuje się w panelu. W E2 kategoria nie zmienia statusu i niczego nie zmienia w Gmailu: etykietę, którą system by nadał, zapisuje **Dziennik działań** (Firestore `skrzynkaDzialania`, 90 dni, sprząta cron). **Zgodność z etykietami** porównuje kategorie systemu z Twoimi ręcznymi etykietami `CRM/1-4` i `Systemy/...`. Zgłoszenia z formularza (`[Formularz kontaktowy]`, `[Kaizen]`) liczą się jako wiadomość od nadawcy z Reply-To. Po wdrożeniu pierwsze wejście do `/skrzynka` samo przelicza istniejące sprawy do wersji danych 4: dokłada kategorie i przekazania, a statusów nie liczy od zera.

Skrzynka 4, etapy E3, E4 i E7. Wszystko jest domyślnie wyłączone, a w trybie próbnym trafia tylko do Dziennika działań.

- **Zgoda Google**: zakres `gmail.modify` dochodzi osobnym przyciskiem „Pozwól na zmiany w Gmailu” (bez Rozłącz). Zakres musi być wcześniej dodany na ekranie zgody projektu `deck-samorzad`.
- **Automaty i newslettery** trafiają od razu do Pominiętych, także przy wyłączonych etykietach (poczta z `@ue.wroc.pl` nigdy przez regułę).
- **Etykiety (E3)**: Gmail i panel pokazują ten sam stan - `DO ODPOWIEDZI`, `CZEKAMY`, `ZROBIONE` i kategoria. Zmiana działa w obie strony: `ZROBIONE` dodane w Gmailu zamyka sprawę. Sprawy załatwione, newslettery i automaty znikają z Odebranych (poczta z `@ue.wroc.pl` nigdy przez regułę). Zmiany liczy `lib/skrzynka/etykiety.ts` z porównania ze stanem zapamiętanym w `sprawa.gmail`, a wykonuje je tylko `lib/skrzynka/wykonanie.ts`. Nieudane dogania cron. Import i przeliczenie etykiet nie ruszają - od tego jest **Uzgodnienie etykiet** w Ustawieniach: najpierw raport, potem zastosowanie zaznaczonych.
- **Autozwrotka (E4)**: osobna treść dla studenta, uczelni, prośby o promocję i pozostałych nadawców; oferty handlowe, reklamy, automaty, maile do ponad 5 osób i te z kontakt@ tylko w DW nie dostają nic. Raz po pierwszej wiadomości od człowieka, najwyżej raz na 7 dni na adres, z dziennym limitem (jego wyczerpanie widać w „Na dziś”). Włącza się dopiero po zatwierdzeniu treści (z linkiem RODO); każda zmiana treści albo linku cofa zatwierdzenie i ją wyłącza. Sprawa dalej czeka na odpowiedź człowieka. Nowe sprawy dostają numer `SSUEW-RRRR-NNNN`, w mailu widoczny tylko jako drobne `ref. 2026-0142`.
- **Szkice w Gmailu (E7)**: na liście „Do odpowiedzi” i „W toku” zaznaczasz sprawy, a asystent zapisuje szkice w ich wątkach, z osobą z obszaru w DW. Wysyła zawsze człowiek. Wątek, w którym ktoś już pisze, jest pomijany.
- Wątków z `Archiwum/Zarząd 2022-23` D.E.C.K. nie zmienia i nie wysyła do modelu.

Skrzynka 4, etapy E5, E6 i E8.

- **Statystyki (E5)**: `/skrzynka/statystyki`, także dla zarządu, z eksportem do Excela. Czas liczy się w dniach roboczych (bez świąt) od pierwszej wiadomości do pierwszej odpowiedzi człowieka. Termin to 3 dni robocze (`DNI_ALARMU`), ten sam co w autozwrotce. Podział na osoby widzi tylko właściciel, a plik go nie zawiera. Dane do statystyk powstają przy przeliczeniu do wersji 5, które rusza samo przy pierwszym wejściu do `/skrzynka`.
- **Przypomnienia (E6)** w „Na dziś” i porannym mailu: zwroty, uczelnia czekająca od poprzedniego dnia roboczego, cisza przez 5 dni roboczych po przekazaniu i liczba spraw, w których od tygodnia czekamy na odpowiedź (`lib/skrzynka/sygnaly.ts`).
- **Instrukcja i przekazanie (E8)**: `/skrzynka/instrukcja` dla zarządu, `docs/skrzynka/przekazanie.md` dla następnej kadencji. Cron usuwa z D.E.C.K. sprawy bez ruchu od 24 miesięcy, a maili w Gmailu nie rusza.

## Kopia zapasowa całości

Zadanie `/api/kopia/cron` (codziennie 4:00 UTC) raz w tygodniu zapisuje na Dysku kontakt@ plik `deck-kopia-RRRR-MM-DD.json`; nieudaną próbę ponawia następnego dnia, a po 8 dniach bez kopii ostrzega w „Na dziś”. Ręcznie: Skrzynka → Ustawienia → **Zrób kopię teraz** albo **Pobierz plik**. Dysk musi być połączony. Pliki trafiają do folderu **DECK - kopie**, który D.E.C.K. zakłada sam i pamięta po identyfikatorze, więc można go przenieść w dowolne miejsce Dysku.

W pliku są: semestry Planera z wydarzeniami, propozycjami i komentarzami, Dziennik, Orbita, notatki asystenta, sprawozdania, lista stron, ustawienia i organizacje Skrzynki oraz zakładki arkusza. Celowo nie ma: tokenów i kluczy, kodów dostępu, spraw i kontaktów Skrzynki (są w Gmailu), rozmów z asystentem. Listę trzyma `lib/kopia/zbierz.ts` - **nową kolekcję trzeba tam dopisać**. Plik zawiera nazwiska członków, starych kopii D.E.C.K. nie usuwa.

Odtwarzanie bazy: `npm run kopia -- <plik>` tylko porównuje, `--brakujace` dopisuje brakujące dokumenty, `--nadpisz` cofa też zmienione. Wymaga `FIREBASE_SERVICE_ACCOUNT` w środowisku. Arkusz najłatwiej cofnąć w Arkuszach Google (Plik → Historia zmian), kopia jest na wypadek utraty całego pliku.

## Planer: semestry

Każdy miesiąc należy do jednego semestru: zimowy to październik-luty, letni marzec-wrzesień (razem z wakacjami). W nagłówku Planera wybiera się semestr - od pierwszego (`2026Z`) do dwóch następnych po bieżącym - a strzałki miesięcy przechodzą przez granicę semestru. Adres: `/planer?semestr=2026L&miesiac=2027-07`. Wydarzenia mieszkają w `semestry/{id}`; Sesję Operacyjną włącza się osobno w każdym semestrze. Kokpit i asystent widzą bieżący semestr razem z następnym.

## Na dziś i powiadomienia

Lista **Na dziś** na górze kokpitu (tylko właściciel) zbiera to, co wymaga reakcji: sprawy skrzynki po terminie, spóźnione i dzisiejsze etapy Orbity, terminy Dziennika, propozycje i kolizje z Planera, braki danych i alerty Analityki, spadki stron oraz awarie samego systemu. „Zrobione” (na 30 dni) i „Odłóż” zdejmują wiersz z listy, nie zmieniając nic w module. Reguły są w `lib/nadzis/lista.ts`.

Tę samą listę codzienny cron (`/api/skrzynka/cron`, 05:00 UTC; na planie Hobby Vercel uruchamia go w ciągu godziny) wysyła rano mailem z kontakt@ i jako powiadomienie na telefon. Gdy nic nie czeka, nic nie przychodzi. Włącza się to na `/powiadomienia`:

- **Mail**: adres i przełącznik. Mail zawiera też odprawę asystenta i wydarzenia dnia. Synchronizacja skrzynki poznaje go po temacie i nie robi z niego sprawy.
- **Telefon**: na iPhonie (iOS 16.4+) najpierw Safari → Udostępnij → „Do ekranu początkowego”, potem logowanie w aplikacji z ikony i „Włącz na tym urządzeniu”.

Nowych zmiennych środowiskowych nie ma. Klucze VAPID powstają przy pierwszym wejściu na `/powiadomienia` i leżą w Firestore `naDzis/klucze` (prywatny zaszyfrowany `SKRZYNKA_KLUCZ`); zmiana `SKRZYNKA_KLUCZ` wymaga usunięcia tego dokumentu i ponownego włączenia powiadomień na urządzeniach. Pozostałe dane: `naDzis/{decyzje,ustawienia,wysylka}` i `naDzisUrzadzenia`, tylko dla serwera.

## Uzupełnianie Analityki

`/analytics/wpis`: **Czego brakuje** pokazuje luki i pozwala je wpisać na miejscu, **Wklej tabelę** przyjmuje komórki z Excela, Arkuszy Google albo zwykły tekst. Przed zapisem widać, co jest nowe, co się zmieni i co ma błąd. `/api/import` czyta arkusz na świeżo, więc ponowne wklejenie niczego nie dubluje. Reguły rozpoznawania: `lib/import`.

## Kokpit: start, Ctrl+K, mapa, raport, prezentacja, sprawozdanie, film

- **Poranny start** gra raz dziennie na urządzenie (`localStorage`), tylko gdy coś czeka; dotknięcie lub klawisz pomija.
- **Czysty pokład**: pusta lista „Na dziś” dolicza dzień do serii (`naDzis/seria`). Weekend serii nie przerywa.
- **Ctrl+K** (na telefonie „Szukaj” w kokpicie): ekrany, wydarzenia, a dla właściciela także Orbita, Dziennik i Skrzynka. „dodaj zebranie 12 marca” otwiera wypełniony formularz w Planerze; zapisuje dopiero człowiek.
- **`/mapa`**: moduły i otwarte sprawy z listy „Na dziś”. Tylko właściciel.
- **`/raport`**: ostatnie 7 dni i 7 następnych, z drukiem do PDF. Tylko właściciel; tematy maili nie trafiają do raportu, więc można go pokazać zarządowi.
- **`/prezentacja`**: liczby z Analityki na rzutnik, strzałki przełączają plansze. Także dla zarządu.

- **`/sprawozdanie`**: szkic za semestr albo rok z tych samych modułów, do poprawienia, skopiowania i druku. Zapisują się tylko zmienione sekcje (Firestore `sprawozdania/{okres}`), reszta dalej idzie za danymi. Tylko właściciel.
- **`/film`**: te same liczby jako minutowy film z muzyką. Ujęcie powstaje tylko wtedy, gdy są dane. Tła i muzyka: `public/klipy` (Higgsfield), bez danych Samorządu. Tylko właściciel.

Animacje wyłączają się przy systemowym ograniczeniu ruchu.

## Planer → Kalendarz Samorządowicza

Przycisk **Wyślij do Kalendarza Samorządowicza** w Planerze (tylko właściciel) przenosi wydarzenia z kategorii Komisje, SSUEW, Projekty i Wydarzenia UE do głównego kalendarza kontakt@ (udostępnionego Działaczom jako Kalendarz Samorządowicza). Zebrania, Aplikacje i Inne nigdy tam nie trafiają. Wysyłka dotyczy jednego miesiąca bieżącego albo następnego semestru, wybieranego w oknie (domyślnie następny miesiąc). Najpierw podsumowanie (przejmę / dodam / zmienię / usunę) z polem wyboru przy każdej pozycji; odznaczone są pomijane tylko w tej wysyłce. Zapis dopiero po „Wyślij zaznaczone”, a serwer wykonuje tylko pozycje zaznaczone i nadal aktualne; Google nikogo nie powiadamia (`sendUpdates=none`), bez uczestników i bez osób z Planera.

Wydarzenia D.E.C.K. mają znacznik w `extendedProperties.private` (`deck`, `deckId`, `deckSemestr`) - tylko je D.E.C.K. zmienia i usuwa. Ręczny wpis z tym samym tytułem (bez wielkości liter) i dniem startu D.E.C.K. **przejmuje** (dostaje znacznik) zamiast dublować; gdy pasuje więcej niż jeden ręczny wpis, wydarzenie ląduje w „Do sprawdzenia ręcznie” i nic nie jest dodawane. Godzina nieustalona = wydarzenie całodniowe z dopiskiem „(godzina do ustalenia)”. Ponowne kliknięcie po częściowej porażce dosyła tylko brakujące.

Jednorazowo:

1. `deck-samorzad` → APIs & Services → Library: włącz **Google Calendar API**.
2. OAuth consent screen: dodaj zakres `calendar.events` (sam kalendarz i jego udostępnienie zostają nietknięte).
3. D.E.C.K. jako kontakt@ → Skrzynka → Ustawienia → **Połącz kalendarz**. Ten sam adres powrotu co skrzynka; zgoda dokłada kalendarz do zgody Gmaila (`include_granted_scopes`), skrzynka nie łączy się od nowa. Zgoda bez uprawnień Gmaila jest odrzucana, żeby skrzynka nie straciła dostępu.

## Zespół IT

Strona `/it` (tylko właściciel) pokazuje stan organizacji `ssuew-it`: PR-y do sprawdzenia, gałęzie z pracą bez PR, wyniki testów i skróty do dokumentacji. `/it/zasady` to jedna strona zasad do wydruku.

- „Na dziś” i poranny mail przypominają o PR czekającym 2 dni, PR zatwierdzonym, a niescalonym, gałęzi bez PR od 7 dni i nieudanych kontrolach (testy, wdrożenie) na gałęzi głównej.
- Dane daje jedno zapytanie GraphQL (`lib/it/dane.ts`), pamiętane 5 minut. Wymaga `GITHUB_ODCZYT`: fine-grained token z dostępem **Public repositories** i bez innych uprawnień. D.E.C.K. niczego na GitHubie nie zmienia.
- Karta projektu (opiekun, zastępca, data przeglądu) jest w Firestore `zespolIt/karty`; po 180 dniach od przeglądu przypomina o sobie w „Na dziś”. Zadania na start to zgłoszenia z etykietą `na-start`.
- `/it/wdrozenia` składa dziennik z opisów commitów na gałęziach głównych z 30 dni (najwyżej 30 na projekt). Pomija `docs`, `ci`, `test`, `chore`, `build`, `refactor` i `style`.
- Mapa na `/it` pokazuje stan projektów i ich narzędzia. Strona, GitHub i Vercel dopisują się same; linki do Supabase, Dysku i arkuszy wpisuje się na karcie projektu.
- `/zglos` to publiczny formularz (bez logowania, 8 zgłoszeń na kwadrans z adresu IP). Zgłoszenia czekają w Firestore `zgloszeniaIt`, na GitHuba przenosi je człowiek, a zamknięcie usuwa je razem z kontaktem.
- Tablica zadań na `/it` (`zespolIt/zadania`, do 200 zadań): trzy kolumny, przypinanie, przycisk „Przypnij” przy PR i sprawach z GitHuba. Terminy do 3 dni naprzód trafiają do „Na dziś” i odprawy. Skończone znikają po 14 dniach.
- `/it/dostepy` (`zespolIt/dostepy`) mówi, kto ma do czego dostęp. Bez haseł. Przypomina 30 dni przed wygaśnięciem.
- `/it/odprawa`: w poniedziałek poranny cron wysyła mail na zapisane adresy. Pusta lista go wyłącza.
- Dziennik awarii to zgłoszenia z etykietą `awaria`, które zakłada i zamyka strażnik w repozytorium `ssuew-it/.github`.
- `/centrum` to mapa na telewizor, bez logowania: pokazuje wyłącznie dane z publicznego GitHuba (stany stron, liczbę PR, opisy commitów), nigdy kart projektów. Odświeża się co minutę, wdrożenie wysyła impuls do planety. Samą siebie przeładowuje co 12 godzin.
- Logotypy leżą w `public/logotypy`, a przypisuje je `components/ui/Logotyp.tsx`. Projekt bez wpisu dostaje ikonę.
- `/status` to publiczna strona stanu usług z awarii zapisanych przez strażnika. Gdy strażnik milczy ponad 3 godziny, mówi „nie wiemy”, a nie „działa”. Listę usług trzyma `lib/status/uslugi.ts` i musi się zgadzać ze `strony.json` strażnika.
- Puls: strażnik zapisuje czasy odpowiedzi w `pomiary.json` na gałęzi `pomiary` w `ssuew-it/.github`. „Zwalnia” znaczy: mediana ostatnich trzech pomiarów jest ponad dwa razy większa niż zwykle i co najmniej o 0,7 s dłuższa (`lib/status/puls.ts`).
- Alarm na telefon: po każdym obiegu strażnik woła `POST /api/it/alarm`. Trasa nie ma hasła, bo niczego nie bierze od wołającego - awarie czyta z GitHuba, a w Firestore `zespolIt/alarm` pamięta, o czym telefon już wie. Wyłącznik jest w `/powiadomienia`.
- Skróty do dokumentacji trzyma `lib/it/dokumentacja.ts`, zasady `lib/it/zasady.ts`. Nowe repozytorium pojawia się samo, skróty trzeba dopisać.

## Dziennik Stratega

Strona `/dziennik` (tylko właściciel, czyli konto kontakt@) to księga, którą każda kolejna osoba na funkcji przejmuje i dopisuje. Działy: **Najbliższe** (kalendarz pracy w oknie 30 dni), **Kalendarz pracy** (obowiązki z terminem rocznym, kto z nich rozlicza, ile tygodni wcześniej zacząć), **Luki**, **Wątki w toku**, **Pole do innowacji**, **Strategie** (dokument, okres, status, uchwała, cele) i **Przemyślenia**.

- Konto jest wspólne, więc autor przedstawia się przy **Rozpocznij kadencję**. Wpisy otwartej kadencji można poprawiać i usuwać; wpisy kadencji zamkniętych tylko komentować (stan: aktualne / przejmuję / zamknięte / nieaktualne, przy strategii stan każdego celu). Nic nie znika - zamknięte lądują zwinięte.
- **Przekaż księgę** zapisuje kopię na Dysku i dopiero wtedy zamyka kadencję (bez udanej kopii nic się nie zamyka; nie da się tego cofnąć). **Zapisz kopię** działa w każdej chwili; gdy Dysku nie ma, **Pobierz plik** daje tę samą księgę jako HTML.
- Dane: `dziennikKadencje`, `dziennikWpisy`, wskaźnik `dziennik/stan` - tylko przez Admin SDK; otwarcie i zamknięcie kadencji to transakcja, więc otwarta jest najwyżej jedna. Asystent dostaje wyłącznie terminy kalendarza pracy z 30 dni (bez treści wpisów).

Jednorazowo, dla kopii na Dysku:

1. `deck-samorzad` → APIs & Services → Library: włącz **Google Drive API**.
2. OAuth consent screen: dodaj zakres `drive.file` (D.E.C.K. widzi tylko pliki, które sam utworzył).
3. D.E.C.K. jako kontakt@ → Skrzynka → Ustawienia → **Połącz Dysk**. Jak przy kalendarzu: ten sam adres powrotu, zgoda dokładana do zgody Gmaila (`include_granted_scopes`), zgoda bez uprawnień Gmaila odrzucana. Po zgodzie wracasz do Dziennika.

## Orbita

Strona `/orbita` (tylko właściciel, konto kontakt@) odpowiada rano na dwa pytania: co dziś jest priorytetem i od czego zacząć. Zadanie ma termin (albo „kiedyś”) i etapy; każdy etap ma cel, punkt startu („zacznij od”), materiały, warunek „gotowe”, długość w dniach i rodzaj: praca albo czekanie na innych (np. konsultacje RUSS i KR).

- **Dziś** liczy się wstecz od terminu: zapas = dni do ostatniego bezpiecznego startu bieżącego etapu. Na „dziś” trafia to, czemu zapas się skończył (najwyżej 3 widoczne); gdy nic się nie pali - najbliższy etap jako podpowiedź. Konsultacje w toku są w „Czekam”, nie w zaległościach.
- **Dokument normatywny** daje gotowy szkielet: Koncepcja 3 dni, Projekt 7, Konsultacje 14 (czekanie), Poprawki 3, Przyjęcie 7. Gdy etapy nie mieszczą się przed terminem, formularz ostrzega, a **Dopasuj** skraca pracę, nie ruszając konsultacji.
- **Kopiuj do Claude** składa z pól zadania wstęp do rozmowy w claude.ai (cel, kontekst, ustalenia z poprzednich etapów, materiały, warunek „gotowe”). **Zamknij etap** zapisuje wynik (link, ustalenia), który trafia do wstępu następnych etapów.
- Widoki: Dziś, Radar (odległość od środka = zapas; na telefonie lista), Lista (edycja, ponowne otwarcie ostatniego zamkniętego etapu, usuwanie).
- Z Dziennika: przy obowiązkach kalendarza pracy **Weź do Orbity** tworzy zadanie z najbliższym terminem; gdy jest już otwarte zadanie na to wystąpienie - „w Orbicie”.
- Dane: kolekcja `orbitaZadania` (etapy w dokumencie) tylko przez Admin SDK. Zamknięte etapy zawsze stoją na początku listy - pilnuje tego serwer. Asystent dostaje etapy na dziś i czekające (bez kontekstu, materiałów i wyników).

## Uruchomienie

```bash
npm install
cp .env.example .env.local   # i uzupełnij - patrz niżej
npm run dev
```

Aplikacja wystartuje na [http://localhost:3000](http://localhost:3000).

Bez skonfigurowanego arkusza Analytics działa na danych historycznych SSUEW zaszytych
w [`lib/useAnalyticsData.ts`](lib/useAnalyticsData.ts) i oznacza to w interfejsie.

### Konfiguracja

**Firebase** - załóż projekt na [console.firebase.google.com](https://console.firebase.google.com),
w *Authentication → Sign-in method* włącz **E-mail/hasło**, a z *Project settings → Your apps*
przepisz `apiKey`, `authDomain` i `projectId` do `.env.local`. Dwa konta zakładasz ręcznie
w *Authentication → Users* - rejestracja własna jest wyłączona.

**Dwie drogi wejścia.** Konto z hasłem mają dwie osoby: `DECK_OWNER_EMAIL` (pełne uprawnienia,
jako jedyny widzi Orbitę) i `DECK_BOARD_EMAILS`. Reszta zarządu wchodzi **kodem** z zakładki
`kody` w arkuszu - kod wiąże się z przeglądarką przy pierwszym użyciu i od tej pory tylko ona
nim wejdzie. Kod zawsze daje rolę `board`; pełne uprawnienia wymagają hasła.
Ustawienie `aktywny` na `FALSE` (albo usunięcie wiersza) kończy też trwające sesje tego kodu,
najpóźniej po kilku minutach. Imię pod komentarzami i propozycjami bierze się z kolumny
`etykieta`. Z jednego adresu można pomylić kod 20 razy na kwadrans.

**`DECK_SESSION_SECRET`** podpisuje bilety sesji kodowych. Minimum 32 znaki - bez niego
aplikacja odmawia działania zamiast po cichu wpuszczać kogokolwiek.

**Arkusz** - sześć kroków w [`apps-script/README.md`](apps-script/README.md). Skrypt sam zakłada
zakładki i wgrywa dane historyczne.

**Firestore** (dla Planera) - konsola Firebase → *Firestore Database* → *Create database*
→ tryb **produkcyjny**, lokalizacja **eur3**. Lokalizacji nie da się później zmienić. Reguły
wklej z [`firestore.rules`](firestore.rules). Reguły sprawdzają adres e-mail wprost z tokenu,
więc nie trzeba żadnych własnych oświadczeń ani Admin SDK - ale **te same dwa adresy muszą być
w `firestore.rules` i w zmiennych Vercela**. Zmieniasz w jednym miejscu, zmień i w drugim.

**`FIREBASE_SERVICE_ACCOUNT`** jest **wymagany**. Bez niego zarząd nie zobaczy Planera ani nie
zgłosi żadnej propozycji: osoby wchodzące kodem nie mają konta Firebase, więc reguły Firestore
ich nie wpuszczą i cały ich ruch idzie przez `/api/planer`. Konto właściciela działa bez tego,
bo pisze do Firestore wprost.

## Struktura

```
app/
  page.tsx            kokpit DECK
  analytics/          moduły analityczne (własna powłoka z sidebarem)
  api/                trasy danych i sesji
  login/              logowanie Google
components/
  deck/               kafelki kokpitu
  planer/             kalendarz semestru
  modules/            widoki modułów analitycznych
  ui/                 wspólne komponenty i powłoka
lib/
  stats.ts            ręcznie pisana statystyka
  gas/                klient Apps Script
  auth/               tożsamość, role, strażnik tras
  planer/             daty, kolizje, semestry - czyste funkcje
  firebase/           inicjalizacja Firestore
firestore.rules       reguły bezpieczeństwa bazy (wersjonowane tutaj)
apps-script/
  Kod.gs              backend na Arkuszach (wersjonowany tutaj)
docs/
  superpowers/        projekty i plany wdrożeń
  archiwum/           schemat wycofanej bazy Supabase
```

## Uwaga metodologiczna

Analizy opierają się na niewielkiej liczbie obserwacji (kilka-kilkanaście edycji), dlatego
prognozy i istotności statystyczne należy traktować **orientacyjnie**, jako wsparcie decyzji,
a nie twardy dowód. Wartości p są przybliżane progowo, a modele sygnalizują niskie dopasowanie
w polach `warning`.

## Skrypty

| Komenda | Działanie |
|---|---|
| `npm run dev` | serwer deweloperski |
| `npm run build` | build produkcyjny |
| `npm run start` | uruchomienie buildu |
| `npm run lint` | ESLint |
| `npm test` | vitest, oba projekty |
| `npx vitest run --project serwer` | logika i trasy API (`*.test.ts`), bez przeglądarki - szybkie |
| `npx vitest run --project ekran` | komponenty (`*.test.tsx`) w jsdom |
