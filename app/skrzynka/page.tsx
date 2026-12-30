import { redirect } from 'next/navigation'
import { after } from 'next/server'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { ktoNaStronie } from '@/lib/auth/naStronie'
import { WERSJA_KLUCZY, czytajStan, czytajUstawienia, liczniki, skladZarzadu, uzupelnijKlucze } from '@/lib/skrzynka/dane'
import { synchronizuj } from '@/lib/skrzynka/synchronizacja'
import { trybDzialania } from '@/lib/skrzynka/dzialania'
import { PanelSkrzynki } from '@/components/skrzynka/PanelSkrzynki'

export const maxDuration = 60
/** Dociągnięcie przy wejściu tylko wtedy, gdy push dawno nic nie przyniósł - tanie zabezpieczenie przed zgubionym powiadomieniem. */
const DOCIAGNIJ_PO_MS = 15 * 60_000

export default async function SkrzynkaPage({ searchParams }: { searchParams: Promise<{ blad?: string; kalendarz?: string; ustawienia?: string; zmiany?: string; sprawa?: string }> }) {
  const kto = await ktoNaStronie()
  if (!kto) redirect('/login')
  // Skrzynka instytucji jest tylko dla właściciela - zarząd wraca do kokpitu.
  if (kto.rola !== 'owner') redirect('/')

  const { blad, kalendarz, ustawienia, zmiany, sprawa } = await searchParams
  const teraz = new Date().getTime()
  const [stan, sklad, ustawieniaSkrzynki] = await Promise.all([
    czytajStan().catch(() => null),
    skladZarzadu().catch(() => [] as string[]),
    czytajUstawienia().catch(() => null),
  ])
  // Raz po wdrożeniu 2a: sprawy zapisane wcześniej nie mają klucza listy i nie pojawiłyby się w zakładkach.
  if (stan && stan.wersjaDanych < WERSJA_KLUCZY) await uzupelnijKlucze().catch((e) => console.error('[skrzynka] klucze:', e))
  // Przeliczanie spraw robi budzik co kwadrans (`dopilnujSkrzynki`): ruszane stąd zjadało
  // cały minutowy limit Gmaila i psuło to, po co właściciel wszedł.
  const l = await liczniki(teraz).catch(() => null)
  if (stan?.polaczona && !stan.import.trwa && (stan.ostatniaSynchronizacja ?? 0) < teraz - DOCIAGNIJ_PO_MS) {
    after(() => synchronizuj().catch((e) => console.error('[skrzynka] wejście:', e)))
  }

  return (
    <main className="mx-auto w-full max-w-[1360px] p-[clamp(16px,2.4vw,34px)]">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
        <Link
          href="/"
          className="mb-2 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-deck-muted transition hover:text-deck-text"
        >
          <ArrowLeft size={12} /> DECK
        </Link>
        <h1 className="text-lg font-semibold text-deck-text">Skrzynka</h1>
        <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.18em] text-deck-muted/70">kontakt@samorzad.ue.wroc.pl</p>
        </div>
        <nav aria-label="Skrzynka" className="flex flex-wrap gap-2 text-[12px]">
          <Link href="/skrzynka/statystyki" className="deck-chip rounded-md px-3 py-1.5 text-deck-muted transition hover:text-deck-text">W liczbach</Link>
          <Link href="/skrzynka/instrukcja" className="deck-chip rounded-md px-3 py-1.5 text-deck-muted transition hover:text-deck-text">Instrukcja dla zarządu</Link>
        </nav>
      </header>
      {/* Do przeglądarki idą tylko liczby i postęp - nigdy token. */}
      {/* Klucz: wybór innej sprawy z wyszukiwarki, gdy Skrzynka jest już otwarta, ma ją przełączyć. */}
      <PanelSkrzynki
        key={sprawa ?? ''}
        otworzSprawe={sprawa || null}
        liczniki={l}
        postep={stan?.import ?? null}
        blad={blad ?? null}
        sklad={sklad}
        email={stan?.email ?? ''}
        kalendarz={stan?.kalendarz === true}
        dysk={stan?.dysk === true}
        zmiany={stan?.zmiany === true}
        zmianyPolaczone={zmiany === 'ok'}
        szkice={!ustawieniaSkrzynki?.przelaczniki.szkice ? 'brak' : trybDzialania(ustawieniaSkrzynki.przelaczniki, 'szkic')}
        kalendarzPolaczony={kalendarz === 'ok'}
        otworzUstawienia={ustawienia === '1'}
        trybProbny={ustawieniaSkrzynki?.przelaczniki.trybProbny ?? true}
      />
    </main>
  )
}
