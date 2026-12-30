'use client'
import { use } from 'react'
import Link from 'next/link'
import type { MojTydzien } from '@/lib/kokpit/mojTydzien'

/** Dla osoby z zarządu: gdzie ma być w najbliższych siedmiu dniach. */
export function PanelMojTydzien({ tydzien }: { tydzien: Promise<MojTydzien | null> }) {
  const t = use(tydzien)
  return (
    <section aria-labelledby="tydzien-tytul" className="deck-card rounded-lg p-[18px]">
      <h2 id="tydzien-tytul" className="text-[17px] font-semibold tracking-[-0.015em]">Mój tydzień</h2>
      {t === null ? (
        <p className="mt-3 text-[12.5px] text-deck-muted">Nie udało się odczytać kalendarza - odśwież stronę za chwilę.</p>
      ) : t.pozycje.length === 0 ? (
        <p className="mt-3 text-[12.5px] text-deck-muted">
          {t.osoba ? 'Przez siedem dni nic nie masz w kalendarzu.' : 'Przez siedem dni nie ma nic wspólnego dla całego zarządu.'}
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-white/8">
          {t.pozycje.map((p) => (
            <li key={p.id}>
              <Link href="/planer" className="group grid grid-cols-[84px_1fr] items-baseline gap-3 py-2.5">
                <span className="text-[12.5px] tabular-nums text-deck-accent">{p.kiedy}</span>
                <span className="min-w-0">
                  <b className="block break-words text-[13.5px] font-semibold text-deck-text transition group-hover:text-deck-accent">{p.tytul}</b>
                  <span className="text-[12px] text-deck-muted">{[p.miejsce, p.wspolne ? 'cały zarząd' : null].filter(Boolean).join(' · ')}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {t && !t.osoba && (
        <p className="mt-3 text-[12px] leading-relaxed text-deck-warn">
          Podpis „{t.podpis}” nie pasuje do nikogo ze Składu zarządu, więc widać tylko wydarzenia wspólne. Poproś właściciela, żeby podpisał Twój kod tak jak w Składzie.
        </p>
      )}
    </section>
  )
}
