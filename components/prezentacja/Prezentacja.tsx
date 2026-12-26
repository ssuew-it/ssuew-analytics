'use client'
import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight, Maximize, X } from 'lucide-react'
import { TloLogowania } from '@/components/deck/TloLogowania'
import { ograniczonyRuch } from '@/lib/deck/rozbicie'
import { easeOutCubic, formatNumber } from '@/lib/format'
import type { Scena } from '@/lib/prezentacja/sceny'

const LICZENIE_MS = 1400

/** Liczy od zera - na scenie to efekt wejścia, a obok nie ma innych liczb, które by myliło. */
function Licznik({ wartosc, miejsca }: { wartosc: number; miejsca: number }) {
  // Zero także przy ograniczonym ruchu: serwer nie zna ustawienia, a różny tekst psuje hydrację.
  const [n, setN] = useState(0)
  useEffect(() => {
    if (ograniczonyRuch()) {
      setN(wartosc)
      return
    }
    const start = performance.now()
    let uchwyt = requestAnimationFrame(function krok(teraz) {
      const t = Math.min(1, Math.max(0, (teraz - start) / LICZENIE_MS))
      setN(t < 1 ? wartosc * easeOutCubic(t) : wartosc)
      if (t < 1) uchwyt = requestAnimationFrame(krok)
    })
    return () => cancelAnimationFrame(uchwyt)
  }, [wartosc])
  return (
    <>
      <span aria-hidden="true" className="tabular-nums">{formatNumber(n, miejsca)}</span>
      <span className="sr-only">{formatNumber(wartosc, miejsca)}</span>
    </>
  )
}

const PRZYCISK = 'grid h-11 w-11 place-items-center rounded-lg border border-white/10 bg-black/30 text-deck-muted transition hover:border-deck-accent/40 hover:text-deck-text disabled:opacity-30'

export function Prezentacja({ sceny, zawiodly }: { sceny: Scena[]; zawiodly: string[] }) {
  const router = useRouter()
  const [i, setI] = useState(0)
  const idz = useCallback((o: number) => setI((n) => Math.min(sceny.length - 1, Math.max(0, n + o))), [sceny.length])
  const wyjdz = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    router.push('/')
  }, [router])

  useEffect(() => {
    const klawisz = (e: KeyboardEvent) => {
      // Spacja i Enter na przycisku mają działać jak na przycisku.
      if ((e.key === ' ' || e.key === 'Enter') && e.target instanceof HTMLButtonElement) return
      if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key)) idz(1)
      else if (['ArrowLeft', 'PageUp'].includes(e.key)) idz(-1)
      else if (e.key === 'Home') setI(0)
      // Na pełnym ekranie pierwszy Esc zabiera przeglądarka.
      else if (e.key === 'Escape') wyjdz()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', klawisz)
    return () => window.removeEventListener('keydown', klawisz)
  }, [idz, wyjdz])

  const s = sceny[i]
  const maks = Math.max(1, ...(s.slupki?.dane.map((d) => d.wartosc) ?? []))
  return (
    <main className="fixed inset-0 z-50 overflow-y-auto overflow-x-hidden bg-deck-bg-deep">
      <TloLogowania scena="siec" moc={0.16} />
      <div className="relative z-10 flex min-h-full flex-col px-[clamp(20px,6vw,110px)] py-[clamp(20px,4vh,60px)]">
        <section key={s.id} aria-live="polite" className="scena flex flex-1 flex-col justify-center gap-[clamp(18px,3.5vh,44px)] py-6">
          <div>
            <p className="text-[clamp(14px,1.5vw,24px)] font-medium text-deck-accent">{s.nad}</p>
            <h1 className={`mt-2 font-bold leading-[1.08] tracking-[-0.03em] ${s.liczba || s.lista ? 'text-[clamp(26px,3.6vw,60px)]' : 'text-[clamp(40px,8vw,130px)]'}`}>{s.tytul}</h1>
          </div>
          {s.liczba && (
            <p className="flex flex-wrap items-baseline gap-x-4 leading-none">
              <span className="text-[clamp(72px,15vw,240px)] font-extrabold tracking-[-0.05em] text-deck-text"><Licznik wartosc={s.liczba.wartosc} miejsca={s.liczba.miejsca} /></span>
              <span className="text-[clamp(22px,3.4vw,56px)] font-semibold text-deck-muted">{s.liczba.jednostka}</span>
            </p>
          )}
          {s.opis && <p className="text-[clamp(16px,1.9vw,30px)] text-deck-muted">{s.opis}</p>}
          {s.slupki && s.slupki.dane.length > 1 && (
            <figure>
              <figcaption className="mb-3 text-[clamp(12px,1.1vw,18px)] text-deck-muted">{s.slupki.podpis}</figcaption>
              <ul className="flex h-[clamp(110px,22vh,260px)] max-w-[1200px] items-stretch gap-[clamp(6px,1.4vw,22px)]">
                {s.slupki.dane.map((d, n) => (
                  <li key={d.nazwa} className="flex min-w-0 flex-1 flex-col justify-end text-center text-[clamp(11px,1.2vw,19px)]">
                    <span className={d.teraz ? 'font-bold text-deck-accent' : 'text-deck-muted'}>{d.wartosc.toLocaleString('pl-PL')}{s.slupki!.jednostka}</span>
                    <span className="mt-1 flex min-h-0 flex-1 items-end" aria-hidden="true">
                      <i className="scena-slupek block w-full rounded-t-md" style={{ height: `${Math.max(2, (d.wartosc / maks) * 100)}%`, background: d.teraz ? 'var(--color-deck-accent)' : 'rgba(148, 163, 184, 0.32)', animationDelay: `${300 + n * 90}ms` }} />
                    </span>
                    <span className="mt-1.5 truncate text-deck-muted">{d.nazwa}</span>
                  </li>
                ))}
              </ul>
            </figure>
          )}
          {s.lista && (
            <ul className="grid max-w-[1100px] gap-[clamp(8px,1.6vh,18px)]">
              {s.lista.map((x, n) => (
                <li key={n} className="scena-wiersz flex flex-wrap items-baseline justify-between gap-x-6 border-b border-white/10 pb-[clamp(6px,1.2vh,14px)]" style={{ animationDelay: `${300 + n * 140}ms` }}>
                  <span className="text-[clamp(17px,2.1vw,34px)] font-semibold">{x.tytul}</span>
                  <span className="text-[clamp(14px,1.5vw,24px)] text-deck-accent">{x.szczegol}</span>
                </li>
              ))}
            </ul>
          )}
          {i === 0 && zawiodly.length > 0 && <p role="alert" className="text-[14px] text-deck-danger">Bez plansz z: {zawiodly.join(', ')} - nie udało się ich odczytać.</p>}
        </section>

        <nav aria-label="Sterowanie prezentacją" className="flex items-center gap-2">
          <button type="button" className={PRZYCISK} onClick={() => idz(-1)} disabled={i === 0} aria-label="Poprzednia plansza"><ChevronLeft size={20} /></button>
          <button type="button" className={PRZYCISK} onClick={() => idz(1)} disabled={i === sceny.length - 1} aria-label="Następna plansza"><ChevronRight size={20} /></button>
          <span className="px-2 font-mono text-[13px] text-deck-muted">{i + 1} / {sceny.length}</span>
          {/* iPhone nie ma pełnego ekranu dla stron - przycisk nic by tam nie zrobił. */}
          <button type="button" className={`${PRZYCISK} ml-auto hidden md:grid`} onClick={() => void document.documentElement.requestFullscreen?.().catch(() => {})} aria-label="Pełny ekran"><Maximize size={18} /></button>
          <button type="button" className={`${PRZYCISK} ml-auto md:ml-0`} onClick={wyjdz} aria-label="Zakończ prezentację"><X size={20} /></button>
        </nav>
      </div>
    </main>
  )
}
