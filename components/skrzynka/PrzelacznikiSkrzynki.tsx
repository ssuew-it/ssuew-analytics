'use client'
import type { Przelaczniki } from '@/lib/skrzynka/typy'
import type { ZmianaUstawien } from '@/lib/skrzynka/zmiana'

type Klucz = keyof Przelaczniki

/** Kolejność i opisy przełączników (spec Skrzynki 4 §7.1). */
const POZYCJE: { klucz: Klucz; nazwa: string; opis: string }[] = [
  { klucz: 'synchronizacja', nazwa: 'Synchronizacja', opis: 'czytanie nowych maili z Gmaila' },
  { klucz: 'asystent', nazwa: 'Asystent', opis: 'Streść i Szkic odpowiedzi w panelu' },
  { klucz: 'trybProbny', nazwa: 'Tryb próbny', opis: 'trzy przełączniki niżej tylko zapisują w dzienniku, co by zrobiły' },
  { klucz: 'etykiety', nazwa: 'Etykiety w Gmailu', opis: 'DO ODPOWIEDZI, CZEKAMY, ZROBIONE i kategoria; załatwione i newslettery znikają z Odebranych' },
  { klucz: 'autozwrotka', nazwa: 'Autozwrotka', opis: 'krótkie „dotarło do nas” po nowej wiadomości od człowieka' },
  { klucz: 'szkice', nazwa: 'Szkice w Gmailu', opis: 'szkice odpowiedzi do zaznaczonych spraw; wysyła je zawsze człowiek' },
]
const ZE_ZGODA: Klucz[] = ['etykiety', 'szkice']

/** Wyłączniki modułu. Każde kliknięcie zapisuje jeden przełącznik - serwer scala go z resztą. */
export function PrzelacznikiSkrzynki({ p, zapisz, trwa, zgodaZmian = false, zwrotkaGotowa = false }: {
  p: Przelaczniki
  zapisz: (z: ZmianaUstawien) => Promise<void>
  trwa: boolean
  /** Google pozwolił na zmiany w Gmailu. */
  zgodaZmian?: boolean
  /** Treść zatwierdzona i jest link do informacji o danych. */
  zwrotkaGotowa?: boolean
}) {
  const przeszkoda = (k: Klucz) =>
    ZE_ZGODA.includes(k) && !zgodaZmian ? 'najpierw pozwól na zmiany w Gmailu' : k === 'autozwrotka' && !zwrotkaGotowa ? 'najpierw zatwierdź treść w sekcji Autozwrotka' : null

  return (
    <div className="space-y-3">
      <ul aria-label="Przełączniki" className="space-y-1.5">
        {POZYCJE.map((x) => {
          const powod = przeszkoda(x.klucz)
          // Włączony da się zawsze wyłączyć, nawet gdy zgoda w międzyczasie przepadła.
          const zablokowany = powod !== null && !p[x.klucz]
          return (
            <li key={x.klucz}>
              <label className="flex items-start gap-2">
                <input
                  type="checkbox"
                  aria-label={x.nazwa}
                  className="mt-0.5"
                  checked={p[x.klucz]}
                  disabled={trwa || zablokowany}
                  onChange={() => void zapisz({ przelaczniki: { [x.klucz]: !p[x.klucz] } })}
                />
                <span className="min-w-0">
                  <span className={zablokowany ? 'text-deck-muted' : 'text-deck-text'}>{x.nazwa}</span>
                  <span className="text-deck-muted"> - {x.opis}</span>
                  {powod && <span className="block text-[11.5px] text-deck-warn">{powod}</span>}
                </span>
              </label>
            </li>
          )
        })}
      </ul>
      {zgodaZmian ? (
        <p className="text-deck-muted">Google pozwala D.E.C.K. zmieniać etykiety i tworzyć szkice.</p>
      ) : (
        <div className="space-y-2">
          <p className="text-deck-muted">
            Etykiety i szkice wymagają zgody Google. Najpierw dodaj zakres gmail.modify na ekranie zgody w projekcie deck-samorzad. Kalendarz i Dysk zostaną połączone.
          </p>
          <a href="/api/skrzynka/zmiany" className="deck-button inline-flex rounded-md px-3 py-1 text-[11.5px]">
            Pozwól na zmiany w Gmailu
          </a>
        </div>
      )}
    </div>
  )
}
