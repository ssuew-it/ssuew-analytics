import { redirect } from 'next/navigation'
import { DrukujRaport } from '@/components/raport/DrukujRaport'
import { NaglowekEkranu } from '@/components/ui/NaglowekEkranu'
import { ktoNaStronie } from '@/lib/auth/naStronie'

const ZASADY = [
  {
    tytul: 'Dostajesz maila z kontakt@ w DW',
    tekst: 'To znaczy, że sprawa jest Twoja. Odpowiedz w tym samym wątku przyciskiem „Odpowiedz wszystkim”, żeby kontakt@ też dostał Twoją odpowiedź. Bez tego system nie wie, że sprawa ruszyła, i po 5 dniach roboczych przypomni o niej Strategowi.',
  },
  {
    tytul: 'Masz 3 dni robocze',
    tekst: 'Tyle obiecujemy studentom. Uczelni odpisujemy następnego dnia roboczego. Nie znasz jeszcze odpowiedzi? Napisz, że sprawdzasz i kiedy wrócisz.',
  },
  {
    tytul: 'Sprawa nie jest Twoja',
    tekst: 'Odpowiedz wszystkim, że to nie Twój obszar, i dodaj do DW właściwą osobę. Nie przekazuj maila poza wątkiem, bo historia sprawy się urwie.',
  },
  {
    tytul: 'Etykiety w Gmailu kontakt@',
    tekst: 'DO ODPOWIEDZI: czeka na nas. CZEKAMY: odpisaliśmy, ruch po drugiej stronie. ZROBIONE: zamknięte. System nadaje je sam. Gdy sprawa nie wymaga odpowiedzi, dodaj ręcznie ZROBIONE.',
  },
  {
    tytul: 'Szkice od asystenta',
    tekst: 'Szkic w wątku to propozycja. Przeczytaj go, uzupełnij miejsca „[do uzupełnienia]”, sprawdź fakty i dopiero wyślij. Nic nie wysyła się samo poza potwierdzeniem, że wiadomość dotarła.',
  },
  {
    tytul: 'Czego nie robić',
    tekst: 'Nie włączaj automatycznej odpowiedzi w Gmailu, bo nadawca dostanie dwa potwierdzenia. Nie usuwaj wątków ani etykiet. Nie wysyłaj danych studentów poza wątek sprawy.',
  },
]

/** Jedna strona dla zarządu - do przeczytania przy przejęciu obszaru albo wydrukowania. */
export default async function InstrukcjaSkrzynkiPage() {
  if (!(await ktoNaStronie())) redirect('/login')
  return (
    <main className="raport mx-auto w-full max-w-[820px] p-[clamp(16px,2.4vw,34px)]">
      <NaglowekEkranu tytul="Jak pracujemy z kontakt@" opis="Instrukcja dla zarządu, na jedną stronę">
        <DrukujRaport />
      </NaglowekEkranu>
      <ol className="grid gap-3">
        {ZASADY.map((z) => (
          <li key={z.tytul} className="deck-card raport-karta rounded-lg p-[18px]">
            <h2 className="text-[15px] font-semibold">{z.tytul}</h2>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-deck-muted">{z.tekst}</p>
          </li>
        ))}
      </ol>
    </main>
  )
}
