'use client'
import { useState } from 'react'

type Props = {
  wartosc: number | null
  /** Pełny opis dla czytnika ekranu, np. „HR, Zebranie: Maj, 2025/2026”. */
  opis: string
  edycja: boolean
  onZapisz: (v: number) => Promise<void>
}

/** Liczba w tabeli, także taka, której jeszcze nie ma: puste pole da się od razu wypełnić. */
export function KomorkaKpi({ wartosc, opis, edycja, onZapisz }: Props) {
  const zapisane = wartosc === null ? '' : String(wartosc)
  const [tekst, setTekst] = useState(zapisane)
  const [byly, setByly] = useState(zapisane)
  if (byly !== zapisane) {
    setByly(zapisane)
    setTekst(zapisane)
  }

  if (!edycja) return <span className={wartosc === null ? 'text-deck-muted' : ''}>{wartosc === null ? '-' : zapisane.replace('.', ',')}</span>

  async function zatwierdz() {
    const v = Number(tekst)
    // Puste pole nie kasuje liczby w arkuszu, więc nie może wyglądać na skasowane.
    if (tekst.trim() === '' || !Number.isInteger(v) || v < 0) return setTekst(zapisane)
    if (v === wartosc) return
    try {
      await onZapisz(v)
    } catch {
      setTekst(zapisane)
    }
  }

  return (
    <input
      type="number"
      min={0}
      step={1}
      inputMode="numeric"
      aria-label={opis}
      placeholder="-"
      value={tekst}
      onChange={(e) => setTekst(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={zatwierdz}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') setTekst(zapisane)
      }}
      className="w-14 rounded-sm border-b border-dashed border-deck-muted/40 bg-transparent px-0.5 py-1 text-right tabular outline-none [appearance:textfield] placeholder:text-deck-muted hover:border-deck-accent focus:border-solid focus:border-deck-accent [&::-webkit-inner-spin-button]:appearance-none"
    />
  )
}
