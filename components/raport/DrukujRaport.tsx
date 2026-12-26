'use client'
import { Printer } from 'lucide-react'

export function DrukujRaport() {
  return (
    <button type="button" onClick={() => window.print()} className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-white/10 px-3 text-[12px] text-deck-muted transition hover:border-deck-accent/40 hover:text-deck-text print:hidden">
      <Printer size={14} aria-hidden="true" /> Drukuj albo zapisz PDF
    </button>
  )
}
