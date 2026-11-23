'use client'
import { useCallback, useEffect, useState } from 'react'
import { klientSkrzynki } from '@/lib/skrzynka/klient'
import { pelnaData } from '@/lib/skrzynka/widok'
import type { StronaDzialan } from '@/lib/skrzynka/typy'

const RODZAJE: Record<string, string> = { etykieta: 'etykieta', archiwum: 'archiwum', autozwrotka: 'autozwrotka', szkic: 'szkic' }
const WYNIKI: Record<string, string> = { probnie: 'próbnie', wykonano: 'wykonano', blad: 'błąd' }

/** Dziennik działań (spec Skrzynki 4 §7.2): co system zrobił albo zrobiłby w Gmailu, od najnowszych. */
export function DziennikDzialan() {
  const [tylkoProbne, setTylkoProbne] = useState(false)
  const [wpisy, setWpisy] = useState<StronaDzialan['dzialania']>([])
  const [nastepna, setNastepna] = useState<string | null>(null)
  const [blad, setBlad] = useState<string | null>(null)
  const [trwa, setTrwa] = useState(true)

  const wczytaj = useCallback(async (probne: boolean, po: string | null) => {
    setTrwa(true)
    setBlad(null)
    try {
      const s = await klientSkrzynki.dzialania(probne, po)
      setWpisy((w) => (po ? [...w, ...s.dzialania] : s.dzialania))
      setNastepna(s.nastepna)
    } catch (e) {
      setBlad((e as Error).message)
    } finally {
      setTrwa(false)
    }
  }, [])

  useEffect(() => {
    let aktywny = true
    klientSkrzynki
      .dzialania(false, null)
      .then((s) => {
        if (!aktywny) return
        setWpisy(s.dzialania)
        setNastepna(s.nastepna)
      })
      .catch((e: Error) => aktywny && setBlad(e.message))
      .finally(() => aktywny && setTrwa(false))
    return () => {
      aktywny = false
    }
  }, [])

  return (
    <div className="space-y-2">
      <label className="flex items-center gap-2 text-deck-muted">
        <input
          type="checkbox"
          aria-label="tylko próbne"
          checked={tylkoProbne}
          onChange={() => {
            setTylkoProbne(!tylkoProbne)
            void wczytaj(!tylkoProbne, null)
          }}
        />
        <span>tylko próbne</span>
      </label>
      {blad && <p role="alert" className="text-deck-danger">{blad}</p>}
      {wpisy.length ? (
        <ul aria-label="Dziennik działań" className="space-y-1 text-[11.5px]">
          {wpisy.map((d) => (
            <li key={d.id} className="break-words text-deck-muted">
              <span className="font-mono text-deck-text">{pelnaData(d.kiedy)}</span> · {RODZAJE[d.rodzaj] ?? d.rodzaj} · {d.szczegoly} · {d.powod} ·{' '}
              <span className={d.wynik === 'blad' ? 'text-deck-danger' : ''}>{WYNIKI[d.wynik] ?? d.wynik}</span>
            </li>
          ))}
        </ul>
      ) : (
        !trwa && !blad && <p className="text-deck-muted">Dziennik jest pusty.</p>
      )}
      {nastepna && (
        <button type="button" disabled={trwa} onClick={() => void wczytaj(tylkoProbne, nastepna)} className="deck-button rounded-md px-3 py-1 text-[11.5px] disabled:opacity-50">
          Pokaż więcej
        </button>
      )}
    </div>
  )
}
