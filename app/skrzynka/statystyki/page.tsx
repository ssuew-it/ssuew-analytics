import Link from 'next/link'
import { redirect } from 'next/navigation'
import { DrukujRaport } from '@/components/raport/DrukujRaport'
import { PytaniaStudentow } from '@/components/skrzynka/PytaniaStudentow'
import { StatystykiSkrzynki } from '@/components/skrzynka/StatystykiSkrzynki'
import { NaglowekEkranu } from '@/components/ui/NaglowekEkranu'
import { ktoNaStronie } from '@/lib/auth/naStronie'
import { WERSJA_DANYCH, czytajStan, doLiczb, sprawyZOkresu } from '@/lib/skrzynka/dane'
import { OKRESY, okresStatystyk, poczatekOkresu } from '@/lib/skrzynka/okresStatystyk'
import { oCoPytaja } from '@/lib/skrzynka/pytania'
import { policzStatystyki } from '@/lib/skrzynka/statystyki'
import { statystykiStron } from '@/lib/strony/dane'

/** Liczby widzi cały zarząd: nie ma w nich adresów ani treści, a tematy tylko z zamkniętej listy. Podział na osoby - tylko właściciel. */
export default async function StatystykiSkrzynkiPage({ searchParams }: { searchParams: Promise<{ dni?: string }> }) {
  const kto = await ktoNaStronie()
  if (!kto) redirect('/login')
  const dni = okresStatystyk((await searchParams).dni)
  const teraz = new Date().getTime()
  const od = poczatekOkresu(dni, teraz)
  const wlasciciel = kto.rola === 'owner'
  const [sprawy, stan, strony] = await Promise.all([
    sprawyZOkresu(od).catch((e) => {
      console.error('[skrzynka] statystyki:', e)
      return null
    }),
    czytajStan().catch(() => null),
    // Search Console jest tylko dla właściciela; bez niego zostają same maile.
    wlasciciel ? statystykiStron().catch(() => []) : [],
  ])
  const frazy = strony.flatMap((x) => (x.ok ? x.dane.zapytania : []))
  const chip = 'inline-flex min-h-9 items-center rounded-md border border-white/10 px-3 text-[12px] transition hover:border-deck-accent/40 hover:text-deck-text'

  return (
    <main className="raport mx-auto w-full max-w-[1100px] p-[clamp(16px,2.4vw,34px)]">
      <NaglowekEkranu tytul="Skrzynka w liczbach" opis="Zgłoszenia do kontakt@ i to, jak szybko odpisujemy. Bez reklam i automatów.">
        <div className="flex flex-wrap gap-2 print:hidden">
          {OKRESY.map((o) => (
            <Link key={o.dni} href={`/skrzynka/statystyki?dni=${o.dni}`} aria-current={o.dni === dni ? 'page' : undefined} className={`${chip} ${o.dni === dni ? 'border-deck-accent/50 text-deck-accent' : 'text-deck-muted'}`}>
              {o.nazwa}
            </Link>
          ))}
          <a href={`/api/skrzynka/statystyki?dni=${dni}`} className={`${chip} text-deck-muted`}>Pobierz do Excela</a>
          <DrukujRaport />
        </div>
      </NaglowekEkranu>
      {stan && stan.wersjaDanych < WERSJA_DANYCH && (
        <p role="status" className="mb-3 text-[12.5px] text-deck-warn">Starsze sprawy są jeszcze przeliczane, więc liczby mogą być niepełne. Przeliczanie rusza przy wejściu do Skrzynki.</p>
      )}
      {sprawy ? (
        <>
          <StatystykiSkrzynki s={policzStatystyki(sprawy.map((s) => doLiczb(s, od)), od, teraz)} zOsobami={wlasciciel} />
          <PytaniaStudentow p={oCoPytaja(sprawy, frazy)} zGoogle={frazy.length > 0} />
        </>
      ) : (
        <p role="alert" className="text-[12.5px] text-deck-danger">Nie udało się policzyć statystyk - odśwież stronę za chwilę.</p>
      )}
    </main>
  )
}
