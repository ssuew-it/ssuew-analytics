'use client'
import type { Przelaczniki } from '@/lib/skrzynka/typy'
import type { ZmianaUstawien } from '@/lib/skrzynka/zmiana'

/** Kolejność i opisy przełączników (spec Skrzynki 4 §7.1). `etap` - włączenie możliwe dopiero w tym etapie. */
const POZYCJE: { klucz: keyof Przelaczniki; nazwa: string; opis: string; etap?: string }[] = [
  { klucz: 'synchronizacja', nazwa: 'Synchronizacja', opis: 'Synchronizacja - czytanie nowych maili z Gmaila' },
  { klucz: 'trybProbny', nazwa: 'Tryb próbny', opis: 'Tryb próbny - zmiany w Gmailu tylko zapisane w dzienniku' },
  { klucz: 'etykiety', nazwa: 'Etykiety w Gmailu', opis: 'Etykiety w Gmailu (od etapu E3)', etap: 'E3' },
  { klucz: 'autozwrotka', nazwa: 'Autozwrotka', opis: 'Autozwrotka (od etapu E4)', etap: 'E4' },
  { klucz: 'szkice', nazwa: 'Szkice w Gmailu', opis: 'Szkice w Gmailu (od etapu E7)', etap: 'E7' },
  { klucz: 'asystent', nazwa: 'Asystent', opis: 'Asystent - Streść i Szkic odpowiedzi' },
]

/** Wyłączniki modułu. Każde kliknięcie zapisuje jeden przełącznik - serwer scala go z resztą. */
export function PrzelacznikiSkrzynki({ p, zapisz, trwa }: { p: Przelaczniki; zapisz: (z: ZmianaUstawien) => Promise<void>; trwa: boolean }) {
  return (
    <ul aria-label="Przełączniki" className="space-y-1.5">
      {POZYCJE.map((x) => (
        <li key={x.klucz}>
          <label className={`flex items-center gap-2 ${x.etap ? 'text-deck-muted' : 'text-deck-text'}`}>
            <input
              type="checkbox"
              aria-label={x.nazwa}
              checked={p[x.klucz]}
              disabled={trwa || Boolean(x.etap)}
              onChange={() => void zapisz({ przelaczniki: { [x.klucz]: !p[x.klucz] } })}
            />
            <span>{x.opis}</span>
          </label>
        </li>
      ))}
    </ul>
  )
}
