'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { klientIt } from '@/lib/it/klient'
import type { KartaProjektu as Karta } from '@/lib/it/model'

const PUSTA: Karta = { opiekun: '', zastepca: '', przeglad: null, linki: [] }
const PRZYCISK = 'inline-flex min-h-9 items-center rounded-md border border-white/10 px-2.5 text-[12px] text-deck-muted transition hover:border-deck-accent/40 hover:text-deck-text disabled:opacity-50'
const POLE = 'deck-input mt-1 min-h-9 w-full rounded-md px-2.5 text-[13px]'

/** Kto odpowiada za projekt i kiedy ktoś ostatnio sprawdził, czy da się go przejąć. */
export function KartaProjektu({ repo, karta = PUSTA, dzis }: { repo: string; karta?: Karta; dzis: string }) {
  const router = useRouter()
  const [k, setK] = useState<Karta | null>(null)
  const [trwa, setTrwa] = useState(false)
  const [blad, setBlad] = useState<string | null>(null)

  async function zapisz(e: React.FormEvent) {
    e.preventDefault()
    if (!k || trwa) return
    setTrwa(true)
    setBlad(null)
    try {
      await klientIt.zapiszKarte(repo, { ...k, linki: k.linki.filter((l) => l.url.trim()) })
      setK(null)
      router.refresh()
    } catch (er) {
      setBlad((er as Error).message)
    } finally {
      setTrwa(false)
    }
  }

  if (!k) {
    return (
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12px] text-deck-muted">
          {karta.opiekun ? <>opiekun: <span className="text-deck-text">{karta.opiekun}</span></> : <span className="text-deck-warn">brak opiekuna</span>}
          {karta.zastepca && ` · zastępca: ${karta.zastepca}`}
          {karta.przeglad && ` · przegląd: ${karta.przeglad.split('-').reverse().join('.')}`}
        </p>
        <button type="button" onClick={() => setK(karta)} aria-label={`Edytuj kartę ${repo}`} className={PRZYCISK}>Edytuj</button>
      </div>
    )
  }
  return (
    <form onSubmit={zapisz} aria-label={`Karta projektu ${repo}`} className="mt-2 grid gap-2.5 text-[12px] text-deck-muted sm:grid-cols-2">
      <label>Opiekun<input value={k.opiekun} maxLength={80} onChange={(e) => setK({ ...k, opiekun: e.target.value })} className={POLE} /></label>
      <label>Zastępca<input value={k.zastepca} maxLength={80} onChange={(e) => setK({ ...k, zastepca: e.target.value })} className={POLE} /></label>
      <label>Ostatni przegląd<input type="date" max={dzis} value={k.przeglad ?? ''} onChange={(e) => setK({ ...k, przeglad: e.target.value || null })} className={POLE} /></label>
      <div className="flex items-end"><button type="button" onClick={() => setK({ ...k, przeglad: dzis })} className={PRZYCISK}>Dzisiaj</button></div>
      <fieldset className="grid gap-2 sm:col-span-2">
        <legend className="mb-1">Linki: Supabase, folder na Dysku, arkusz</legend>
        {k.linki.map((l, i) => {
          const zmien = (z: Partial<typeof l>) => setK({ ...k, linki: k.linki.map((x, j) => (j === i ? { ...x, ...z } : x)) })
          return (
            <div key={i} className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[2fr_1fr_auto]">
              <input type="url" aria-label={`Adres linku ${i + 1}`} placeholder="https://" value={l.url} onChange={(e) => zmien({ url: e.target.value })} className={`${POLE} col-span-2 sm:col-span-1`} />
              <input aria-label={`Nazwa linku ${i + 1}`} placeholder="nazwa (opcjonalnie)" maxLength={40} value={l.nazwa} onChange={(e) => zmien({ nazwa: e.target.value })} className={POLE} />
              <button type="button" aria-label={`Usuń link ${i + 1}`} onClick={() => setK({ ...k, linki: k.linki.filter((_, j) => j !== i) })} className={`${PRZYCISK} mt-1`}>Usuń</button>
            </div>
          )
        })}
        {k.linki.length < 12 && <div><button type="button" onClick={() => setK({ ...k, linki: [...k.linki, { nazwa: '', url: '' }] })} className={PRZYCISK}>Dodaj link</button></div>}
      </fieldset>
      <div className="flex flex-wrap items-end gap-2 sm:col-span-2">
        <button type="submit" disabled={trwa} className="deck-button min-h-9 rounded-md px-3 text-[12px] disabled:opacity-50">{trwa ? 'Zapisuję…' : 'Zapisz'}</button>
        <button type="button" onClick={() => setK(null)} className={PRZYCISK}>Anuluj</button>
      </div>
      <p className="sm:col-span-2">Przegląd: README się zgadza, projekt da się uruchomić, wiadomo, kto ma dostęp do kont. Przypomnimy po pół roku.</p>
      {blad && <p role="alert" className="text-deck-danger sm:col-span-2">{blad}</p>}
    </form>
  )
}
