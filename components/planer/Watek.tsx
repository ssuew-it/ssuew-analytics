'use client'
import { useState } from 'react'
import { Send } from 'lucide-react'
import type { Komentarz } from '@/lib/planer/komentarze'

type Props = {
  komentarze: Komentarz[]
  /** Odrzucenie zostawia wpisaną treść w polu. */
  onDodaj: (tresc: string) => void | Promise<void>
}

/** Dzisiejszy wpis - sama godzina; starszy bez daty wyglądałby na dzisiejszy. */
function kiedy(ms: number): string {
  const d = new Date(ms)
  const godzina = d.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })
  return d.toDateString() === new Date().toDateString() ? godzina : `${d.toLocaleDateString('pl-PL')}, ${godzina}`
}

export function Watek({ komentarze, onDodaj }: Props) {
  const [tresc, setTresc] = useState('')

  const [wysyla, setWysyla] = useState(false)
  const [blad, setBlad] = useState<string | null>(null)

  async function wyslij() {
    const czysta = tresc.trim()
    if (!czysta || wysyla) return
    setWysyla(true)
    setBlad(null)
    try {
      await onDodaj(czysta)
      setTresc('')
    } catch (e) {
      setBlad(`Nie udało się wysłać: ${(e as Error).message}`)
    } finally {
      setWysyla(false)
    }
  }

  return (
    <div className="mt-4 border-t border-white/8 pt-3">
      <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.16em] text-deck-muted/70">
        rozmowa
      </div>

      {komentarze.length === 0 ? (
        <p className="text-[11.5px] text-deck-muted/70">Nikt jeszcze nic nie napisał.</p>
      ) : (
        <div className="space-y-2">
          {komentarze.map((k) => (
            <div key={k.id} className="rounded-md border border-white/8 bg-white/[0.02] px-2.5 py-2">
              <div className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-deck-muted/70">
                {k.autor} · {kiedy(k.utworzone)}
              </div>
              <div className="mt-1 text-[11.5px] leading-relaxed text-deck-text">{k.tresc}</div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-2 flex gap-2">
        <input
          value={tresc}
          onChange={(e) => setTresc(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') void wyslij() }}
          placeholder="Napisz coś…"
          maxLength={2000}
          className="deck-input flex-1 rounded-lg px-2.5 py-1.5 text-[11.5px]"
        />
        <button
          type="button"
          onClick={() => void wyslij()}
          disabled={wysyla}
          aria-label="Wyślij"
          className="grid h-8 w-8 place-items-center rounded-lg border border-deck-accent/40 text-deck-accent transition hover:bg-deck-accent/15 disabled:opacity-40"
        >
          <Send size={13} />
        </button>
      </div>
      {blad && <p role="alert" className="mt-1.5 text-[11px] text-deck-danger">{blad}</p>}
    </div>
  )
}
