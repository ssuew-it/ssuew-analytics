'use client'
import { useEffect, useState } from 'react'
import { klientSkrzynki } from '@/lib/skrzynka/klient'
import { ETYKIETY_KATEGORII, linkGmail } from '@/lib/skrzynka/widok'

type Wynik = Awaited<ReturnType<typeof klientSkrzynki.zgodnosc>>

/** Spec Skrzynki 4 §8.5: kategorie systemu wobec Twoich ręcznych etykiet - lista do poprawy reguł przed E3. */
export function ZgodnoscEtykiet({ email }: { email: string }) {
  const [w, setW] = useState<Wynik | null>(null)
  const [blad, setBlad] = useState<string | null>(null)

  useEffect(() => {
    let aktywny = true
    klientSkrzynki
      .zgodnosc()
      .then((x) => aktywny && setW(x))
      .catch((e: Error) => aktywny && setBlad(e.message))
    return () => {
      aktywny = false
    }
  }, [])

  if (blad) return <p role="alert" className="text-deck-danger">{blad}</p>
  if (!w) return <p className="font-mono text-[11px] text-deck-muted">Liczę zgodność…</p>
  if (!w.razem) return <p className="text-deck-muted">Żaden wątek nie ma jeszcze Twojej etykiety kategorii.</p>
  return (
    <div className="space-y-1.5">
      <p className="text-deck-text">
        Zgodność z Twoimi etykietami: {w.zgodne} z {w.razem}
      </p>
      {w.rozbieznosci.length > 0 && (
        <ul aria-label="Rozbieżności" className="space-y-1 text-[11.5px]">
          {w.rozbieznosci.map((r) => (
            <li key={r.id} className="text-deck-muted">
              <a href={linkGmail(email, r.id)} target="_blank" rel="noopener noreferrer" className="text-deck-text underline">
                {r.temat}
              </a>{' '}
              · system: {ETYKIETY_KATEGORII[r.system]} · Gmail: {r.gmail.map((k) => ETYKIETY_KATEGORII[k]).join(', ')}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
