# Skrzynka 4, etapy E1 i E2: fundament i klasyfikator - plan wdrożenia

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Przełączniki z trybem próbnym, Zespół z przekazaniem spraw przez DW oraz regułowy klasyfikator kategorii, bez żadnej zmiany w Gmailu.

**Architecture:** Rozbudowa modułu `lib/skrzynka` w D.E.C.K. Nowe czyste funkcje (`klasyfikacja.ts`, `przekazanie.ts`, `formularz.ts`, `dzialania.ts`) wpinamy w istniejące `przetworzWatki()`. Ustawienia rosną w dokumencie `skrzynka/ustawienia`, a dziennik działań to nowa kolekcja `skrzynkaDzialania`. Jedno podbicie `WERSJA_DANYCH` do 4 przelicza istniejące sprawy, dokładając nowe pola bez liczenia statusów od zera.

**Tech Stack:** Next.js 16 (App Router), TypeScript strict, Firestore (firebase-admin, tylko serwer), Gmail API (REST przez `lib/skrzynka/google.ts`), Vitest + Testing Library, Tailwind.

**Spec:** `docs/superpowers/specs/2026-11-23-deck-skrzynka-4-zgloszenia-design.md` (sekcje 5, 7, 8). Wymagania źródłowe: `docs/kontakt-crm-brief-2026-11-22.md`.

## Global Constraints

- W E1 i E2 **zero wywołań modyfikujących Gmail** poza istniejącymi (`wyslij` z ręcznej odpowiedzi, `obserwuj`, `zatrzymaj`). Bez nowych zakresów OAuth.
- Przełączniki i ich domyślne wartości: `synchronizacja: true`, `trybProbny: true`, `etykiety: false`, `autozwrotka: false`, `szkice: false`, `asystent: true`. Brak dokumentu albo pola = wartość domyślna.
- W E1/E2 nie da się włączyć `etykiety`, `autozwrotka` ani `szkice`. Walidacja zwraca błąd „Dostępne od etapu E3” / „E4” / „E7”.
- Retencja dziennika działań: 90 dni.
- Prefiksy formularza (domyślne): `[Formularz kontaktowy]`, `[Kaizen]`.
- Próg adresatów dla reguły „oferta”: 5 adresów spoza naszej domeny w To i DW (w ustawieniach).
- Domyślne nazwy etykiet: `uczelnia` → `CRM/1 Uczelnia i władze`, `promocja` → `CRM/2 Prośby o promocję`, `oferta` → `CRM/3 Oferty handlowe i współpraca`, `studenci` → `CRM/4 Studenci i formularz`, `systemy-ci` → `Systemy/GitHub CI`, `systemy-kody` → `Systemy/Narzędzia i kody`, `systemy-google` → `Systemy/Google i SEO`, `newsletter` → `Newslettery`. Reszta kategorii bez etykiety.
- Kategoria **nie zmienia statusu** w E2. Wyjątki: formularz (wiadomość „oni”) i przekazanie (`w-toku`).
- Teksty UI po polsku, **bez długich myślników** (tylko „-”).
- Dane Skrzynki czyta i zapisuje tylko serwer. Trasy panelu chroni `tylkoWlasciciel(req, TYLKO_WLASCICIEL)`.
- Po każdym zadaniu: `npx vitest run <pliki zadania>`. Na końcu: `npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run build`.
- Po zmianach w kodzie: `graphify update .` (reguła z `CLAUDE.md`).

## Review Focus

1. Nasza odpowiedź z kontakt@ bez Anny w DW w trakcie przekazania nie kończy przekazania; sprawa zostaje `w-toku` u Anny (test w Zadaniu 7).
2. Osoba usunięta z Zespołu: przypisanie `auto` znika, przypisanie `reczne` zostaje (test w Zadaniu 7).
3. Formularz bez `Reply-To`: kontakt `null`, `formularzBezAdresu: true`, bez wyjątku (test w Zadaniu 5).
4. Uszkodzony albo częściowy dokument `skrzynka/ustawienia` (np. `przelaczniki: "x"`, `zespol: null`): odczyt daje wartości bezpieczne (test w Zadaniu 1).
5. Pracownik `@ue.wroc.pl` z `List-Unsubscribe` (uczelniany newsletter) dostaje `uczelnia`, nie `newsletter` (test w Zadaniu 6).

---

## Struktura plików

| Plik | Odpowiedzialność |
|---|---|
| `lib/skrzynka/typy.ts` (mod.) | `Kategoria`, `Przelaczniki`, `OsobaZespolu`, `ListyKlasyfikacji`, `Przekazanie`, `Dzialanie`, nowe pola `Sprawa`, `WiadomoscMeta`, `UstawieniaSkrzynki`; `WERSJA_DANYCH = 4` |
| `lib/skrzynka/domyslne.ts` (nowy) | stałe domyślne: przełączniki, listy klasyfikacji, nazwy etykiet |
| `lib/skrzynka/dane.ts` (mod.) | odczyt/zapis nowych pól, `wszystkieSprawy()`, dziennik działań, `usunDaneSkrzynki` z dziennikiem |
| `lib/firebase/admin.ts` (mod.) | `dzialaniaRef()` → kolekcja `skrzynkaDzialania` |
| `lib/skrzynka/dzialania.ts` (nowy) | `trybDzialania()`: czy akcja wobec Gmaila się wykona, czy tylko trafi do dziennika |
| `lib/skrzynka/naglowki.ts`, `google.ts` (mod.) | nowe nagłówki, To/DW osobno, `Reply-To`, `Sender`, `List-Id`; `etykiety()` (labels.list) |
| `lib/skrzynka/formularz.ts` (nowy) | rozpoznanie wiadomości z formularza |
| `lib/skrzynka/statusy.ts`, `kontakty.ts` (mod.) | formularz jako „oni”, druga strona z `Reply-To` |
| `lib/skrzynka/klasyfikacja.ts` (nowy) | reguły 1-10, kategorie z ręcznych etykiet, zgodność |
| `lib/skrzynka/przekazanie.ts` (nowy) | przekazanie przez DW, źródło przypisania, stan sprawy z przekazaniem |
| `lib/skrzynka/synchronizacja.ts` (mod.) | wpięcie klasyfikacji i przekazania, bramka `synchronizacja`, `przeliczZgloszenia()` |
| `lib/skrzynka/zmiana.ts` (mod.) | walidacja nowych ustawień i ręcznej kategorii |
| `app/api/skrzynka/...` (mod./nowe) | ustawienia, sprawy, asystent, cron, `dzialania`, `zgodnosc` |
| `components/skrzynka/...` (mod./nowe) | przełączniki, Zespół, listy klasyfikacji, dziennik, zgodność, znaczniki i filtr kategorii |

---

### Task 1: Typy, wartości domyślne i odczyt ustawień

**Files:**
- Create: `lib/skrzynka/domyslne.ts`
- Modify: `lib/skrzynka/typy.ts`, `lib/skrzynka/dane.ts` (`naSprawe`, `czytajUstawienia`)
- Test: `lib/skrzynka/dane.test.ts`

**Interfaces:**
- Produces (w `typy.ts`):
  ```ts
  export const WERSJA_DANYCH = 4 // 4 - kategorie, przekazania, źródło przypisania (Skrzynka 4)
  export const KATEGORIE = ['uczelnia','promocja','oferta','studenci','nieokreslona','wewnetrzna',
    'systemy-ci','systemy-kody','systemy-google','newsletter','blad-doreczenia'] as const
  export type Kategoria = (typeof KATEGORIE)[number]
  export const KATEGORIE_SPRAW: Kategoria[] = ['uczelnia','promocja','oferta','studenci','nieokreslona']
  export interface Przelaczniki { synchronizacja: boolean; trybProbny: boolean; etykiety: boolean; autozwrotka: boolean; szkice: boolean; asystent: boolean }
  export interface OsobaZespolu { imie: string; adresy: string[]; obszary: string[]; kategorie: Kategoria[] }
  export interface ListyKlasyfikacji {
    prefiksyFormularza: string[]
    nadawcy: { 'systemy-ci': string[]; 'systemy-kody': string[]; 'systemy-google': string[] }
    slowaKodow: string[]; slowaPromocji: string[]; slowaOferty: string[]
    progAdresatow: number
    etykiety: Partial<Record<Kategoria, string>>
  }
  export interface Przekazanie { osoba: string; od: number }
  // Sprawa += :
  kategoria: Kategoria; regula: string | null; kategoriaReczna: boolean; priorytet: 'wysoki' | null
  przypisanaZrodlo: 'reczne' | 'auto' | null; przekazanie: Przekazanie | null
  formularzBezAdresu: boolean; kategorieWGmailu: Kategoria[]
  // UstawieniaSkrzynki += :
  przelaczniki: Przelaczniki; zespol: OsobaZespolu[]; klasyfikacja: ListyKlasyfikacji
  ```
- Produces (w `domyslne.ts`): `DOMYSLNE_PRZELACZNIKI: Przelaczniki`, `DOMYSLNA_KLASYFIKACJA: ListyKlasyfikacji`.
  Domyślne listy: `nadawcy['systemy-ci'] = ['notifications@github.com']`, `nadawcy['systemy-kody'] = ['vercel.com','supabase','mailerlite','resend','fedex','jwk26']`, `nadawcy['systemy-google'] = ['@google.com']`, `slowaKodow = ['kod weryfikacyjny','verification code']`, `slowaPromocji = ['prośba o udostępnienie','prośba o przekazanie','rozpowszechnienie','ankieta','zaproszenie']`, `slowaOferty = ['propozycja współpracy','oferta','współpraca']`, `progAdresatow = 5`, `etykiety` jak w Global Constraints.

- [ ] **Step 1: Write the failing tests** w `lib/skrzynka/dane.test.ts`:
  - `czytajUstawienia bez dokumentu daje bezpieczne przełączniki i domyślną klasyfikację`: `expect(u.przelaczniki).toEqual(DOMYSLNE_PRZELACZNIKI)`, `expect(u.zespol).toEqual([])`, `expect(u.klasyfikacja).toEqual(DOMYSLNA_KLASYFIKACJA)`.
  - `czytajUstawienia z uszkodzonymi polami` (`{ przelaczniki: 'x', zespol: null, klasyfikacja: { progAdresatow: 'pięć', slowaOferty: [1, 'oferta'] } }`): przełączniki domyślne, `zespol` `[]`, `progAdresatow` 5, `slowaOferty` `['oferta']`.
  - `czytajUstawienia uzupełnia brakujący przełącznik domyślnym` (`{ przelaczniki: { trybProbny: false } }`): `trybProbny` false, reszta domyślna.
  - `naSprawe stara sprawa bez nowych pól`: `kategoria: 'nieokreslona'`, `regula: null`, `kategoriaReczna: false`, `priorytet: null`, `przypisanaZrodlo: 'reczne'` gdy `przypisana` ustawiona, `null` gdy nie, `przekazanie: null`, `formularzBezAdresu: false`, `kategorieWGmailu: []`.
  - `naSprawe odrzuca nieznaną kategorię` → `'nieokreslona'`.
- [ ] **Step 2: Run** `npx vitest run lib/skrzynka/dane.test.ts`. Expected: FAIL (brak pól / eksportów).
- [ ] **Step 3: Implement** typy, `domyslne.ts`, rozszerzony `naSprawe` (eksportuj go, jeśli testy go potrzebują) i `czytajUstawienia`. Każde pole czytaj osobno z odrzuceniem złego typu. `OsobaZespolu` bez `imie` albo bez adresów jest pomijana.
- [ ] **Step 4: Run** `npx vitest run lib/skrzynka/dane.test.ts`. Expected: PASS. Potem `npx tsc --noEmit` i popraw miejsca, które budują `Sprawa` (np. `sprawaZWatku` w `synchronizacja.ts`) prowizorycznymi wartościami domyślnymi. Zadanie 8 je zastąpi.
- [ ] **Step 5: Commit** `feat(skrzynka): typy i bezpieczne domyślne ustawienia Skrzynki 4`

### Task 2: Dziennik działań i tryb próbny

**Files:**
- Create: `lib/skrzynka/dzialania.ts`, `lib/skrzynka/dzialania.test.ts`
- Modify: `lib/firebase/admin.ts` (`dzialaniaRef()`), `lib/skrzynka/dane.ts`, `lib/skrzynka/typy.ts`, `app/api/skrzynka/cron/route.ts`
- Test: `lib/skrzynka/dzialania.test.ts`, `lib/skrzynka/dane.test.ts`

**Interfaces:**
- Produces (w `typy.ts`):
  ```ts
  export type RodzajDzialania = 'etykieta' | 'archiwum' | 'autozwrotka' | 'szkic'
  export interface Dzialanie { kiedy: number; watek: string; rodzaj: RodzajDzialania; szczegoly: string; powod: string; wynik: 'wykonano' | 'probnie' | 'blad' }
  export interface StronaDzialan { dzialania: (Dzialanie & { id: string })[]; nastepna: string | null }
  ```
- Produces (w `dzialania.ts`): `trybDzialania(p: Przelaczniki, r: RodzajDzialania): 'wykonaj' | 'probnie'`. `'wykonaj'` tylko gdy `!p.trybProbny` i włączony przełącznik akcji (`etykieta`, `archiwum` → `etykiety`; `autozwrotka` → `autozwrotka`; `szkic` → `szkice`).
- Produces (w `dane.ts`): `zapiszDzialania(d: Dzialanie[]): Promise<void>`, `listaDzialan(o: { tylkoProbne: boolean; po: string | null }, ile = 50): Promise<StronaDzialan>` (od najnowszych), `usunStareDzialania(teraz: number): Promise<number>` (starsze niż 90 dni), `RETENCJA_DZIALAN_MS = 90 * 24 * 3_600_000`.

- [ ] **Step 1: Write the failing tests:**
  - `dzialania.test.ts`: `trybDzialania` daje `'probnie'` dla każdego rodzaju przy `DOMYSLNE_PRZELACZNIKI`; `'probnie'` przy `trybProbny: true, etykiety: true`; `'wykonaj'` przy `trybProbny: false, etykiety: true` dla `etykieta` i `archiwum`; `'probnie'` dla `autozwrotka`, gdy włączone są tylko `etykiety`.
  - `dane.test.ts`: `usunDaneSkrzynki usuwa też dziennik działań` (atrapa kolekcji `skrzynkaDzialania` pusta po wywołaniu); `usunStareDzialania usuwa wpisy starsze niż 90 dni i zostawia młodsze`.
- [ ] **Step 2: Run** `npx vitest run lib/skrzynka/dzialania.test.ts lib/skrzynka/dane.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Wpis dokumentu ma pole `probne: boolean` (= `wynik === 'probnie'`), żeby filtr nie wymagał indeksu złożonego. Sortuj po `kiedy`, przy filtrze użyj zakresu po polu z kluczem w stylu `kluczListy` (`${probne ? 1 : 0}|${kiedy 15 cyfr}`), jeśli Firestore wymagałby indeksu. Do konsoli Firebase nie ma dostępu. W `cron/route.ts` po synchronizacji wywołaj `usunStareDzialania(Date.now())`. Błąd tylko logujesz (`[skrzynka] cron - dziennik:`), bez zmiany kodu odpowiedzi.
- [ ] **Step 4: Run** testy z kroku 2. Expected: PASS.
- [ ] **Step 5: Commit** `feat(skrzynka): dziennik działań i tryb próbny`

### Task 3: Bramki przełączników `synchronizacja` i `asystent`

**Files:**
- Modify: `lib/skrzynka/google.ts` (`RodzajBledu` += `'wylaczona'`, `komunikatBledu`), `lib/skrzynka/typy.ts` (`WynikSynchronizacji` += `{ stan: 'wylaczona' }`, `SzczegolySprawy` += `asystent: boolean`), `lib/skrzynka/synchronizacja.ts` (`synchronizuj`, `importujStrone`), `app/api/skrzynka/sprawy/[id]/asystent/route.ts`, `app/api/skrzynka/sprawy/[id]/route.ts` (GET zwraca `asystent`), `lib/asystent/dane.ts` (sekcja skrzynki), komponent obsługujący odpowiedź `/api/skrzynka/synchronizuj` (znajdź: `grep -rn "synchronizuj" components`)
- Test: `lib/skrzynka/synchronizacja.test.ts`, `app/api/skrzynka/sprawy/asystent.test.ts`

**Interfaces:**
- Consumes: `czytajUstawienia().przelaczniki` (Task 1).
- Produces: `synchronizuj()` zwraca `{ stan: 'wylaczona' }` przy `synchronizacja: false`, bez wywołania Gmaila i bez dzierżawy. `importujStrone()` rzuca `BladSkrzynki('wylaczona', ...)`. `komunikatBledu` dla `'wylaczona'` daje `{ status: 409, error: 'Synchronizacja jest wyłączona w Ustawieniach skrzynki.' }`.

- [ ] **Step 1: Write the failing tests:**
  - `synchronizuj przy wyłączonej synchronizacji nie dotyka Gmaila`: `expect(wynik).toEqual({ stan: 'wylaczona' })`, `expect(g.historia).not.toHaveBeenCalled()`, `expect(dane.wezDzierzawe).not.toHaveBeenCalled()`.
  - `importujStrone przy wyłączonej synchronizacji rzuca wylaczona`.
  - `asystent wyłączony: POST daje 403 i nie woła Gemini`: `expect(res.status).toBe(403)`, treść `'Asystent skrzynki jest wyłączony w Ustawieniach.'`, `zapytajGemini` niewywołane.
- [ ] **Step 2: Run** `npx vitest run lib/skrzynka/synchronizacja.test.ts app/api/skrzynka/sprawy/asystent.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Sekcja skrzynki w odprawie (`lib/asystent/dane.ts:118`) daje `null` przy `asystent: false`. W widoku sprawy przyciski „Streść” i „Szkic odpowiedzi” są nieaktywne z podpisem „Asystent wyłączony w Ustawieniach”, gdy `asystent: false`. Komponent „Dociągnij” pokazuje przy `wylaczona` komunikat „Synchronizacja jest wyłączona w Ustawieniach.”.
- [ ] **Step 4: Run** testy z kroku 2 oraz `npx vitest run components/skrzynka`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(skrzynka): przełączniki synchronizacji i asystenta działają na serwerze`

### Task 4: Nowe nagłówki, To i DW osobno, lista etykiet

**Files:**
- Modify: `lib/skrzynka/google.ts` (`NAGLOWKI_META` += `'Reply-To','List-Id','X-Auto-Response-Suppress','Sender'`; metoda `etykiety()`), `lib/skrzynka/naglowki.ts` (`odczytajWatek`), `lib/skrzynka/typy.ts` (`WiadomoscMeta`)
- Test: `lib/skrzynka/naglowki.test.ts`, `lib/skrzynka/google.test.ts`

**Interfaces:**
- Produces (`WiadomoscMeta` +=): `doTo: Adres[]`, `dw: Adres[]`, `odpowiedzDo: Adres | null`, `nadawcaDelegat: Adres | null` (z `Sender`, tylko gdy różny od `From`), `listaId: boolean`, `bezAutoodpowiedzi: boolean` (`X-Auto-Response-Suppress` niepuste). `do` zostaje jako `[...doTo, ...dw]`. `masowa` dodatkowo prawdziwe przy `List-Id`.
- Produces (`Gmail` +=): `etykiety(): Promise<{ labels?: { id: string; name: string }[] }>` = `GET /labels`.

- [ ] **Step 1: Write the failing tests** w `naglowki.test.ts`:
  - `rozdziela To i DW`: `doTo` ma adres z To, `dw` z Cc, `do` ma oba.
  - `Reply-To trafia do odpowiedzDo`.
  - `Sender inny niż From to nadawcaDelegat`, `Sender równy From daje null`.
  - `List-Id ustawia listaId i masowa`.
  - W `google.test.ts`: `etykiety woła /labels`.
- [ ] **Step 2: Run** `npx vitest run lib/skrzynka/naglowki.test.ts lib/skrzynka/google.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Uzupełnij atrapy `WiadomoscMeta` w istniejących testach (np. funkcja `m()` w `statusy.test.ts`) nowymi polami z pustymi wartościami.
- [ ] **Step 4: Run** `npx vitest run lib/skrzynka`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(skrzynka): nagłówki Reply-To, Sender, List-Id i rozdział To/DW`

### Task 5: Formularz jako zgłoszenie z zewnątrz

**Files:**
- Create: `lib/skrzynka/formularz.ts`, `lib/skrzynka/formularz.test.ts`
- Modify: `lib/skrzynka/statusy.ts` (`kierunki`, `kierunek`, `KontekstOceny`), `lib/skrzynka/kontakty.ts` (`drugaStrona`)
- Test: `lib/skrzynka/formularz.test.ts`, `lib/skrzynka/statusy.test.ts`

**Interfaces:**
- Produces: `czyFormularz(m: WiadomoscMeta, prefiksy: string[], nasz: string): boolean`. Nadawca z naszej domeny (także sam kontakt@), a temat po `trim()` zaczyna się od któregoś prefiksu (bez rozróżniania wielkości liter). `Re: [Formularz...` nie jest formularzem.
- Produces: `kierunki(ws, nasz, prefiksy: string[] = [])`, `kierunek(w, nasz, watek, prefiksy: string[] = [])`. Wiadomość z formularza dostaje `'oni'`. `KontekstOceny += prefiksyFormularza?: string[]`, przekazywane do `kierunki` w `ocenSprawe`.
- Produces: `drugaStrona(w, nasz, prefiksy: string[] = []): Adres | null`. Gdy pierwsza wiadomość wątku to formularz, zwraca jej `odpowiedzDo` (albo `null`) i nie szuka dalej.

- [ ] **Step 1: Write the failing tests:**
  - `formularz.test.ts`: prefiks w temacie od kontakt@ → true; `Re: [Formularz kontaktowy] x` → false; prefiks od `anna@firma.pl` → false; `[kaizen] Nowa karteczka` → true.
  - `statusy.test.ts`: `zgłoszenie z formularza czeka na odpowiedź` (`ocenSprawe(null, wątek [kontakt@ → kontakt@, temat '[Formularz kontaktowy] Pytanie'], { ..., prefiksyFormularza: DOMYSLNA_KLASYFIKACJA.prefiksyFormularza })` → `status: 'do-odpowiedzi'`); `formularz, potem nasza odpowiedź` → `czeka-na-nich`.
  - `kontakty.test.ts` (utwórz, jeśli nie ma): `drugaStrona formularza bierze Reply-To`; `formularz bez Reply-To daje null` (Review Focus 3).
- [ ] **Step 2: Run** `npx vitest run lib/skrzynka/formularz.test.ts lib/skrzynka/statusy.test.ts lib/skrzynka/kontakty.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** testy z kroku 2. Expected: PASS.
- [ ] **Step 5: Commit** `fix(skrzynka): zgłoszenie z formularza to wiadomość od nadawcy z Reply-To`

### Task 6: Klasyfikator regułowy

**Files:**
- Create: `lib/skrzynka/klasyfikacja.ts`, `lib/skrzynka/klasyfikacja.test.ts`
- Modify: `lib/skrzynka/statusy.ts` (eksport `AUTOMATY`)

**Interfaces:**
- Consumes: `czyFormularz` (Task 5), `kierunki` (Task 5), `ListyKlasyfikacji` (Task 1).
- Produces:
  ```ts
  export interface Klasyfikacja { kategoria: Kategoria; regula: string; priorytet: 'wysoki' | null; formularzBezAdresu: boolean }
  export function klasyfikuj(w: WatekZGmaila, k: { nasz: string; listy: ListyKlasyfikacji }): Klasyfikacja
  export function kategorieZEtykiet(etykietyId: string[], nazwy: Map<string, string>, etykiety: ListyKlasyfikacji['etykiety']): Kategoria[]
  export function zgodnosc(sprawy: Sprawa[]): { zgodne: number; razem: number; rozbieznosci: { id: string; temat: string; system: Kategoria; gmail: Kategoria[] }[] }
  export function bezOgonkow(s: string): string // małe litery, bez polskich znaków
  ```
- Identyfikatory reguł (`regula`): `'1-wewnetrzna'`, `'2-formularz'`, `'3-zwrot'`, `'4-systemy'`, `'5-newsletter'`, `'6-studenci'`, `'7-uczelnia'`, `'8-promocja'`, `'9-oferta'`, `'10-reszta'`.
- Algorytm. Reguły sprawdzaj na **pierwszej wiadomości drugiej strony** (pierwszej o kierunku `'oni'` według `kierunki(ws, nasz, prefiksy)`). Kolejność:
  1. formularz (reguła 2) ma pierwszeństwo przed 1;
  2. wszyscy nadawcy wątku w naszej domenie → `wewnetrzna`;
  3. lokalna część `mailer-daemon` albo `postmaster` → `blad-doreczenia`;
  4. nadawca z domeny `ue.wroc.pl` (dokładnie, nie `student.ue.wroc.pl`) **sprawdzany przed 4 i 5** → `uczelnia`, z `priorytet: 'wysoki'`, gdy `nasz` jest w `doTo`;
  5. systemy: adres zawiera wpis z `nadawcy[...]`; dla `systemy-google` dodatkowo `AUTOMATY.test(adres)`; temat zawiera `slowaKodow` → `systemy-kody`;
  6. `listaId`, `List-Unsubscribe` (`masowa` z nagłówka) albo etykieta `CATEGORY_PROMOTIONS` → `newsletter`;
  7. `student.ue.wroc.pl` → `studenci`;
  8. słowa promocji w temacie albo fragmencie → `promocja`; słowa oferty albo `>= progAdresatow` adresów spoza naszej domeny w `doTo + dw` → `oferta`;
  9. reszta → `nieokreslona`.

  Wątek bez wiadomości od drugiej strony (same nasze) → `wewnetrzna`. Porównania przez `bezOgonkow`. Numeracja reguł w `regula` odpowiada specowi §8.2, nie kolejności sprawdzania.

- [ ] **Step 1: Write the failing tests** (`describe('klasyfikuj')`, jeden `it` na przypadek, oczekiwana `kategoria` i `regula`):
  - formularz od kontakt@ do kontakt@ z `Reply-To` → `studenci`, `2-formularz`, `formularzBezAdresu: false`; bez `Reply-To` → `formularzBezAdresu: true`;
  - wątek wewnętrzny `anna@samorzad.ue.wroc.pl` → kontakt@ → `wewnetrzna`;
  - alias `dniadaptacyjne@samorzad.ue.wroc.pl` odpowiada studentowi, który pisał pierwszy → `studenci` (pierwsza wiadomość drugiej strony to student);
  - `mailer-daemon@googlemail.com` → `blad-doreczenia`;
  - `notifications@github.com` → `systemy-ci`; `no-reply@vercel.com` → `systemy-kody`; temat „Twój kod weryfikacyjny” od `konto@sklep.pl` → `systemy-kody`; `sc-noreply@google.com` → `systemy-google`; `jan@google.com` (człowiek) → nie `systemy-google`;
  - `List-Unsubscribe` od `news@sklep.pl` → `newsletter`; `CATEGORY_PROMOTIONS` → `newsletter`;
  - **`dziekanat@ue.wroc.pl` z `List-Unsubscribe` → `uczelnia`** (Review Focus 5);
  - `202015@student.ue.wroc.pl` → `studenci`;
  - `sala@ue.wroc.pl` z kontakt@ w To → `priorytet: 'wysoki'`; z kontakt@ tylko w DW → `priorytet: null`;
  - temat „Prosba o udostepnienie ankiety” (bez ogonków) → `promocja`;
  - temat „Propozycja współpracy” → `oferta`; 6 adresatów z różnych domen w DW bez słów → `oferta`; 4 adresatów → `nieokreslona`;
  - „Pytanie o salę” od `jan@gmail.com` → `nieokreslona`, `10-reszta`;
  - mail w UDW (kontakt@ ani w To, ani w DW) od `jan@gmail.com` z tematem „oferta” → `oferta` (klasyfikacja nie zależy od UDW; UDW obsłuży E4).

  `describe('kategorieZEtykiet')`: `['Label_5']` z mapą `Label_5 → 'CRM/4 Studenci i formularz'` → `['studenci']`; nieznane ID → `[]`.
  `describe('zgodnosc')`: sprawa `studenci` z `kategorieWGmailu: ['studenci','uczelnia']` jest zgodna; sprawa z pustym `kategorieWGmailu` nie wchodzi do `razem`.
- [ ] **Step 2: Run** `npx vitest run lib/skrzynka/klasyfikacja.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** według algorytmu powyżej.
- [ ] **Step 4: Run** `npx vitest run lib/skrzynka/klasyfikacja.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(skrzynka): klasyfikator regułowy kategorii`

### Task 7: Przekazanie przez DW

**Files:**
- Create: `lib/skrzynka/przekazanie.ts`, `lib/skrzynka/przekazanie.test.ts`

**Interfaces:**
- Consumes: `OsobaZespolu`, `Przekazanie`, `Kierunek`, `WiadomoscMeta`, `StanSprawy`.
- Produces:
  ```ts
  export interface StanPrzekazania { przypisana: string | null; przypisanaZrodlo: 'reczne' | 'auto' | null; przekazanie: Przekazanie | null }
  export function osobaAdresu(email: string, zespol: OsobaZespolu[]): string | null
  /** Przechodzi wiadomości od `od` (indeks) w kolejności; `zakonczone` - przekazanie trwające przed partią skończyło się odpowiedzią osoby. */
  export function ocenPrzekazanie(ws: WiadomoscMeta[], kier: Kierunek[], pop: StanPrzekazania, zespol: OsobaZespolu[], nasz: string, od: number): StanPrzekazania & { zakonczone: boolean }
  export function stanZPrzekazaniem(ocena: StanSprawy, p: { przekazanie: Przekazanie | null; zakonczone: boolean }, odNowa: () => StanSprawy): StanSprawy
  ```
- Zasady (spec §7.4). Dla każdej wiadomości od indeksu `od`:
  - (a) jeśli nadawca (`od` albo `nadawcaDelegat`) jest osobą `P` z trwającego przekazania → `przekazanie = null`, `zakonczone = true`;
  - (b) jeśli `kier === 'my'` i w `doTo + dw` jest adres osoby `Q` z Zespołu, inny niż `nasz` i inny niż nadawca → `przekazanie = { osoba: Q, od: kiedy }` (pierwsza taka osoba w kolejności adresów). Jeśli źródło przypisania nie jest `'reczne'`: `przypisana = Q`, `przypisanaZrodlo = 'auto'`.

  Na końcu: przypisanie `'auto'` osoby, której nie ma w Zespole → `przypisana = null`, `przypisanaZrodlo = null`. Przekazanie do takiej osoby → `null`. `stanZPrzekazaniem`: przy trwającym przekazaniu `{ status: 'w-toku', oczekujeOd: null, nowa: ocena.nowa }`; przy `zakonczone` bez nowego przekazania → `odNowa()`; inaczej `ocena`.

- [ ] **Step 1: Write the failing tests:**
  - `nasza odpowiedź z Anną w DW przekazuje sprawę Annie`: `przypisana: 'Anna'`, `przypisanaZrodlo: 'auto'`, `przekazanie: { osoba: 'Anna', od: 200 }`.
  - `odpowiedź Anny kończy przekazanie`: `przekazanie: null`, `zakonczone: true`.
  - `odpowiedź Anny z konta kontakt@ jako delegat (Sender) kończy przekazanie`.
  - **`nasza wiadomość z kontakt@ bez Anny nie kończy przekazania`** (Review Focus 1).
  - `nowa wiadomość studenta w trakcie przekazania nie kończy przekazania`.
  - `ręczne przypisanie zostaje, przekazanie i tak się zapisuje`: pop `{ przypisana: 'Bartek', przypisanaZrodlo: 'reczne' }` → `przypisana: 'Bartek'`, `przekazanie.osoba: 'Anna'`.
  - `ręcznie wyczyszczone przypisanie blokuje automat`: pop `{ przypisana: null, przypisanaZrodlo: 'reczne' }` → `przypisana: null`.
  - **`osoba usunięta z Zespołu: przypisanie auto znika, ręczne zostaje`** (Review Focus 2).
  - `adres z Zespołu w DW wiadomości od studenta nie przekazuje sprawy`.
  - `alias dniadaptacyjne@ przypięty do Anny działa jak jej adres`.
  - `stanZPrzekazaniem`: trwające → `w-toku` z zachowanym `nowa`; `zakonczone` → wynik `odNowa()`; bez przekazania → `ocena`.
- [ ] **Step 2: Run** `npx vitest run lib/skrzynka/przekazanie.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run lib/skrzynka/przekazanie.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(skrzynka): przekazanie sprawy osobie z DW`

### Task 8: Wpięcie w synchronizację i przeliczenie do wersji 4

**Files:**
- Modify: `lib/skrzynka/synchronizacja.ts` (`przetworzWatki`, `sprawaZWatku`; `przeliczDoOdpowiedzi` → `przeliczZgloszenia`), `lib/skrzynka/dane.ts` (`wszystkieSprawy()`), `app/skrzynka/page.tsx`
- Test: `lib/skrzynka/synchronizacja.test.ts`

**Interfaces:**
- Consumes: `klasyfikuj`, `kategorieZEtykiet` (Task 6), `ocenPrzekazanie`, `stanZPrzekazaniem` (Task 7), `trybDzialania`, `zapiszDzialania` (Task 2), `czytajUstawienia` (Task 1), `Gmail.etykiety()` (Task 4).
- Produces: `przetworzWatki(g, ids, k: { teraz: number; import: boolean; przeliczenie?: boolean })` (parametr `odNowa` znika razem z `przeliczDoOdpowiedzi`). `przeliczZgloszenia(teraz = Date.now()): Promise<number>` przetwarza `wszystkieSprawy()` z `przeliczenie: true` i zapisuje `wersjaDanych: WERSJA_DANYCH`. `wszystkieSprawy(): Promise<Sprawa[]>`.
- Zasady w `sprawaZWatku`:
  - ustawienia (`czytajUstawienia`) i mapa etykiet (`g.etykiety()`, raz na wywołanie `przetworzWatki`; błąd = pusta mapa i log) pobierasz raz na partię;
  - kategoria: `pop.kategoriaReczna` → bez zmian; `pop` z kategorią inną niż `nieokreslona` i bez `przeliczenie` → bez zmian; inaczej `klasyfikuj`;
  - `kategorieWGmailu` = `kategorieZEtykiet` ze wszystkich etykiet wiadomości wątku;
  - przekazanie: `ocenPrzekazanie` od indeksu pierwszej nowej wiadomości (jak `ocenSprawe`); przy `przeliczenie` od 0 z `pop.przekazanie = null`, zachowując `pop.przypisana`/`przypisanaZrodlo`;
  - status przy zwykłej synchronizacji: `stanZPrzekazaniem(ocena, ..., () => ocenSprawe(null, w, { ...kontekst, import: false }))`;
  - status przy `przeliczenie: true`: `pop.status` bez zmian, z dwoma wyjątkami. Sprawa w `do-odpowiedzi` albo `czeka-na-nich` z trwającym przekazaniem → `w-toku`. Formularz w `czeka-na-nich` bez naszej wiadomości po zgłoszeniu → `do-odpowiedzi` z `oczekujeOd` = czas zgłoszenia;
  - gdy nowa kategoria ma etykietę i różni się od `pop?.kategoria`: wpis `Dzialanie` `{ rodzaj: 'etykieta', szczegoly: 'dodaj „<nazwa>”' + (kategoria spoza KATEGORIE_SPRAW ? ', zdejmij INBOX' : ''), powod: 'reguła <regula>', wynik: 'probnie' }`. W E2 `trybDzialania` zawsze daje `'probnie'`, bo walidacja blokuje włączenie `etykiety`. Wywołaj `trybDzialania` mimo to: jeśli zwróci `'wykonaj'`, rzuć `Error('Zapis etykiet przychodzi w E3')`, żeby nikt nie przeoczył tej ścieżki;
  - kontakt i organizacja z `drugaStrona(w, my, prefiksy)`.
- W `app/skrzynka/page.tsx`: warunek `wersjaDanych < WERSJA_DANYCH` wywołuje `przeliczZgloszenia` zamiast `przeliczDoOdpowiedzi`.

- [ ] **Step 1: Write the failing tests** w `synchronizacja.test.ts` (atrapa `g` z `etykiety` i licznikiem modyfikacji):
  - `nowa sprawa od studenta dostaje kategorię studenci i wpis próbny etykiety`: `zapiszDzialania` wywołane z `wynik: 'probnie'`, `szczegoly` zawiera `CRM/4 Studenci i formularz`.
  - `kategoria ręczna nie zmienia się przy nowej wiadomości`.
  - `nieokreslona liczona od nowa przy nowej wiadomości drugiej strony`.
  - `przekazanie w synchronizacji ustawia w-toku, a odpowiedź Anny wraca do czeka-na-nich`.
  - `przeliczZgloszenia nie zmienia statusów zalatwiona, pominieta, do-przejrzenia, w-toku`.
  - `przeliczZgloszenia: czeka-na-nich z trwającym przekazaniem daje w-toku`.
  - `przeliczZgloszenia: formularz w czeka-na-nich bez odpowiedzi daje do-odpowiedzi`.
  - `przeliczZgloszenia zapisuje wersjaDanych 4`.
  - `ani synchronizacja, ani przeliczenie nie wołają metod modyfikujących Gmail`: `expect(g.wyslij).not.toHaveBeenCalled()` i brak innych wywołań poza `watek`, `historia`, `profil`, `listaWatkow`, `etykiety`.
  - Usuń testy `przeliczDoOdpowiedzi`.
- [ ] **Step 2: Run** `npx vitest run lib/skrzynka/synchronizacja.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run lib/skrzynka`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(skrzynka): kategorie i przekazania w synchronizacji, przeliczenie do wersji 4`

### Task 9: API: ustawienia, ręczna kategoria, dziennik, zgodność

**Files:**
- Modify: `lib/skrzynka/zmiana.ts` (`sprawdzUstawienia`, `sprawdzZmiane`), `lib/skrzynka/typy.ts` (`ZmianaSprawy += kategoria?: Kategoria`), `lib/skrzynka/dane.ts` (`zmienSprawe`), `app/api/skrzynka/ustawienia/route.ts`, `app/api/skrzynka/sprawy/[id]/route.ts`, `app/api/skrzynka/sprawy/route.ts` (POST zbiorczy: zmiana statusu też czyści przekazanie)
- Create: `app/api/skrzynka/dzialania/route.ts`, `app/api/skrzynka/zgodnosc/route.ts`
- Test: `lib/skrzynka/zmiana.test.ts` (utwórz, jeśli nie ma), `app/api/skrzynka/ustawienia/route.test.ts`, `app/api/skrzynka/sprawy/route.test.ts`, `lib/skrzynka/dane.test.ts`

**Interfaces:**
- Produces: `sprawdzUstawienia(body: unknown, k: { sklad: string[]; domena: string }): { zmiana: Partial<UstawieniaSkrzynki> } | { blad: string }`. Nowe pola:
  - `przelaczniki` (częściowe, scalane z obecnymi w trasie): `true` dla `etykiety` / `autozwrotka` / `szkice` → `{ blad: 'Zapis etykiet będzie dostępny od etapu E3.' }` / `'Autozwrotka będzie dostępna od etapu E4.'` / `'Szkice w Gmailu będą dostępne od etapu E7.'`;
  - `zespol`: `imie` musi być w `sklad`; adresy z domeny `k.domena`, inne niż `nasz()`, każdy adres najwyżej u jednej osoby (`{ blad: 'Adres <a> jest już przypisany do <imię>.' }`); najwyżej 30 osób, 10 adresów i 10 obszarów na osobę, obszar do 60 znaków; `kategorie` tylko z `KATEGORIE_SPRAW`;
  - `klasyfikacja` (częściowa): listy tekstów jak `lista()`, do 200 pozycji, bez zamiany na małe litery w `prefiksyFormularza`; `progAdresatow` liczba całkowita 2-50; `etykiety` wartości do 100 znaków, klucze z `KATEGORIE`.
- Produces: `sprawdzZmiane` przyjmuje `kategoria` z `KATEGORIE`. `zmienSprawe(id, z: { status?; przypisana?; nowa?; kategoria? })`: `przypisana` ustawia `przypisanaZrodlo: 'reczne'` (także przy `null`); zmiana `status` ustawia `przekazanie: null`; `kategoria` ustawia `kategoriaReczna: true`, `regula: 'reczna'`.
- Produces: `GET /api/skrzynka/dzialania?probne=1&po=<kursor>` → `StronaDzialan`; `GET /api/skrzynka/zgodnosc` → wynik `zgodnosc(await wszystkieSprawy())`. Obie przez `tylkoWlasciciel`.

- [ ] **Step 1: Write the failing tests:**
  - `zmiana.test.ts`: włączenie `etykiety` → błąd E3; `zespol` z imieniem spoza Składu → błąd; adres spoza domeny → błąd; ten sam adres u dwóch osób → błąd z imieniem; `progAdresatow: 1` → błąd; poprawny `zespol` → `zmiana.zespol` z adresami małymi literami.
  - `ustawienia/route.test.ts`: PATCH z `przelaczniki: { trybProbny: false }` zapisuje scalone przełączniki (reszta bez zmian); `board` dostaje 403.
  - `dane.test.ts`: `zmienSprawe z przypisaniem ustawia źródło reczne`; `zmienSprawe ze statusem czyści przekazanie`; `zmienSprawe z kategorią ustawia kategoriaReczna`.
  - `sprawy/route.test.ts`: POST zbiorczy ze statusem czyści przekazanie.
- [ ] **Step 2: Run** `npx vitest run lib/skrzynka/zmiana.test.ts lib/skrzynka/dane.test.ts app/api/skrzynka`. Expected: FAIL.
- [ ] **Step 3: Implement.** Trasa ustawień pobiera `skladZarzadu()` i `domena(nasz())`. Scalanie częściowych `przelaczniki` i `klasyfikacja` z obecnymi robi trasa przed zapisem.
- [ ] **Step 4: Run** testy z kroku 2. Expected: PASS.
- [ ] **Step 5: Commit** `feat(skrzynka): API ustawień zespołu, klasyfikacji, dziennika i zgodności`

### Task 10: Ustawienia w panelu: przełączniki, Zespół, klasyfikacja, dziennik, zgodność

**Files:**
- Create: `components/skrzynka/PrzelacznikiSkrzynki.tsx`, `components/skrzynka/ZespolSkrzynki.tsx`, `components/skrzynka/KlasyfikacjaSkrzynki.tsx`, `components/skrzynka/DziennikDzialan.tsx`, `components/skrzynka/ZgodnoscEtykiet.tsx` i testy `*.test.tsx` do każdego
- Modify: `components/skrzynka/UstawieniaSkrzynki.tsx` (renderuje nowe sekcje, przekazuje `ustawienia` i `zapisz`; nowy prop `sklad: string[]`), `components/skrzynka/PanelSkrzynki.tsx` (przekazuje `sklad` do Ustawień)

**Interfaces:**
- Consumes: `GET/PATCH /api/skrzynka/ustawienia`, `GET /api/skrzynka/dzialania`, `GET /api/skrzynka/zgodnosc` (Task 9); `fetchZSesja` z `lib/auth/odnow.ts`.
- Produces: komponenty z propsami `{ ustawienia: UstawieniaSkrzynki; zapisz: (z: Partial<UstawieniaSkrzynki>) => Promise<void> }` (dziennik i zgodność bez propsów, same pobierają dane).
- Teksty (dokładnie):
  - Przełączniki: „Synchronizacja - czytanie nowych maili z Gmaila”, „Tryb próbny - zmiany w Gmailu tylko zapisane w dzienniku”, „Etykiety w Gmailu (od etapu E3)”, „Autozwrotka (od etapu E4)”, „Szkice w Gmailu (od etapu E7)”, „Asystent - Streść i Szkic odpowiedzi”. Trzy przełączniki „od etapu” są nieaktywne.
  - Zespół: nagłówek „Zespół i obszary”, opis „Osoba w DW naszej odpowiedzi przejmuje sprawę. Imię wybierasz ze Składu zarządu.” Osoba spoza Składu ma dopisek „nieaktualne”.
  - Klasyfikacja: „Reguły kategorii”, pola list (jeden wpis na linię) i „Próg adresatów oferty”.
  - Dziennik: „Dziennik działań”, przełącznik „tylko próbne”, wiersz „<data> · <rodzaj> · <szczegóły> · <powód>”, „Pokaż więcej” przy kursorze.
  - Zgodność: „Zgodność z Twoimi etykietami: <zgodne> z <razem>”, lista rozbieżności z linkiem `https://mail.google.com/mail/u/0/#all/<id>` (dokładny wzorzec linku do wątku skopiuj z istniejącego kodu, jeśli już jest: `grep -rn "mail.google.com" components lib`).

- [ ] **Step 1: Write the failing tests** (Testing Library, wzór: `UstawieniaSkrzynki.test.tsx`):
  - `PrzelacznikiSkrzynki`: kliknięcie „Tryb próbny” woła `zapisz({ przelaczniki: { ...p, trybProbny: false } })`; przełącznik „Etykiety w Gmailu (od etapu E3)” jest `disabled`.
  - `ZespolSkrzynki`: dodanie osoby ze Składu z adresem i zapis woła `zapisz` z `zespol`; błąd 400 z serwera pokazuje treść błędu.
  - `KlasyfikacjaSkrzynki`: edycja słów oferty zapisuje listę bez pustych linii.
  - `DziennikDzialan`: pokazuje wpisy z atrapy `fetch`; „tylko próbne” dodaje `probne=1` do adresu.
  - `ZgodnoscEtykiet`: pokazuje „Zgodność z Twoimi etykietami: 61 z 71”.
- [ ] **Step 2: Run** `npx vitest run components/skrzynka`. Expected: FAIL.
- [ ] **Step 3: Implement** w stylu obecnych sekcji Ustawień (`deck-card`, `naglowek`, rozmiary tekstu jak w `UstawieniaSkrzynki.tsx`).
- [ ] **Step 4: Run** `npx vitest run components/skrzynka`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(skrzynka): Ustawienia - przełączniki, Zespół, reguły, dziennik i zgodność`

### Task 11: Kategorie i przekazania na liście i w karcie sprawy

**Files:**
- Modify: `lib/skrzynka/widok.ts` (`ETYKIETY_KATEGORII: Record<Kategoria, string>`, `dniPrzekazania(p: Przekazanie, teraz: number): number`), `components/skrzynka/WierszSprawy.tsx`, `components/skrzynka/ListaSpraw.tsx`, `components/skrzynka/WidokSprawy.tsx`, `components/skrzynka/PanelSkrzynki.tsx`, `app/skrzynka/page.tsx` (przekazuje `trybProbny`)
- Test: `lib/skrzynka/widok.test.ts`, `components/skrzynka/ListaSpraw.test.tsx`, `components/skrzynka/WidokSprawy.test.tsx`, `components/skrzynka/PanelSkrzynki.test.tsx`

**Interfaces:**
- Consumes: pola `Sprawa` (Task 1), PATCH `kategoria` (Task 9).
- Produces: `ETYKIETY_KATEGORII` = `uczelnia: 'uczelnia'`, `promocja: 'promocja'`, `oferta: 'oferta'`, `studenci: 'studenci'`, `nieokreslona: 'bez kategorii'`, `wewnetrzna: 'wewnętrzna'`, `systemy-ci: 'GitHub'`, `systemy-kody: 'kody'`, `systemy-google: 'Google'`, `newsletter: 'newsletter'`, `blad-doreczenia: 'zwrot'`.
- Wiersz: znaczniki `ETYKIETY_KATEGORII[s.kategoria]`, „pilne” przy `priorytet: 'wysoki'`, „u: <osoba> · <n> dni” przy przekazaniu (zamiast samego imienia przypisanej), „formularz bez adresu” przy `formularzBezAdresu`.
- Lista: wybór „Kategoria: wszystkie / <kategorie> / bez kategorii” filtruje wczytaną listę po stronie przeglądarki. Wybór zostaje w adresie jako `?kategoria=`.
- Karta: lista wyboru kategorii (PATCH `{ kategoria }`), pod nią „ustalona przez: reguła <regula>” albo „ustawiona ręcznie”.
- Prawy panel Skrzynki: przy `trybProbny` notka „Tryb próbny: zmiany w Gmailu trafiają tylko do dziennika.” Kafelek kokpitu bez zmian; ostrzeżenie w kokpicie przechodzi do E3, gdy pojawią się prawdziwe zmiany w Gmailu.

- [ ] **Step 1: Write the failing tests:**
  - `widok.test.ts`: `dniPrzekazania` liczy pełne dni od `od`.
  - `ListaSpraw.test.tsx`: wybór „studenci” zostawia tylko sprawy `studenci`; „bez kategorii” pokazuje `nieokreslona`.
  - `WidokSprawy.test.tsx`: zmiana kategorii wysyła PATCH `{ kategoria: 'promocja' }`; przy `asystent: false` przyciski asystenta są `disabled` (jeśli Task 3 tego nie pokrył).
  - `PanelSkrzynki.test.tsx`: notka trybu próbnego widoczna przy `trybProbny`.
- [ ] **Step 2: Run** `npx vitest run lib/skrzynka/widok.test.ts components/skrzynka`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** testy z kroku 2. Expected: PASS.
- [ ] **Step 5: Commit** `feat(skrzynka): kategorie, pilne i przekazania na liście i w karcie sprawy`

### Task 12: Weryfikacja całości i wdrożenie

**Files:**
- Modify: `README.md` (sekcja „Skrzynka kontakt@”: przełączniki, Zespół, tryb próbny, kategorie; jedno zdanie, że przeliczenie do wersji 4 uruchamia się samo przy wejściu do Skrzynki)

- [ ] **Step 1:** `npm test`. Expected: wszystkie testy PASS (dziś 145 plików / 1019 testów plus nowe).
- [ ] **Step 2:** `npx tsc --noEmit` i `npm run lint`. Expected: bez błędów.
- [ ] **Step 3:** `npm run build`. Expected: build kończy się sukcesem.
- [ ] **Step 4:** Sprawdź, że `firestore.rules` kończy się regułą `match /{document=**} { allow read, write: if false; }`. Nowa kolekcja `skrzynkaDzialania` jest wtedy zamknięta dla przeglądarki.
- [ ] **Step 5:** `graphify update .`
- [ ] **Step 6: Commit** `docs(skrzynka): README - Skrzynka 4, etapy E1 i E2`
- [ ] **Step 7:** Przegląd całej gałęzi (recenzent na najmocniejszym modelu), poprawki, scalenie do `main`. Push robi użytkownik: `! git push origin main`.
- [ ] **Step 8:** Po wdrożeniu sprawdź w Chrome na produkcji (https://ssuew-analytics.vercel.app/skrzynka):
  - przeliczenie się wykonało (log `[skrzynka] przeliczone sprawy`), sprawy mają kategorie;
  - Ustawienia: przełączniki, Zespół (dodaj jedną osobę testowo), dziennik z wpisami „probnie”, zgodność dla wątków z `DO ODPOWIEDZI`;
  - w Gmailu kontakt@ **nic się nie zmieniło** (etykiety i Odebrane jak przed wdrożeniem);
  - szerokość telefonu 390 px: Ustawienia i lista bez wychodzenia w bok.
