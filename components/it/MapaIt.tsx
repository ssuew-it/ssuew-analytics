'use client'
import { useState } from 'react'
import Image from 'next/image'
import { odmiana } from '@/lib/asystent/fakty'
import { OPISY_STANU, type Planeta, type StanProjektu } from '@/lib/it/konstelacja'
import { Logotyp } from '@/components/ui/Logotyp'
import { krotkaNazwa } from '@/lib/status/uslugi'
import { Narzedzia } from './Narzedzia'

const WAGA: Record<StanProjektu, number> = { awaria: 0, blad: 1, trwa: 2, ok: 3, brak: 4 }

const miejsce = (i: number, ile: number) => {
  const kat = ((-90 + (i * 360) / ile) * Math.PI) / 180
  // Zaokrąglone, bo serwer i przeglądarka różnią się na ostatnich cyfrach.
  return { x: Number((50 + 38 * Math.cos(kat)).toFixed(2)), y: Number((46 + 37 * Math.sin(kat)).toFixed(2)) }
}

/** Projekty jako konstelacja; wybrany odsłania obok wszystkie swoje narzędzia. */
export function MapaIt({ planety }: { planety: Planeta[] }) {
  const [wybrany, setWybrany] = useState(() => [...planety].sort((a, b) => WAGA[a.stan] - WAGA[b.stan])[0]?.nazwa)
  const p = planety.find((x) => x.nazwa === wybrany) ?? planety[0]
  if (!p) return null
  return (
    <section aria-label="Mapa projektów" className="deck-card it-niebo grid rounded-lg lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <div className="it-mapa">
        <svg className="absolute inset-0 h-full w-full" aria-hidden="true">
          <ellipse cx="50%" cy="46%" rx="38%" ry="37%" className="it-orbita" />
          {planety.map((x, i) => {
            const m = miejsce(i, planety.length)
            return <line key={x.nazwa} x1="50%" y1="46%" x2={`${m.x}%`} y2={`${m.y}%`} className="it-linia" data-stan={x.stan} data-wybrany={x.nazwa === p.nazwa || undefined} />
          })}
        </svg>
        <div className="it-slonce" aria-hidden="true"><Image src="/logotypy/sygnet.svg" alt="" width={30} height={34} unoptimized /></div>
        {planety.map((x, i) => {
          const m = miejsce(i, planety.length)
          return (
            <button
              key={x.nazwa}
              type="button"
              onClick={() => setWybrany(x.nazwa)}
              aria-pressed={x.nazwa === p.nazwa}
              aria-label={`${krotkaNazwa(x.nazwa)}: ${OPISY_STANU[x.stan]}${x.sprawy ? `, ${odmiana(x.sprawy, ['sprawa', 'sprawy', 'spraw'])}` : ''}`}
              className="it-planeta"
              data-stan={x.stan}
              style={{ left: `${m.x}%`, top: `${m.y}%` }}
            >
              <span className="it-tarcza"><Logotyp projekt={x.nazwa} className="logotyp-stan h-full w-full" />{x.sprawy > 0 && <span className="it-licznik">{x.sprawy}</span>}</span>
              <span className="it-nazwa">{krotkaNazwa(x.nazwa)}</span>
            </button>
          )
        })}
      </div>
      <div key={p.nazwa} aria-live="polite" className="it-panel border-t border-white/8 p-5 lg:border-l lg:border-t-0">
        <div className="flex items-center gap-3"><Logotyp projekt={p.nazwa} className="h-11 w-11" /><h2 className="min-w-0 break-words text-[22px] font-semibold leading-tight">{krotkaNazwa(p.nazwa)}</h2></div>
        {p.opis && <p className="mt-1 text-[13.5px] text-deck-muted">{p.opis}</p>}
        <p className="mb-4 mt-2 text-[12.5px] text-deck-muted">
          <span className="it-stan" data-stan={p.stan}>{OPISY_STANU[p.stan]}</span>
          {p.opiekun && ` · opiekun: ${p.opiekun}`}
          {p.sprawy > 0 && ` · ${odmiana(p.sprawy, ['sprawa czeka', 'sprawy czekają', 'spraw czeka'])}`}
        </p>
        <Narzedzia repo={p.nazwa} lista={p.narzedzia} />
        <p className="mt-3 text-[12px] text-deck-muted">Brakuje linku do Supabase, folderu albo arkusza? Dodaj go przyciskiem „Edytuj” na karcie projektu niżej.</p>
      </div>
    </section>
  )
}
