'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { klientIt } from '@/lib/it/klient'

export function AdresyOdprawy({ adresy }: { adresy: string[] }) {
  const router = useRouter()
  const [tekst, setTekst] = useState(adresy.join('\n'))
  const [stan, setStan] = useState<{ trwa?: boolean; ok?: string; blad?: string }>({})

  async function zapisz(e: React.FormEvent) {
    e.preventDefault()
    setStan({ trwa: true })
    const lista = tekst.split(/[\s,;]+/).filter(Boolean)
    try {
      await klientIt.zapiszAdresy(lista)
      setStan({ ok: lista.length ? 'Zapisane. Odprawa przyjdzie w najbliższy poniedziałek rano.' : 'Zapisane. Odprawa jest wyłączona.' })
      router.refresh()
    } catch (er) {
      setStan({ blad: (er as Error).message })
    }
  }

  return (
    <form onSubmit={zapisz} className="deck-card mb-3 rounded-lg p-[18px] print:hidden">
      <label className="text-[13.5px] font-medium" htmlFor="odprawa-adresy">Kto dostaje odprawę w poniedziałek rano</label>
      <textarea id="odprawa-adresy" rows={3} value={tekst} onChange={(e) => setTekst(e.target.value)} placeholder="jeden adres w wierszu" className="deck-input mt-2 w-full rounded-md p-2.5 text-[13px]" />
      <p className="mt-1 text-[12px] text-deck-muted">Pusta lista wyłącza maile. Każda osoba dostaje osobną wiadomość ze skrzynki kontakt@.</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={stan.trwa} className="deck-button min-h-10 rounded-md px-3.5 text-[13px] disabled:opacity-50">{stan.trwa ? 'Zapisuję…' : 'Zapisz'}</button>
        {stan.ok && <p role="status" className="text-[12.5px] text-deck-accent">{stan.ok}</p>}
        {stan.blad && <p role="alert" className="text-[12.5px] text-deck-danger">{stan.blad}</p>}
      </div>
    </form>
  )
}
