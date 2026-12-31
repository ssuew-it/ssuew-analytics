'use client'
import { useState } from 'react'
import { odmiana } from '@/lib/asystent/fakty'
import type { Data } from '@/lib/planer/trwanie'
import { nieoznaczeni, wOkresieProbnym, zmianySemestru, type ZmianaOsoby } from '@/lib/retencja/nowySemestr'
import type { Czlonek } from '@/types'
import { BentoCard } from '@/components/ui/BentoCard'

const OSOBY: [string, string, string] = ['osoba', 'osoby', 'osób']

/**
 * Raz na semestr trzeba potwierdzić, kto działa dalej. Klikanie kratek jedna po
 * drugiej łatwo pominąć, a wtedy retencja wychodzi zaniżona.
 */
export function NowySemestr({ czlonkowie, dzis, onOdswiez, onZapisz }: { czlonkowie: Czlonek[]; dzis: Data; onOdswiez: () => Promise<void>; onZapisz: (zmiany: ZmianaOsoby[]) => Promise<void> }) {
  const [otwarte, setOtwarte] = useState(false)
  const [odeszli, setOdeszli] = useState<Set<string>>(new Set())
  const [trwa, setTrwa] = useState(false)
  const [blad, setBlad] = useState<string | null>(null)
  const [gotowe, setGotowe] = useState<string | null>(null)

  const { semestr, osoby } = nieoznaczeni(czlonkowie, dzis)
  if (!osoby.length) return gotowe ? <p role="status" className="text-[12px] text-deck-accent">{gotowe}</p> : null

  const zostaja = osoby.filter((o) => !odeszli.has(o.id))
  const bezZnaku = osoby.filter((o) => odeszli.has(o.id))
  const odpadlo = bezZnaku.filter(wOkresieProbnym).length
  const odeszlo = bezZnaku.length - odpadlo
  const podsumowanie = `${zostaja.length} działa dalej${odeszlo ? `, ${odeszlo} odeszło` : ''}${odpadlo ? `, ${odpadlo} odpadło od razu` : ''}`
  const edycje = [...new Set(osoby.map((o) => o.kohorta_edycja))]
  const przelacz = (id: string) => setOdeszli((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n })

  async function otworz() {
    if (otwarte) return setOtwarte(false)
    setTrwa(true)
    // Kliknięcia w siatce zapisują się bez pobierania listy. Stara lista cofnęłaby je przy zapisie.
    await onOdswiez()
    setTrwa(false)
    setOtwarte(true)
  }

  async function zapisz() {
    setTrwa(true)
    setBlad(null)
    try {
      await onZapisz(zmianySemestru(osoby, new Set(zostaja.map((o) => o.id)), dzis))
      setGotowe(`Semestr ${semestr} oznaczony: ${podsumowanie}.`)
      setOtwarte(false)
      setOdeszli(new Set())
    } catch (e) {
      setBlad(`${(e as Error).message} Na liście zostali tylko ci, których trzeba jeszcze zapisać.`)
    } finally {
      setTrwa(false)
    }
  }

  return (
    <BentoCard
      title={`Nowy semestr: ${semestr}`}
      sub={`${odmiana(osoby.length, OSOBY)} ze statusem aktywny albo wspierający bez oznaczenia w tym semestrze`}
      span={4}
      action={
        <button type="button" aria-expanded={otwarte} disabled={trwa} onClick={otworz} className={`rounded-md px-3 py-1.5 text-[12px] font-semibold ${otwarte ? 'border border-deck-border text-deck-muted' : 'deck-button'}`}>
          {otwarte ? 'Zwiń' : trwa ? 'Wczytuję…' : 'Oznacz wszystkich'}
        </button>
      }
    >
      {otwarte && (
        <div className="space-y-3">
          <p className="text-[12px] text-deck-muted">Odznacz tych, których już nie ma. Kto działał dłużej niż semestr rekrutacji, zostanie alumnem. Kto nie przeszedł okresu próbnego albo zrezygnował od razu, dostanie status „odpadł/a od razu”. Pozostali będą oznaczeni zgodnie ze swoim statusem.</p>
          <div className="max-h-[26rem] space-y-3 overflow-y-auto pr-1">
            {edycje.map((e) => (
              <fieldset key={e}>
                <legend className="mb-1 text-[11px] font-medium text-deck-muted">Kohorta {e}{osoby.some((o) => o.kohorta_edycja === e && wOkresieProbnym(o)) && ' - kto został po okresie próbnym?'}</legend>
                <div className="grid gap-x-3 sm:grid-cols-2 lg:grid-cols-3">
                  {osoby.filter((o) => o.kohorta_edycja === e).map((o) => (
                    <label key={o.id} className="flex min-h-9 cursor-pointer items-center gap-2 rounded-md px-2 text-[12px] transition hover:bg-white/[0.05]">
                      <input type="checkbox" className="h-4 w-4 accent-deck-accent" checked={!odeszli.has(o.id)} disabled={trwa} onChange={() => przelacz(o.id)} />
                      <span className={odeszli.has(o.id) ? 'text-deck-muted line-through' : 'text-deck-text'}>{o.imie_nazwisko}</span>
                      {o.status === 'wspierający' && <span className="text-[11px] text-deck-violet">wspiera</span>}
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
          <button type="button" onClick={zapisz} disabled={trwa} className="deck-button rounded-md px-4 py-2 text-[12px] font-semibold disabled:opacity-50">
            {trwa ? 'Zapisuję…' : `Zapisz: ${podsumowanie}`}
          </button>
        </div>
      )}
      {blad && <p role="alert" className="mt-2 text-[12px] text-deck-danger">{blad}</p>}
    </BentoCard>
  )
}
