'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarPlus, Search } from 'lucide-react'
import { wywolaj } from '@/lib/asystent/klient'
import type { Rola } from '@/lib/auth/role'
import { useAuth } from '@/lib/auth/useAuth'
import { dzisWarszawa } from '@/lib/czas'
import type { IndeksPalety } from '@/lib/paleta/indeks'
import { zapiszSzkic } from '@/lib/paleta/szkic'
import { ekrany, polecenieDodania, szukaj, type WpisPalety } from '@/lib/paleta/szukaj'
import { adresMiesiaca } from '@/lib/planer/semestry'

const ZDARZENIE = 'deck-paleta'
/** Przyciski „Szukaj” - na telefonie nie ma Ctrl+K. */
export const otworzPalete = () => window.dispatchEvent(new Event(ZDARZENIE))

/** Ctrl+K na każdym ekranie po zalogowaniu. */
export function Paleta() {
  const { rola } = useAuth()
  const [otwarta, setOtwarta] = useState(false)

  useEffect(() => {
    if (!rola) return
    const klawisz = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOtwarta((o) => !o)
      }
    }
    const otworz = () => setOtwarta(true)
    window.addEventListener('keydown', klawisz)
    window.addEventListener(ZDARZENIE, otworz)
    return () => {
      window.removeEventListener('keydown', klawisz)
      window.removeEventListener(ZDARZENIE, otworz)
    }
  }, [rola])

  return rola && otwarta ? <Okno rola={rola} onZamknij={() => setOtwarta(false)} /> : null
}

function Okno({ rola, onZamknij }: { rola: Rola; onZamknij: () => void }) {
  const router = useRouter()
  const [pytanie, setPytanie] = useState('')
  const [wybrany, setWybrany] = useState(0)
  const [indeks, setIndeks] = useState<IndeksPalety | null>(null)
  const [blad, setBlad] = useState(false)
  const pole = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const wrocDo = document.activeElement as HTMLElement | null
    pole.current?.focus()
    let aktualny = true
    wywolaj<IndeksPalety>('/api/paleta').then((i) => { if (aktualny) setIndeks(i) }, () => { if (aktualny) setBlad(true) })
    return () => {
      aktualny = false
      wrocDo?.focus?.()
    }
  }, [])

  const dodanie = polecenieDodania(pytanie, dzisWarszawa(new Date()))
  const znalezione: WpisPalety[] = szukaj(pytanie, [...ekrany(rola), ...(pytanie.trim() ? (indeks?.wpisy ?? []) : [])])
  const dodaj: WpisPalety[] = dodanie
    ? [{
        tytul: `Dodaj: ${dodanie.tytul || 'nowe wydarzenie'}`,
        opis: `Sesja Operacyjna · ${dodanie.data.dzien}.${String(dodanie.data.miesiac).padStart(2, '0')}.${dodanie.data.rok}`,
        // `raz` odróżnia dwa takie same polecenia z rzędu - bez niego drugie nic by nie otworzyło.
        link: `${adresMiesiaca({ m: dodanie.data.miesiac, y: dodanie.data.rok })}&nowe=${dodanie.data.dzien}`,
      }]
    : []
  const wyniki = [...dodaj, ...znalezione]
  const i = Math.min(wybrany, Math.max(0, wyniki.length - 1))

  function wejdz(n: number) {
    const w = wyniki[n]
    if (!w) return
    const nowe = dodanie !== null && n === 0
    if (nowe) zapiszSzkic(dodanie.tytul)
    onZamknij()
    router.push(nowe ? `${w.link}&raz=${Date.now()}` : w.link)
  }

  function klawisz(e: React.KeyboardEvent) {
    const ruch = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (ruch && wyniki.length) setWybrany((i + ruch + wyniki.length) % wyniki.length)
    else if (e.key === 'Enter') wejdz(i)
    else if (e.key === 'Escape') onZamknij()
    // Jedyne pole okna - Tab wyszedłby na ekran pod spodem.
    else if (e.key !== 'Tab') return
    e.preventDefault()
  }

  return (
    <div className="fixed inset-0 z-[90] grid items-start justify-items-center bg-black/60 px-3 pt-[12vh]" onClick={onZamknij}>
      <div role="dialog" aria-modal="true" aria-label="Szukaj w D.E.C.K." className="deck-card w-full max-w-[620px] rounded-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-white/10 px-4">
          <Search size={16} className="shrink-0 text-deck-accent" aria-hidden="true" />
          <input
            ref={pole}
            value={pytanie}
            onChange={(e) => { setPytanie(e.target.value); setWybrany(0) }}
            onKeyDown={klawisz}
            role="combobox"
            aria-expanded="true"
            aria-controls="paleta-wyniki"
            aria-activedescendant={wyniki.length ? `paleta-${i}` : undefined}
            aria-label="Szukaj albo dodaj"
            placeholder="Szukaj albo wpisz: dodaj zebranie 12 marca"
            autoComplete="off"
            className="min-h-14 w-full bg-transparent text-[16px] text-deck-text outline-none placeholder:text-deck-muted/60"
          />
        </div>
        <ul id="paleta-wyniki" role="listbox" aria-label="Wyniki" className="max-h-[52vh] overflow-y-auto p-2">
          {wyniki.map((w, n) => (
            <li
              key={`${w.link}-${w.tytul}-${n}`}
              id={`paleta-${n}`}
              role="option"
              aria-selected={n === i}
              ref={n === i ? (el) => el?.scrollIntoView?.({ block: 'nearest' }) : undefined}
              onMouseMove={() => { if (n !== i) setWybrany(n) }}
              onClick={() => wejdz(n)}
              className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] ${n === i ? 'bg-deck-accent/12 text-deck-accent' : 'text-deck-text'}`}
            >
              {dodanie && n === 0 && <CalendarPlus size={15} aria-hidden="true" />}
              <span className="min-w-0 flex-1 truncate">{w.tytul}</span>
              <span className="max-w-[45%] shrink-0 truncate text-[11.5px] text-deck-muted">{w.opis}</span>
            </li>
          ))}
        </ul>
        <p role="status" className="border-t border-white/10 px-4 py-2.5 text-[11.5px] text-deck-muted">
          {blad
            ? 'Nie udało się pobrać treści modułów - działa tylko przechodzenie do ekranów.'
            : !indeks
              ? 'Wczytuję treść modułów…'
              : indeks.zawiodly.length
                ? `Bez treści z: ${indeks.zawiodly.join(', ')} - nie dało się ich odczytać.`
                : wyniki.length
                  ? 'Strzałki wybierają, Enter otwiera, Esc zamyka.'
                  : 'Nic nie znaleziono.'}
        </p>
      </div>
    </div>
  )
}
