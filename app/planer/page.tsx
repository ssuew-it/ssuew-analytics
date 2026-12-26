import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { ktoNaStronie } from '@/lib/auth/naStronie'
import { dniWMiesiacu } from '@/lib/planer/daty'
import { miesiacNaTekst, semestryDoWyboru, wybranySemestr } from '@/lib/planer/semestry'
import { obrazPlanera, type ObrazPlanera } from '@/lib/planer/obraz'
import { PlanerClient } from '@/components/planer/PlanerClient'

export default async function PlanerPage({ searchParams }: { searchParams: Promise<{ semestr?: string; miesiac?: string; nowe?: string; raz?: string }> }) {
  const kto = await ktoNaStronie()
  if (!kto) redirect('/login')

  const teraz = new Date()
  const { semestr: zAdresu, miesiac, nowe, raz } = await searchParams
  const semestry = semestryDoWyboru(teraz)
  const semestr = wybranySemestr(zAdresu, teraz)
  const start = semestr.miesiace.find((m) => miesiacNaTekst(m) === miesiac) ?? null
  // Polecenie „dodaj ... 12 marca” z Ctrl+K; dzień spoza miesiąca pomijamy.
  const dzienNowego = start && /^\d{1,2}$/.test(nowe ?? '') && Number(nowe) >= 1 && Number(nowe) <= dniWMiesiacu(start.y, start.m) ? Number(nowe) : null
  const i = semestry.findIndex((s) => s.id === semestr.id)

  // Konta z hasłem subskrybują Firestore same. Osoba na kodzie nie ma konta
  // Firebase - bez obrazu z serwera widziała pusty kalendarz.
  const naZywo = !kto.uid.startsWith('kod:')
  const poczatkowy: ObrazPlanera | null = naZywo
    ? null
    : await obrazPlanera(semestr.id).catch(() => null)

  return (
    <main className="mx-auto w-full max-w-[1360px] p-[clamp(16px,2.4vw,34px)]">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            href="/"
            className="mb-2 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-deck-muted transition hover:text-deck-text"
          >
            <ArrowLeft size={12} /> DECK
          </Link>
          <h1 className="text-lg font-semibold text-deck-text">Planer semestru</h1>
          <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.18em] text-deck-muted/70">
            {semestr.nazwa}
          </p>
          <nav aria-label="Semestry" className="mt-2.5 flex flex-wrap gap-1.5">
            {semestry.map((s) => (
              <Link
                key={s.id}
                href={`/planer?semestr=${s.id}`}
                aria-current={s.id === semestr.id ? 'page' : undefined}
                className="deck-chip rounded-lg px-2.5 py-1.5 text-[11.5px] text-deck-muted transition hover:text-deck-text aria-[current=page]:border-deck-accent/45 aria-[current=page]:text-deck-accent"
              >
                {s.nazwa}
              </Link>
            ))}
          </nav>
        </div>
        {kto.rola !== 'owner' && (
          <span className="deck-chip rounded-lg px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-deck-muted">
            podgląd
          </span>
        )}
      </header>

      <PlanerClient
        // Inny semestr albo miesiąc z adresu to nowy ekran, nie stary stan z nowymi danymi.
        key={`${semestr.id}-${miesiac ?? ''}-${raz ?? ''}`}
        semestr={semestr}
        rola={kto.rola}
        kto={kto.email}
        poczatkowy={poczatkowy}
        naZywo={naZywo}
        start={start}
        poprzedni={semestry[i - 1]?.miesiace.at(-1) ?? null}
        nowe={dzienNowego}
        nastepny={semestry[i + 1]?.miesiace[0] ?? null}
      />
    </main>
  )
}
