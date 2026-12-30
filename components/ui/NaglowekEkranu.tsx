import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'

export function Powrot({ href, nazwa }: { href: string; nazwa: string }) {
  return (
    <Link href={href} className="mb-2 inline-flex min-h-9 items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-deck-muted transition hover:text-deck-text print:hidden">
      <ArrowLeft size={12} /> {nazwa}
    </Link>
  )
}

/** Powrót do kokpitu i tytuł ekranu; `children` po prawej (przyciski). */
export function NaglowekEkranu({ tytul, opis, children }: { tytul: string; opis?: string; children?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <Powrot href="/" nazwa="DECK" />
        <h1 className="text-lg font-semibold text-deck-text">{tytul}</h1>
        {opis && <p className="mt-1 text-[12.5px] text-deck-muted">{opis}</p>}
      </div>
      {children}
    </header>
  )
}
