'use client'
import { useState } from 'react'
import { Check, Play } from 'lucide-react'
import { WARIANTY, type Wariant } from '@/lib/asystent/gemini'
import { klient, type ProbaOdprawy } from '@/lib/asystent/klient'
import { naDobe } from '@/lib/asystent/neurony'
import { TrescOdprawy } from './PanelOdprawy'

const OPIS: Record<Wariant, { nazwa: string; opis: string }> = {
  szybki: { nazwa: 'Szybki', opis: 'Gemma 4. Odpowiada w kilka sekund, zużywa mało darmowego limitu.' },
  mocny: { nazwa: 'Mocny', opis: 'GPT-OSS 120B. Dłużej się zastanawia i zużywa więcej limitu.' },
}
type Proba = { stan: 'czeka' } | { stan: 'jest'; wynik: ProbaOdprawy } | { stan: 'blad'; komunikat: string }

/** Ta sama odprawa od dwóch modeli obok siebie. Próby niczego nie zapisują, zmienia dopiero wybór. */
export function PorownanieOdpraw({ wybrany: poczatkowy }: { wybrany: Wariant }) {
  const [proby, setProby] = useState<Partial<Record<Wariant, Proba>>>({})
  const [wybrany, setWybrany] = useState(poczatkowy)
  const [blad, setBlad] = useState<string | null>(null)
  const trwa = WARIANTY.some((w) => proby[w]?.stan === 'czeka')
  const ustaw = (w: Wariant, p: Proba) => setProby((s) => ({ ...s, [w]: p }))

  const porownaj = () => {
    for (const w of WARIANTY) {
      ustaw(w, { stan: 'czeka' })
      klient.probaOdprawy(w).then(
        (wynik) => ustaw(w, { stan: 'jest', wynik }),
        (e) => ustaw(w, { stan: 'blad', komunikat: e instanceof Error ? e.message : 'Nie udało się.' }),
      )
    }
  }
  const wybierz = (w: Wariant) => {
    setBlad(null)
    klient.wybierzModel(w).then(() => setWybrany(w), (e) => setBlad(e instanceof Error ? e.message : 'Nie udało się zapisać wyboru.'))
  }

  return (
    <>
      <button type="button" onClick={porownaj} disabled={trwa} className="deck-button inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-[13px] disabled:opacity-60">
        <Play size={14} aria-hidden="true" />
        {trwa ? 'Modele piszą...' : 'Ułóż obie odprawy'}
      </button>
      {blad && <p role="alert" className="mt-3 text-[12px] text-deck-danger">{blad}</p>}
      <div className="mt-5 grid items-start gap-4 lg:grid-cols-2">
        {WARIANTY.map((w) => {
          const p = proby[w]
          const zapas = p?.stan === 'jest' && p.wynik.tokeny ? naDobe(w, p.wynik.tokeny) : null
          return (
            <section key={w} aria-label={OPIS[w].nazwa} className={`deck-card min-w-0 rounded-lg p-[18px] ${wybrany === w ? 'border-deck-accent/50' : ''}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="text-[16px] font-semibold text-deck-text">{OPIS[w].nazwa}</h2>
                  <p className="mt-0.5 text-[12px] text-deck-muted">{OPIS[w].opis}</p>
                </div>
                {wybrany === w ? (
                  <span className="inline-flex min-h-9 items-center gap-1.5 text-[12px] text-deck-accent"><Check size={14} aria-hidden="true" />Układa odprawy</span>
                ) : (
                  <button type="button" onClick={() => wybierz(w)} disabled={p?.stan !== 'jest'} className="min-h-9 rounded-md border border-deck-accent/40 px-3 text-[12px] text-deck-accent transition hover:bg-deck-accent/10 disabled:border-white/10 disabled:text-deck-muted">
                    Wybierz ten
                  </button>
                )}
              </div>
              {!p && <p className="mt-4 text-[12.5px] text-deck-muted">Tu pojawi się próbna odprawa.</p>}
              {p?.stan === 'czeka' && <p role="status" className="deck-caret mt-4 font-mono text-[11px] text-deck-accent">Czyta dane i pisze</p>}
              {p?.stan === 'blad' && <p role="alert" className="mt-4 text-[12.5px] text-deck-danger">{p.komunikat}</p>}
              {p?.stan === 'jest' && (
                <>
                  <p className="mt-3 font-mono text-[10.5px] text-deck-muted">
                    {Math.round(p.wynik.czasMs / 1000)} s{zapas !== null && ` · ok. ${zapas} takich odpraw dziennie za darmo`}
                  </p>
                  <TrescOdprawy odprawa={p.wynik.odprawa} niepewne={p.wynik.niepewne} waska />
                </>
              )}
            </section>
          )
        })}
      </div>
    </>
  )
}
