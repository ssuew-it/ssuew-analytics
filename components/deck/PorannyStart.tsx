'use client'
import { useEffect, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { odmiana } from '@/lib/asystent/fakty'
import { czyStart, sluchajStartu, zakonczStart } from '@/lib/deck/porannyStart'
import type { Pilnosc, PozycjaNaDzis } from '@/lib/nadzis/lista'

const KOLOR: Record<Pilnosc, string> = { pilne: 'text-deck-danger', dzis: 'text-deck-accent', wkrotce: 'text-deck-warn' }
const OBROT_MS = 2000
const CZAS_MS = 3300
const MAKS_CELI = 12
const PODPISY = 3
/** Im pilniejsze, tym bliżej środka (ułamek promienia). */
const PROMIEN: Record<Pilnosc, number> = { pilne: 0.4, dzis: 0.65, wkrotce: 0.88 }

/**
 * Pierwsze wejście dnia: radar raz omiata ekran i zapala sprawy z „Na dziś”,
 * najpierw pilne (tak posortowana jest lista). Dotknięcie albo klawisz pomija.
 */
export function PorannyStart({ pozycje }: { pozycje: PozycjaNaDzis[] }) {
  const gra = useSyncExternalStore(sluchajStartu, czyStart, () => false)

  useEffect(() => {
    if (!gra) return
    const zegar = setTimeout(zakonczStart, CZAS_MS)
    window.addEventListener('keydown', zakonczStart)
    return () => {
      clearTimeout(zegar)
      window.removeEventListener('keydown', zakonczStart)
    }
  }, [gra])

  if (!gra) return null
  const cele = pozycje.slice(0, MAKS_CELI)
  const pilne = pozycje.filter((p) => p.pilnosc === 'pilne').length

  // Portal: karta ma backdrop-filter, więc „fixed” w środku nie objąłby ekranu.
  return createPortal(
    <div
      className="deck-start"
      data-testid="poranny-start"
      onClick={zakonczStart}
      style={{ '--start-czas': `${CZAS_MS}ms`, '--start-obrot': `${OBROT_MS}ms` } as React.CSSProperties}
    >
      <div className="grid justify-items-center gap-6 px-4 text-center">
        <div className="deck-start-radar" aria-hidden="true">
          <div className="deck-start-wiazka" />
          {cele.map((p, i) => {
            const czesc = (i + 0.5) / cele.length
            const kat = czesc * Math.PI * 2
            const r = PROMIEN[p.pilnosc] * 50
            return (
              <span
                key={p.id}
                className={`deck-start-cel ${KOLOR[p.pilnosc]}`}
                style={{ left: `${50 + Math.sin(kat) * r}%`, top: `${50 - Math.cos(kat) * r}%`, animationDelay: `${czesc * OBROT_MS}ms` }}
              />
            )
          })}
        </div>
        <div>
          <p className="text-[20px] font-semibold text-deck-text">
            {odmiana(pozycje.length, ['sprawa', 'sprawy', 'spraw'])} na dziś{pilne > 0 && <span className="text-deck-danger">, w tym pilne: {pilne}</span>}
          </p>
          <ul className="mt-2 grid gap-1 text-[13px] text-deck-muted">
            {cele.slice(0, PODPISY).map((p, i) => (
              <li key={p.id} className="deck-licznik max-w-[80vw] truncate" style={{ animationDelay: `${((i + 0.5) / cele.length) * OBROT_MS}ms` }}>
                {p.tytul}
              </li>
            ))}
          </ul>
          <button type="button" onClick={zakonczStart} className="mt-3 min-h-9 px-3 text-[12px] text-deck-muted underline underline-offset-2">
            Pomiń
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
