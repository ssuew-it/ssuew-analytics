# Skrzynka kontakt@: przekazanie kolejnej kadencji

Dla osoby, która przejmuje opiekę nad skrzynką i D.E.C.K. Konfiguracja od zera jest w [README](../../README.md), w części „Skrzynka kontakt@ (Gmail)”. Haseł i kluczy tu nie ma i nie wolno ich tu wpisywać.

## Co trzeba przejąć

| Co | Gdzie | Po co |
|---|---|---|
| Konto kontakt@ | Google Workspace samorządu | jest właścicielem D.E.C.K. i skrzynki, więc uprawnienia przechodzą razem z kontem |
| Projekt `deck-samorzad` | Google Cloud, ta sama organizacja | zgoda OAuth, Gmail API, Pub/Sub |
| Projekt `ssuew-analytics` | Vercel, zespół DZIAŁ IT SAMORZĄDU | hosting, zmienne środowiskowe, codzienne zadanie |
| Repozytorium `ssuew-it/ssuew-analytics` | GitHub | kod |
| Projekt Firebase | konsola Firebase | baza spraw i ustawień |

Nową osobę dodaj do każdego z tych miejsc, zanim poprzednia straci dostęp.

## Dzień przekazania

1. Zmień hasło i metody odzyskiwania konta kontakt@. Wyloguj inne urządzenia.
2. W Gmailu kontakt@ sprawdź Ustawienia → Konta: usuń delegacje osób z poprzedniej kadencji i dodaj nowe.
3. Wejdź do D.E.C.K. jako kontakt@ → Skrzynka. Zmiana hasła może unieważnić zgodę Google. Jeśli widzisz „Połącz ponownie”, kliknij.
4. Planer → Skład: wpisz nowy zarząd. Skrzynka → Ustawienia → Zespół i obszary: wpisz adresy nowych osób. Osoby spoza Składu są oznaczone jako nieaktualne.
5. Przeczytaj cztery treści autozwrotki i stopkę. Zmiana treści wyłącza autozwrotkę do ponownego zatwierdzenia.
6. Wyślij nowemu zarządowi instrukcję: D.E.C.K. → `/skrzynka/instrukcja`.
7. Odbierz dostęp poprzednikom w Google Cloud, Vercelu, Firebase i GitHubie.

Nie klikaj „Rozłącz” przy zwykłej zmianie osób. Rozłączenie z usuwaniem kasuje sprawy, kontakty i organizacje bez możliwości cofnięcia.

## Gdy coś nie działa

**Nowe maile nie pojawiają się w D.E.C.K.** Google obserwuje skrzynkę najwyżej 7 dni, a codzienne zadanie (`/api/skrzynka/cron`, 5:00 UTC) odnawia obserwację. Wejdź do `/skrzynka` i zobacz, czy jest komunikat. Potem w Vercelu sprawdź, czy zadanie działa i czy w logach nie ma błędów `[skrzynka]`. Na końcu sprawdź subskrypcję push w Pub/Sub.

**„Połącz ponownie” albo błąd autoryzacji.** Google unieważnił token, zwykle po zmianie hasła albo odebraniu dostępu aplikacji. Zaloguj się do D.E.C.K. jako kontakt@ i kliknij „Połącz ponownie”.

**Etykiety w Gmailu się nie zmieniają.** Sprawdź w Ustawieniach, czy przełącznik etykiet jest włączony, tryb próbny wyłączony, a zgoda „Pozwól na zmiany w Gmailu” udzielona. Nieudane zmiany ponawia codzienne zadanie. Co system zrobił i dlaczego, pokazuje Dziennik działań.

**Skończył się dzienny limit autozwrotek.** Najpierw sprawdź, czy to nie fala spamu. Jeśli tak, wyłącz autozwrotkę i dodaj nadawcę do „zawsze pomijaj”. Limit odnawia się następnego dnia. Sprawy trafiają do panelu niezależnie od limitu.

**Autozwrotka odpisała komuś, komu nie powinna.** Wyłącz ją przełącznikiem w Ustawieniach, sprawdź powód w Dzienniku działań i popraw reguły kategorii.

**Trzeba natychmiast zatrzymać wszystko.** Ustawienia → Przełączniki: włącz tryb próbny. System dalej liczy sprawy, ale niczego nie zmienia w Gmailu i niczego sam nie wysyła.

**Zniknęły dane Planera, Dziennika albo Orbity.** Na Dysku kontakt@ są cotygodniowe pliki `deck-kopia-RRRR-MM-DD.json`. Jak z nich odtworzyć bazę, opisuje README, część „Kopia zapasowa całości”.

## Jak długo trzymamy dane

- Sprawa bez ruchu od 24 miesięcy znika z D.E.C.K., razem z osobą, która nie ma innych spraw. Mail zostaje w Gmailu.
- Dziennik działań: 90 dni.
- Maile w Gmailu usuwa człowiek, zgodnie z polityką prywatności samorządu.
