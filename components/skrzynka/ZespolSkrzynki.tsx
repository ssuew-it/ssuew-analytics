'use client'
import { useState } from 'react'
import { X } from 'lucide-react'
import type { OsobaZespolu } from '@/lib/skrzynka/typy'
import type { ZmianaUstawien } from '@/lib/skrzynka/zmiana'

const rozdziel = (s: string) => s.split(/[,\n]/).map((x) => x.trim()).filter(Boolean)

/**
 * Zespół i obszary (spec Skrzynki 4 §7.3): osoba w DW naszej odpowiedzi
 * przejmuje sprawę. Imię ze Składu zarządu, adresy z domeny samorządu -
 * serwer sprawdza jedno i drugie.
 */
export function ZespolSkrzynki({ zespol, sklad, zapisz, trwa }: {
  zespol: OsobaZespolu[]
  sklad: string[]
  zapisz: (z: ZmianaUstawien, potem?: () => void) => Promise<void>
  trwa: boolean
}) {
  const wolni = sklad.filter((s) => !zespol.some((o) => o.imie === s))
  const [imie, setImie] = useState('')
  const [adresy, setAdresy] = useState('')
  const [obszary, setObszary] = useState('')
  const wybrane = imie || wolni[0] || ''
  const przycisk = 'deck-button rounded-md px-3 py-1 text-[11.5px] disabled:opacity-50'

  return (
    <div className="space-y-2">
      <p className="text-deck-muted">Osoba w DW naszej odpowiedzi przejmuje sprawę. Imię wybierasz ze Składu zarządu.</p>
      {zespol.length ? (
        <ul aria-label="Zespół" className="space-y-1">
          {zespol.map((o) => (
            <li key={o.imie} className="flex items-start justify-between gap-2 rounded-md border border-white/10 px-2.5 py-1.5">
              <div className="min-w-0">
                <span className="font-semibold text-deck-text">{o.imie}</span>
                {!sklad.includes(o.imie) && <span className="ml-2 font-mono text-[9.5px] uppercase tracking-[0.12em] text-deck-warn">nieaktualne</span>}
                <div className="break-all text-[11.5px] text-deck-muted">{o.adresy.join(', ')}</div>
                {o.obszary.length > 0 && <div className="text-[11.5px] text-deck-muted">{o.obszary.join(' · ')}</div>}
              </div>
              <button type="button" aria-label={`Usuń ${o.imie}`} disabled={trwa} onClick={() => void zapisz({ zespol: zespol.filter((x) => x.imie !== o.imie) })}>
                <X size={12} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-deck-muted">Nikogo jeszcze nie ma w Zespole.</p>
      )}
      {wolni.length > 0 && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const nowa = { imie: wybrane, adresy: rozdziel(adresy), obszary: rozdziel(obszary), kategorie: [] }
            void zapisz({ zespol: [...zespol, nowa] }, () => {
              setImie('')
              setAdresy('')
              setObszary('')
            })
          }}
          className="grid gap-1.5 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)]"
        >
          <select aria-label="Osoba" value={wybrane} onChange={(e) => setImie(e.target.value)} className="deck-input rounded-md px-2 py-1">
            {wolni.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <input aria-label="Adresy osoby" value={adresy} onChange={(e) => setAdresy(e.target.value)} placeholder="anna@samorzad.ue.wroc.pl, alias@…" className="deck-input min-w-0 rounded-md px-2 py-1" />
          <input aria-label="Obszary osoby" value={obszary} onChange={(e) => setObszary(e.target.value)} placeholder="np. Dni Adaptacyjne, Juwenalia" className="deck-input min-w-0 rounded-md px-2 py-1 sm:col-start-2" />
          <button type="submit" disabled={trwa || !rozdziel(adresy).length} className={`${przycisk} justify-self-start sm:col-start-2`}>
            Dodaj osobę
          </button>
        </form>
      )}
    </div>
  )
}
