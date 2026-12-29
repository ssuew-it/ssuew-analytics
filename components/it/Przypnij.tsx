'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Pin } from 'lucide-react'
import { klientIt } from '@/lib/it/klient'
import { MAKS_TYTULU } from '@/lib/it/zadania'

/** Sprawa z GitHuba na tablicę zadań, z linkiem. */
export function Przypnij({ tytul, projekt, link, jest }: { tytul: string; projekt: string | null; link: string; jest: boolean }) {
  const router = useRouter()
  const [stan, setStan] = useState<'wolne' | 'trwa' | 'jest' | 'blad'>('wolne')
  if (jest || stan === 'jest') return <span className="inline-flex shrink-0 items-center gap-1 text-[12px] text-deck-accent"><Check size={13} aria-hidden="true" /> na tablicy</span>
  return (
    <button
      type="button"
      disabled={stan === 'trwa'}
      aria-label={`Przypnij na tablicę: ${tytul}`}
      onClick={async () => {
        setStan('trwa')
        try {
          await klientIt.zapiszZadanie({ tytul: tytul.slice(0, MAKS_TYTULU), projekt, link, kto: '', termin: null, stan: 'czeka', przypiete: true })
          setStan('jest')
          router.refresh()
        } catch {
          setStan('blad')
        }
      }}
      className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md border border-white/10 px-2.5 text-[12px] text-deck-muted transition hover:border-deck-accent/40 hover:text-deck-text disabled:opacity-50"
    >
      <Pin size={13} aria-hidden="true" /> {stan === 'blad' ? 'Nie udało się, ponów' : 'Przypnij'}
    </button>
  )
}
