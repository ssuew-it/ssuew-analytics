# Brief dla Claude Code: CRM i obsługa zgłoszeń dla skrzynki kontakt@samorzad.ue.wroc.pl

> Kopia briefu wklejonego 2026-11-23. Źródło wymagań dla `docs/superpowers/specs/2026-11-23-deck-skrzynka-4-zgloszenia-design.md`.
> Tam, gdzie projekt mówi inaczej (rozbudowa D.E.C.K. zamiast nowego repo, numer sprawy poza tematem, praca przez DW), obowiązuje projekt.

Wersja: 22.11.2026. Autor: Mikołaj Radliński (Wiceprzewodniczący ds. Strategii i Działań Operacyjnych, SSUEW), przygotowane z Claude.

## 0. Jak używać tego dokumentu (instrukcja dla Claude Code)

1. Przeczytaj całość, zanim cokolwiek napiszesz. Sekcje 1–4 to kontekst, 5–14 to specyfikacja, 15–16 to plan etapów i kryteria odbioru, 17 to otwarte decyzje.
2. Najpierw przedstaw krótki plan (architektura, struktura repo, kolejność etapów) i zadaj maksymalnie kilka pytań z sekcji 17, na które nie ma domyślnej odpowiedzi. Potem pracuj etapami.
3. Pracuj w małych, odwracalnych krokach: migracje SQL w repo, feature flagi, tryb „dry-run” dla każdej akcji, która dotyka skrzynki.
4. Niczego nie wysyłaj z prawdziwej skrzynki, dopóki Mikołaj nie zatwierdzi treści zwrotek i nie włączy flagi. Do testów użyj osobnego adresu testowego.
5. Dane osobowe studentów są w grze (patrz sekcja 13). Traktuj to jako wymaganie, a nie dodatek.
6. Wszystko, co nie jest tu rozstrzygnięte, ma w sekcji 17 proponowaną wartość domyślną. Jeśli nie ma odpowiedzi, użyj domyślnej i opisz to w README.

## 1. Kontekst organizacji

- **SSUEW** to Samorząd Studentów Uniwersytetu Ekonomicznego we Wrocławiu. Zarząd liczy ok. 10 osób i **zmienia się co roku**. To najważniejszy fakt projektowy: wiedza o tym, kto napisał, co obiecano i na jakim etapie jest sprawa, ginie przy zmianie zarządu.
- Skrzynka **kontakt@samorzad.ue.wroc.pl** jest publicznym adresem samorządu: formularz kontaktowy na stronie, prośby studentów, korespondencja z uczelnią, zewnętrzne prośby o promocję, oferty handlowe. Jest też używana jako adres techniczny (kody Vercel/GitHub, Supabase, MailerLite, Search Console).
- Wydarzenia i projekty, które generują ruch: **Dni Adaptacyjne** (obowiązkowe dla pierwszego roku; po nich fala próśb o uznanie obecności), **Adapciak**, **GradUEtion**, **Juwenalia**, **TEDxUEW**, newsletter miesięczny (MailerLite, 3 listy).
- Stos zespołu: **Next.js (App Router), React, TypeScript, Supabase, Vercel**. Kod żyje w organizacji GitHub **ssuew-it** (Dział IT Samorządu). Istniejące repo: `ssuew-it/samorzad-uew` (strona samorządu). Nowe repo CRM ma trafić do tej samej organizacji, żeby przetrwało zmianę zarządu.
- Mikołaj prowadzi też RadaStudentów24 (wielodzierżawna platforma dla rad studentów). Jeśli model dobrze się uogólni, CRM może kiedyś stać się jej modułem. **Nie projektuj pod to teraz**, ale nie wpisuj na sztywno nazw „SSUEW” w schemacie bazy (użyj tabeli ustawień organizacji).

## 2. Problem i cele

**Problem:** w skrzynce było ok. 2 000 wątków w Odebranych, brak widoku „co czeka na odpowiedź”, brak numeru sprawy, brak pomiaru czasu reakcji, brak pamięci o kontaktach. Student nie dostaje potwierdzenia, że jego mail dotarł.

**Cele:**
1. Każdy mail od człowieka dostaje **potwierdzenie przyjęcia** (autozwrotka z numerem sprawy).
2. Każda sprawa ma **status, właściciela i termin**; nic nie leży niezauważone.
3. **Przypominajki** (codzienny digest, eskalacje).
4. **Statystyki**: ile maili wpada, średni czas pierwszej odpowiedzi, średni czas załatwienia sprawy, zaległości.
5. **Pamięć CRM**: kontakty, organizacje, historia, decyzje (np. „promowaliśmy ich w 2025”).
6. **Przekazywalność**: nowy zarząd ma dostać działający system i dokumentację, a nie zaczynać od zera.

**Poza zakresem (na teraz):** odpowiadanie merytoryczne bez człowieka, integracja z USOS, obsługa innych skrzynek samorządu, aplikacja mobilna.

## 3. Stan obecny skrzynki (22.11.2026)

Porządki zostały już zrobione ręcznie i przez konektor Gmaila. **Nic nie skasowano.** Archiwizacja to zdjęcie etykiety INBOX.

| Fakt | Wartość |
|---|---|
| Wątków w Odebranych po sprzątaniu | 71 (wszystkie z etykietą `DO ODPOWIEDZI`), wcześniej ok. 2 000 |
| Wątki z etykietą `Archiwum` | ok. 1 500 |
| Wątków łącznie | ok. 2 600, spam: 20 |
| Etykiety kategorii | `CRM/1 Uczelnia i władze`, `CRM/2 Prośby o promocję`, `CRM/3 Oferty handlowe i współpraca`, `CRM/4 Studenci i formularz` |
| Etykiety systemowe | `Systemy/GitHub CI`, `Systemy/Narzędzia i kody`, `Systemy/Google i SEO`, `Newslettery`, `Archiwum`, `Archiwum/Zarząd 2022-23`, `Testy własne`, `ZROBIONE` |
| Etykieta stanu | `DO ODPOWIEDZI` (czerwona) |

ID etykiet w tym koncie (wyłącznie informacyjnie, **rozwiązuj etykiety po nazwie w runtime**): CRM/1 `Label_2`, CRM/2 `Label_3`, CRM/3 `Label_4`, CRM/4 `Label_5`, Systemy/GitHub CI `Label_7`, Narzędzia i kody `Label_8`, Google i SEO `Label_9`, Newslettery `Label_10`, Archiwum `Label_11`, Archiwum/Zarząd `Label_12`, Testy własne `Label_13`, DO ODPOWIEDZI `Label_14`.

Z 71 wątków w Odebranych ok. 55 to CRM/4 (głównie Dni Adaptacyjne), 5 to CRM/1, reszta to pojedyncze sprawy (Juwenalia 2027, MailerLite, formularz Kaizen i inne).

Do wgrania ręcznie przez Mikołaja jest plik filtrów `kontakt-filtry.xml`. Nie jest on zależnością tego projektu, ale reguły z niego są punktem wyjścia do reguł klasyfikatora (sekcja 8).

## 4. Obserwacje z realnej skrzynki (przypadki brzegowe, które system musi obsłużyć)

1. **Formularz kontaktowy ze strony** przychodzi jako mail z `kontakt@samorzad.ue.wroc.pl` **do samego siebie** (temat zaczyna się od `[Formularz kontaktowy]`; podobnie `[Kaizen] Nowa karteczka`). Prawdziwego nadawcę trzeba wziąć z `Reply-To` lub z treści. Autozwrotka do samego siebie to pętla.
2. **Adres studenta zawiera numer albumu** (`202015@student.ue.wroc.pl`). To dane osobowe, które identyfikują człowieka.
3. **Ten sam student pisze kilka razy** (np. dwa wątki z tego samego adresu w tej samej sprawie). Autozwrotka: maksymalnie jedna na nadawcę w oknie czasowym; sprawy powiązane z tym samym kontaktem trzeba umieć scalić.
4. **Fala po wydarzeniu**: po Dni Adaptacyjnych wpadło ok. 35–45 wątków o obecności, nieobecności, kodzie QR, błędach formularza. Wymaga to **grupowania i odpowiedzi szablonem** (akcja zbiorcza), a nie 40 osobnych spraw ręcznych.
5. **Język**: część maili jest po angielsku („Adaptation days”). Zwrotka musi być dwujęzyczna lub wykrywać język.
6. **Maile masowe**: nadawca wysyła do dziesiątków samorządów w DW lub do nas w UDW (Bcc). Brak odpowiedzi automatycznej, brak spraw „w toku”.
7. **Odpowiedzi samorządu wychodzą z aliasu** `dniadaptacyjne@samorzad.ue.wroc.pl` z kopią UDW do kontakt@. System musi rozpoznawać takie wątki jako „już obsłużone przez nas”.
8. **Własna domena `samorzad.ue.wroc.pl`**: adresy członków zarządu i aliasy (np. `rps@`, `dniadaptacyjne@`). To są wewnętrzne wątki, nie zgłoszenia zewnętrzne.
9. **Powiadomienia i boty**: `mailer-daemon`, `noreply`, `notifications@github.com`, kody Vercel i JWK, FedEx. Zero zwrotek, zero spraw.
10. **Pracownicy uczelni** (`@ue.wroc.pl`) wysyłają i prośby wymagające reakcji (sala 2A, BIPS, faktura), i zwykłe zaproszenia do przeczytania. Domena sama nie wystarcza do ustalenia, czy potrzebna jest akcja.
11. **Wiadomości w wątku mogą przychodzić od różnych osób** (student, dziekanat, nasz członek zarządu). Metryki liczymy per wątek, a odpowiedzi rozpoznajemy po nadawcy.

## 5. Koncepcja produktu: sześć warstw

1. **Wizytówka**: nazwa nadawcy „Samorząd Studentów UEW | Kontakt”, stopka HTML, autozwrotka, szablony odpowiedzi.
2. **Obieg sprawy**: numer, status, właściciel, kategoria, termin SLA.
3. **Przypominajka**: digest dzienny, eskalacje zaległości.
4. **Pomiary**: wolumen, czas pierwszej odpowiedzi, czas załatwienia, zaległości, obciążenie.
5. **Pamięć CRM**: kontakty, organizacje, historia, decyzje, notatki wewnętrzne.
6. **Przekazanie**: dokumentacja, role, runbook dla następnego zarządu.

**Zasada nadrzędna: Gmail zostaje interfejsem do pracy z mailami, a baza danych jest źródłem prawdy o sprawach i metrykach.** Statusy są widoczne w Gmailu jako etykiety, więc zarząd może pracować bez nauki nowego narzędzia. Panel służy do przeglądu, statystyk, kontaktów i konfiguracji.

## 6. Cykl życia sprawy

### 6.1 Statusy

`nowa` → `w_toku` → `czeka_na_zewnetrznych` → `zamknieta`. Dodatkowo `zignorowana` (spam, oferty bez decyzji) oraz `scalona` (duplikat innej sprawy).

- Sprawa powstaje przy pierwszej wiadomości zewnętrznego człowieka w nowym wątku (patrz reguły w sekcji 8).
- Kolejna wiadomość od zewnętrznego w wątku ze statusem `zamknieta` **otwiera sprawę ponownie** (`reopened_count`++).
- Pierwsza odpowiedź człowieka z naszej strony ustawia `first_response_at` (autozwrotka się nie liczy).
- Zamknięcie: etykieta `ZROBIONE` w Gmailu albo przycisk w panelu. Obie ścieżki mają ustawiać ten sam stan.

### 6.2 Mapowanie na etykiety Gmaila

| Status w bazie | Etykiety w Gmailu |
|---|---|
| `nowa`, `w_toku` | `DO ODPOWIEDZI` + etykieta kategorii, wątek w Odebranych |
| `czeka_na_zewnetrznych` | zdjąć `DO ODPOWIEDZI`, dodać `CZEKAMY` (nowa etykieta), wątek zarchiwizowany |
| `zamknieta` | `ZROBIONE`, wątek zarchiwizowany |
| `zignorowana` | etykieta kategorii, wątek zarchiwizowany |

Synchronizacja jest **dwukierunkowa**: zmiana etykiety w Gmailu (przez `history.list`) aktualizuje bazę, a zmiana statusu w panelu aktualizuje etykiety.

### 6.3 SLA (wartości domyślne, do zatwierdzenia przez Mikołaja)

| Kategoria | Termin pierwszej odpowiedzi | Termin zamknięcia |
|---|---|---|
| CRM/1 Uczelnia i władze | 1 dzień roboczy | 5 dni roboczych |
| CRM/4 Studenci i formularz | 2 dni robocze | 7 dni roboczych |
| CRM/2 Prośby o promocję | 5 dni roboczych (decyzja) | 10 dni roboczych |
| CRM/3 Oferty handlowe | brak (odpowiedź opcjonalna) | brak |

Liczymy w **dniach roboczych** (Europe/Warsaw, bez weekendów i polskich świąt) z możliwością zdefiniowania „przerw” (np. sesja, ferie), kiedy zegar stoi. Terminy muszą być konfigurowalne w bazie i przez panel.

## 7. Autozwrotka

### 7.1 Kiedy wysyłamy (wszystkie warunki muszą być spełnione)

- Nowa sprawa utworzona z wiadomości człowieka (kategorie CRM/4, CRM/1, i opcjonalnie CRM/2).
- Nadawca (po uwzględnieniu `Reply-To` z formularza) **nie** jest: własną domeną, botem (`noreply`, `no-reply`, `mailer-daemon`, `postmaster`, `notifications`), listą dyskusyjną.
- Wiadomość **nie ma** nagłówków: `List-Unsubscribe`, `List-Id`, `Precedence: bulk|list|junk`, `Auto-Submitted` różnego od `no`, `X-Auto-Response-Suppress`.
- Adres odbiorcy był **w polu To lub Cc**, nie w Bcc (maile masowe w UDW pomijamy).
- Do tego samego adresu nie wysłano zwrotki w ostatnich **7 dniach** (tabela `autoreply_log`).
- Globalna flaga `AUTOREPLY_ENABLED` jest włączona, a dzienny limit zwrotek (np. 200) nie został przekroczony. Przekroczenie limitu to alarm w digeście, nie cichy stop.

### 7.2 Jak wysyłamy

- Z `kontakt@samorzad.ue.wroc.pl`, **w tym samym wątku** (`In-Reply-To`, `References`, `threadId`), z nagłówkiem `Auto-Submitted: auto-replied` (RFC 3834).
- Temat zawiera numer sprawy: `Re: <oryginalny temat> [SSUEW-2026-0142]`. Odpowiedzi studenta z numerem w temacie trafiają do tej samej sprawy, nawet gdy zmieni się wątek.
- Format numeru: `SSUEW-<rok>-<czterocyfrowy numer kolejny>`, generowany sekwencją w bazie (bez dziur wyjątkowo istotnych, ale unikalny).

### 7.3 Szkice treści (do zatwierdzenia i dopracowania)

Wersja dla studentów i uczelni (PL):

> Dziękujemy za wiadomość do Samorządu Studentów Uniwersytetu Ekonomicznego we Wrocławiu.
>
> Twoje zgłoszenie ma numer **{{ticket_id}}**. Odpowiemy w ciągu {{sla_days}} dni roboczych. Jeśli sprawa jest pilna lub dotyczy {{faq_topic}}, zajrzyj najpierw tutaj: {{faq_link}}.
>
> Kolejne wiadomości w tej sprawie wysyłaj, odpowiadając na tego maila i nie zmieniając tematu.
>
> Samorząd Studentów UEW
> {{stopka}}
> *Administratorem danych jest SSUEW. Informacje o przetwarzaniu danych: {{link_rodo}}.*

Wersja angielska analogicznie (wykrywanie języka po treści lub po domenie/temacie; przy niepewności wysyłamy dwujęzyczną).

Wersja dla organizacji zewnętrznych z prośbą o promocję (CRM/2, jeśli zarząd zdecyduje, że ją wysyłamy): potwierdzenie przyjęcia i informacja, że **nie każda prośba kończy się odpowiedzią** oraz że o decyzji poinformujemy w razie publikacji.

Oferty handlowe (CRM/3): **domyślnie bez zwrotki**.

Zwrotki są przechowywane w tabeli `templates` (PL/EN), edytowane w panelu, z podglądem i zmiennymi.

## 8. Klasyfikacja

Dwie warstwy. **Reguły deterministyczne mają pierwszeństwo**, LLM tylko tam, gdzie reguły nie rozstrzygają. Każda decyzja jest logowana (wątek, wynik, reguła lub model, pewność, czas).

### 8.1 Reguły (kolejność ma znaczenie)

1. Nadawca z `samorzad.ue.wroc.pl` (wewnętrzny) → sprawa **nie** powstaje, kontekst dla istniejącej sprawy (np. nasza odpowiedź).
2. Boty i systemy: `notifications@github.com` → `Systemy/GitHub CI`; `system@vercel.com`, `supabase`, `mailerlite`, `resend`, `fedex`, `jwk26` i kody weryfikacyjne → `Systemy/Narzędzia i kody`; `sc-noreply@google.com` i podobne → `Systemy/Google i SEO`. Wszystko archiwizowane, **bez spraw**.
3. `mailer-daemon` / `postmaster` → alert „błąd doręczenia” w digeście (z adresem, którego dotyczy), bez sprawy.
4. Nagłówek `List-Unsubscribe` lub kategoria Gmaila `promotions` → `Newslettery`, archiwizacja.
5. Temat zaczyna się od `[Formularz kontaktowy]` lub `[Kaizen]` → `CRM/4`, nadawca z `Reply-To`.
6. Nadawca z `student.ue.wroc.pl` → `CRM/4`.
7. Nadawca z `ue.wroc.pl` (pracownicy) → `CRM/1`. Priorytet wysoki, jeśli adresat jest w polu To (a nie w dużej liście).
8. Słowa kluczowe prośby o promocję („prośba o udostępnienie”, „prośba o przekazanie”, „rozpowszechnienie”, „ankieta”, „zaproszenie”) → `CRM/2`.
9. Słowa kluczowe oferty („propozycja współpracy”, „oferta”, „współpraca”) lub wielu adresatów z innych samorządów w DW → `CRM/3`.
10. Reszta → kolejka „do ręcznego triage” (sprawa utworzona z kategorią `nieokreślona`, wywoływany LLM).

### 8.2 LLM (Claude API) jako uzupełnienie

- Zadania: kategoria przy niejednoznacznych przypadkach, **krótkie streszczenie** (2 zdania), **wykrycie terminu** (deadline), adresat prośby o promocję (studenci / doktoranci / pracownicy), czy komercyjne, język, **priorytet** i **temat sprawy** (np. „Dni Adaptacyjne – obecność”).
- Wyjście jako ściśle zwalidowany JSON (schemat Zod). Przy niskiej pewności lub błędzie walidacji: kolejka ręczna, bez zgadywania.
- **Minimalizacja danych w promptach**: wysyłamy temat, nadawcę (zanonimizowanego do kategorii domeny, gdy to możliwe) i skróconą treść. Nie wysyłamy załączników. **Nigdy** nie przetwarzamy etykiety `Archiwum/Zarząd 2022-23` (kadry, sprawy dyscyplinarne).
- Wszystkie wywołania są logowane z liczbą tokenów i kosztem. Dzienny budżet jest konfigurowalny.

### 8.3 Szkice odpowiedzi

System tworzy **szkice (drafty) w Gmailu**, nigdy nie wysyła treści merytorycznych automatycznie. Szablony S1–S12 (opis w osobnym dokumencie `kontakt-zarzad-notatka-i-szablony.md`):

| Kod | Zastosowanie |
|---|---|
| S1 | potwierdzenie i przekazanie sprawy |
| S2 | sprawa dydaktyczna lub egzaminacyjna |
| S3 | udział w Adapciaku (zasada pełnoletności, Regulamin) |
| S4 | Dni Adaptacyjne: nieobecność, QR, uznanie obecności |
| S5 | voucher lub nagroda |
| S6 | prośba o promocję przyjęta |
| S7 | prośba o promocję odrzucona |
| S8 | oferta odrzucona |
| S9 | oferta: zainteresowanie |
| S10 | merch |
| S11 | zmiana starosty |
| S12 | rodzic lub osoba trzecia |

Tabela `templates` przechowuje wersje PL/EN. Zmienne: imię, numer sprawy, termin, link do FAQ, nazwa właściciela sprawy.

### 8.4 Akcje zbiorcze (ważne po wydarzeniach)

Panel musi umieć: zaznaczyć wiele spraw z jednej kategorii/tematu → **zastosować jeden szablon do wszystkich** (tworzy drafty, każdy wątek osobno, w trybie przeglądu przed wysłaniem) → zamknąć je hurtowo. To rozwiązuje problem fali po Dniach Adaptacyjnych.

## 9. Pomiary (definicje, żeby liczby były uczciwe)

| Metryka | Definicja |
|---|---|
| **Wpływ (volume)** | liczba nowych spraw zewnętrznych na dzień, tydzień, miesiąc, w podziale na kategorię |
| **Czas pierwszej odpowiedzi (FRT)** | od pierwszej wiadomości zewnętrznej w sprawie do pierwszej wiadomości **człowieka z naszej strony**; **autozwrotka i wiadomości `Auto-Submitted` nie liczą się**. Mierzony w dniach roboczych/godzinach roboczych (konfiguracja) |
| **Czas załatwienia (TTR)** | od utworzenia sprawy do `closed_at`; sprawy otwarte ponownie liczone od pierwszego otwarcia, a wzrost `reopened_count` jest osobną metryką |
| **Zaległości (backlog)** | liczba spraw `nowa` i `w_toku` na dziś; podział na „w terminie / po terminie” |
| **Wiek spraw** | rozkład: 0–2, 3–5, 6–10, >10 dni |
| **Zgodność z SLA** | odsetek spraw z FRT i TTR w terminie, per kategoria |
| **Obciążenie** | liczba otwartych spraw na właściciela |
| **Powtórki** | odsetek spraw ponownie otwartych oraz kontaktów z >1 sprawą w 30 dni |
| **Top tematy** | grupowanie po temacie nadanym przez klasyfikator (kandydaci na FAQ i nowe szablony) |

Podajemy **średnią i medianę oraz percentyl 90** (średnia sama w sobie jest myląca przy fali maili po wydarzeniach). Wszystkie liczby da się filtrować po okresie, kategorii, właścicielu i wydarzeniu (tag, np. „Dni Adaptacyjne 2026”).

## 10. Przypominajki

- **Digest codzienny** o 8:00 (Europe/Warsaw) mailem do Mikołaja i wskazanych osób: nowe sprawy, sprawy po terminie, sprawy bez właściciela, alerty (błąd doręczenia, awarie CI 3+ w 24 h, limit zwrotek, błędy synchronizacji).
- **Eskalacje**: 1 dzień przed terminem SLA przypomnienie do właściciela; po terminie powiadomienie do Mikołaja; `czeka_na_zewnetrznych` bez ruchu 7 dni → przypomnienie „dopytać”.
- Kanały: e-mail (obowiązkowy). Opcjonalnie: karta w Trello lub zadanie w Todoist (Mikołaj używa obu; do wyboru w ustawieniach), webhook na Discord/Slack, jeśli zarząd go ma.
- Konfigurowalne cisze (weekendy, przerwy akademickie).

## 11. Model danych (Supabase / Postgres), propozycja

Wszystkie tabele z `org_id` (do ewentualnej wielodzierżawności), Row Level Security włączone, daty `timestamptz`, strefa wyświetlania Europe/Warsaw. Poniżej zarys, a nie finalny SQL.

```sql
-- organizacje i użytkownicy
organizations(id, name, slug, settings jsonb)
members(id, org_id, user_id, email, display_name, role)  -- role: admin | member | viewer

-- kontakty i organizacje zewnętrzne
contacts(id, org_id, email unique per org, display_name, domain, segment, relationship_status,
         external_org_id, first_seen_at, last_seen_at, notes, is_blocked)
external_orgs(id, org_id, name, domain, type, notes)

-- sprawy
cases(id, org_id, public_id text unique,            -- SSUEW-2026-0142
      gmail_thread_id text unique, subject, category, topic,
      status, priority, owner_id, contact_id,
      opened_at, first_response_at, closed_at, reopened_count,
      sla_first_response_due_at, sla_resolution_due_at,
      decision, event_tag, summary, deadline_date, language, merged_into_id)

-- wiadomości (tylko metadane i krótki fragment)
messages(id, org_id, case_id, gmail_message_id unique, direction,  -- inbound | outbound | auto
         sender, to_addrs, cc_addrs, sent_at, is_human_reply boolean,
         is_autoreply boolean, snippet text, has_attachments boolean)

-- zdarzenia (audyt i do metryk)
case_events(id, case_id, at, actor, type, payload jsonb)   -- status_changed, assigned, label_synced, draft_created, autoreply_sent...

-- konfiguracja
sla_policies(id, org_id, category, first_response_days, resolution_days)
business_calendar(id, org_id, date, kind)                   -- święta, przerwy
templates(id, org_id, code, lang, subject, body_html, body_text, variables jsonb, active)
rules(id, org_id, priority, matcher jsonb, action jsonb, active)

-- logi
classifier_log(id, thread_id, at, method, rule_id, label, confidence, model, tokens_in, tokens_out, cost)
autoreply_log(id, org_id, to_email, case_id, sent_at, template_code, suppressed_reason)
sync_state(id, org_id, history_id, watch_expiration, last_sync_at)
```

Widoki lub zmaterializowane agregaty dla statystyk (FRT/TTR w dniach roboczych liczone funkcją SQL uwzględniającą `business_calendar`).

## 12. Architektura i integracja z Gmailem

- **Odbiór**: Gmail API `users.watch` + Cloud Pub/Sub → endpoint na Vercelu (`/api/gmail/push`) → `users.history.list` od ostatniego `historyId` (z `sync_state`). **Watch wygasa po 7 dniach**, więc potrzebne jest odnawianie z cronem (Vercel Cron, np. co 6 dni) i alarm, gdy odnowienie się nie powiedzie. Dodatkowy **cron „doganiający”** (co 15 minut) na wypadek zgubionych powiadomień push.
- **Idempotencja**: każda wiadomość przetwarzana raz (unikalność `gmail_message_id`), kolejka lub `upsert` w bazie, bezpieczne ponawianie.
- **Backfill**: jednorazowe zaimportowanie historii (metadane wątków z ostatnich 12 miesięcy) do policzenia metryk wstecz i zbudowania kontaktów. **Bez treści wiadomości**, bez przetwarzania LLM etykiety `Archiwum/Zarząd 2022-23`.
- **Uwierzytelnienie Gmaila**: konto `kontakt@` to osobne konto. Do ustalenia: czy to Google Workspace (wtedy możliwa delegacja domenowa lub konto serwisowe), czy konto, dla którego potrzebny jest OAuth z refresh tokenem (przechowywanym zaszyfrowanym). **Zakresy**: `gmail.readonly` + `gmail.modify` (etykiety) + `gmail.compose` (szkice) + **`gmail.send` wyłącznie dla ścieżki autozwrotki**. To zmiana wobec wcześniejszej notatki („bez uprawnienia do wysyłki”); wysyłanie jest uzasadnione wyłącznie dla zatwierdzonych szablonów autozwrotki i musi być odizolowane (osobny moduł, osobna flaga, log każdego wysłania).
- **Powiadomienia**: wysyłka digestu przez Resend lub Gmail API z adresu technicznego (nie z `kontakt@`, żeby nie zaśmiecać wątków).
- **Hosting**: Vercel (projekt w zespole ssuew-it), Supabase region UE.

## 13. Bezpieczeństwo, RODO i przekazanie

- **Dane osobowe**: adresy ze studenckim numerem albumu, treść spraw (obecności, zaświadczenia, skargi). Zasada **minimalizacji**: w bazie trzymamy metadane i krótki fragment (`snippet`), a pełnej treści nie kopiujemy; link do wątku w Gmailu jest źródłem. Do ustalenia: okres retencji (propozycja: dane spraw 24 miesiące, potem anonimizacja nadawców, statystyki zostają).
- **Klauzula informacyjna** w stopce autozwrotki i na stronie. Do uzgodnienia z uczelnią/IOD, kto jest administratorem (SSUEW czy uczelnia) i czy potrzebna jest umowa powierzenia z dostawcami (Supabase, Vercel, Anthropic, Google).
- **Dostęp**: logowanie przez Google z **ograniczeniem do domeny** `samorzad.ue.wroc.pl` plus lista dozwolonych adresów (`members`). Role: `admin` (konfiguracja, szablony, eksport), `member` (sprawy), `viewer` (statystyki). Wszystko za RLS.
- **Sekrety** tylko w zmiennych środowiskowych Vercela i Supabase, tokeny Gmaila zaszyfrowane (np. libsodium/AES-GCM z kluczem w env). Brak sekretów w repo; `.env.example` w repo.
- **Audyt**: `case_events` i logi klasyfikatora i zwrotek. Eksport statystyk bez danych osobowych.
- **LLM**: bez wysyłania załączników, bez danych z archiwum zarządu, z logiem kosztu. Użytkownik może wyłączyć LLM jedną flagą, a system dalej działa na samych regułach.
- **Offboarding**: po zmianie zarządu administrator usuwa i dodaje członków; dokumentacja `docs/handover.md` opisuje, jak przekazać konto Gmail, klucze Google Cloud, Vercel i Supabase.
- **Kill switch**: `AUTOREPLY_ENABLED`, `DRAFTS_ENABLED`, `LLM_ENABLED`, `SYNC_ENABLED`, każda dostępna z panelu administratora.

## 14. Panel (Next.js, Polish UI)

| Widok | Zawartość |
|---|---|
| **Kolejka** | sprawy otwarte; filtry: kategoria, status, właściciel, wiek, termin; szybkie akcje: przypisz, zmień status, utwórz szkic z szablonu, zamknij; akcje zbiorcze |
| **Karta sprawy** | oś czasu zdarzeń i wiadomości (metadane + link do Gmaila), streszczenie, notatki wewnętrzne, powiązane sprawy, kontakt |
| **Kontakty** | lista i wyszukiwarka, karta kontaktu z historią spraw i decyzji („promowaliśmy w marcu 2026”), oznaczenie zablokowany/partner |
| **Statystyki** | wolumen w czasie, FRT i TTR (średnia, mediana, p90), zgodność z SLA, zaległości, obciążenie, top tematy; porównanie okresów i tagi wydarzeń; eksport CSV |
| **Szablony** | edycja PL/EN, podgląd ze zmiennymi, wersje |
| **Reguły i ustawienia** | reguły klasyfikacji, SLA, kalendarz roboczy, flagi, lista dozwolonych użytkowników, odbiorcy digestu |
| **Zdrowie systemu** | stan synchronizacji, ważność watcha, ostatni push, kolejka błędów, koszt LLM, limity |

Design: czytelny, sprawdzony w jasnym motywie, spójny z identyfikacją SSUEW (kolory i logo z repo strony). Priorytetem jest szybkość pracy na liście spraw (klawiatura, filtry zapamiętane w URL), a nie ozdoby.

## 15. Plan etapów i kryteria odbioru

| Etap | Zakres | Kryterium odbioru |
|---|---|---|
| **E0 (ręcznie, ok. 15 min)** | natywna odpowiedź automatyczna Gmaila (jeden ogólny tekst, bez numeru sprawy), podpis HTML, nazwa nadawcy | po wysłaniu maila testowego z zewnątrz wraca zwrotka; brak zwrotek do botów (Gmail filtruje większość) |
| **E1** | repo `ssuew-it/kontakt-crm`, Next.js, Supabase, migracje, RLS, logowanie Google z ograniczeniem domeny, role, CI | pusty panel działa na Vercelu; użytkownik spoza listy nie wchodzi; migracje odtwarzalne od zera |
| **E2** | odbiór (watch/push + history + cron doganiający), `messages` i `cases`, klasyfikator regułowy, logi, **tryb dry-run** (bez zmian w Gmailu) | mail testowy wywołuje utworzenie sprawy w ciągu 1 minuty; powtórne przetworzenie nie tworzy duplikatu; dry-run niczego nie zmienia w skrzynce |
| **E3** | synchronizacja etykiet (DO ODPOWIEDZI, ZROBIONE, CZEKAMY), statusy i właściciele w panelu, backfill 12 miesięcy | zmiana statusu w panelu i w Gmailu daje ten sam stan w obu miejscach |
| **E4** | **autozwrotka** (PL/EN) z numerem sprawy, reguły wykluczeń, `autoreply_log`, kill switch | zestaw testów: brak zwrotki do botów, Bcc, własnej domeny, formularza do siebie, `List-Unsubscribe`, powtórki w 7 dniach; poprawna zwrotka dla studenta i dla zgłoszenia z formularza (na adres z Reply-To) |
| **E5** | pomiary: FRT, TTR, backlog, SLA, widoki i eksport; kalendarz roboczy | liczby zgadzają się z ręcznie policzonym zestawem 20 spraw testowych; autozwrotki nie wpływają na FRT |
| **E6** | digest i eskalacje, alerty (błąd doręczenia, CI, limity), integracja Trello/Todoist (opcjonalna) | digest o 8:00 z poprawnymi listami; eskalacja zgodna z SLA |
| **E7** | LLM: streszczenia, tematy, wykrywanie terminu, drafty z szablonów S1–S12, akcje zbiorcze | drafty pojawiają się w Gmailu jako szkice, nic się nie wysyła; akcja zbiorcza działa na 40 sprawach bez błędów |
| **E8** | dokumentacja: README, `docs/handover.md`, runbook (co robić, gdy watch wygasł, token odwołany, limit zwrotek), polityka retencji | nowy członek zarządu uruchamia i rozumie system z samej dokumentacji |

Każdy etap kończy się krótkim opisem zmian, listą testów i instrukcją wycofania.

## 16. Testy i jakość

- Testy jednostkowe reguł klasyfikatora i warunków autozwrotki (zestawy realnych przypadków z sekcji 4, po zanonimizowaniu).
- Testy integracyjne z mockiem Gmail API oraz osobna skrzynka testowa (nie `kontakt@`).
- Test obciążeniowy fali: 60 maili w 10 minut (jak po Dniach Adaptacyjnych), zero duplikatów, zero zgubionych.
- Testy metryk na ręcznie policzonym zbiorze.
- Lint, typy, CI w GitHub Actions (**ważne: nie zalewać `kontakt@` powiadomieniami o błędach CI**; powiadomienia CI kieruj na adres techniczny lub do panelu).

## 17. Otwarte decyzje (domyślne wartości w nawiasie)

1. **Terminy SLA** (2 dni robocze dla studentów, 1 dzień dla uczelni): do zatwierdzenia przez Mikołaja i zarząd.
2. **Kto jest właścicielem spraw**: tylko Mikołaj, czy podział po działach (domyślnie przypisanie ręczne, z możliwością reguł per kategoria)?
3. **Zwrotka do próśb o promocję (CRM/2)** (domyślnie tak, krótka) i do ofert (CRM/3) (domyślnie nie).
4. **Konto Gmail**: Workspace czy zwykłe (decyduje o metodzie uwierzytelnienia)? Do sprawdzenia w pierwszym kroku.
5. **Administrator danych i klauzula RODO**: kto formalnie odpowiada i jaki jest link do polityki (domyślnie placeholder do uzupełnienia, flaga autozwrotki wyłączona, dopóki nie zostanie uzupełniony).
6. **Retencja** (domyślnie 24 miesiące dla spraw).
7. **Adres techniczny** dla powiadomień i kont usług (domyślnie nowy `it@samorzad.ue.wroc.pl`; do tego czasu digest wychodzi z `kontakt@`).
8. **Branding stopki i szablonów** (logo, kolory, linki do FAQ).
9. **Nazwa projektu i repo** (domyślnie `ssuew-it/kontakt-crm`).
10. **Zakres integracji z Trello i Todoist** (domyślnie poza E6, opcjonalnie).

## 18. Ryzyka

| Ryzyko | Skutek | Zabezpieczenie |
|---|---|---|
| Pętla autozwrotek lub zwrotki do botów | spam, blokada konta | warunki wykluczeń, nagłówek `Auto-Submitted`, limit dzienny, kill switch, testy |
| Wygasanie watcha Gmaila | cicha utrata nowych maili | cron odnawiania, cron doganiający, alarm w digeście |
| Wyciek danych studentów | szkoda dla osób, odpowiedzialność prawna | minimalizacja, RLS, domena, szyfrowanie tokenów, retencja, audyt |
| Błąd klasyfikatora ukrywa ważną sprawę (np. od uczelni) | niezauważona sprawa | reguła „ue.wroc.pl nigdy nie archiwizować”, kolejka niepewnych, digest „bez kategorii” |
| LLM halucynuje w streszczeniu | błędna decyzja | streszczenie zawsze obok linku do oryginału, drafty tylko do akceptacji |
| Zmiana zarządu | system umiera | dokumentacja, role, repo w ssuew-it, runbook, adres techniczny |
| Przekroczenie limitów Google lub kosztów LLM | zatrzymanie systemu | limity, budżety, alerty |

## 19. Konwencje repozytorium

- TypeScript strict, Next.js App Router, Supabase migrations w `supabase/migrations`, Zod do walidacji, Vitest do testów, ESLint i Prettier.
- `.env.example` z listą zmiennych: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN_ENC`, `ENC_KEY`, `PUBSUB_VERIFICATION_TOKEN`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`, `RESEND_API_KEY`, `DIGEST_RECIPIENTS`, `AUTOREPLY_ENABLED`, `DRAFTS_ENABLED`, `LLM_ENABLED`, `SYNC_ENABLED`.
- Struktura sugerowana: `app/` (panel), `app/api/gmail/push`, `lib/gmail`, `lib/classify`, `lib/sla`, `lib/autoreply`, `lib/metrics`, `lib/digest`, `supabase/`, `docs/` (architektura, runbook, handover, RODO).
- Wszystkie akcje wobec Gmaila przechodzą przez jedną warstwę (`lib/gmail`) z trybem dry-run i logowaniem.

## 20. Pierwsze zadania dla Claude Code

1. Przeczytaj ten dokument oraz `kontakt-crm-notatka.md` i `kontakt-zarzad-notatka-i-szablony.md` (jeśli są w repo lub zostały dołączone).
2. Przedstaw plan: struktura repo, schemat bazy (z sekcji 11, poprawiony), kolejność E1–E8, ryzyka i pytania z sekcji 17, na które nie ma wartości domyślnej.
3. Po akceptacji: **E1** (szkielet, logowanie, migracje, CI) i **E2 w trybie dry-run**.
4. Nie włączaj autozwrotki ani szkiców przed zatwierdzeniem treści przez Mikołaja.

## 21. Załączniki powiązane (tworzone wcześniej)

- `kontakt-crm-notatka.md`: analiza nadawców i pierwsza specyfikacja.
- `kontakt-zarzad-notatka-i-szablony.md`: notatka dla zarządu i szablony S1–S12.
- `kontakt-filtry.xml`: filtry Gmaila do ręcznego importu.
