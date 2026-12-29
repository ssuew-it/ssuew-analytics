'use client'
import { useEffect, useState } from 'react'
import { json, wywolaj } from '@/lib/asystent/klient'
import { MAKS_OPISU, MIN_OPISU, PROJEKTY_ZGLOSZEN, RODZAJE_ZGLOSZEN, type RodzajZgloszenia } from '@/lib/it/zgloszenia'

const KAFEL = 'flex min-h-11 cursor-pointer items-center rounded-lg border border-white/12 bg-white/[0.03] px-3 py-2 text-[13.5px] transition hover:border-deck-accent/40 has-checked:border-deck-accent has-checked:bg-deck-accent/12 has-focus-visible:outline-2 has-focus-visible:outline-deck-accent'

export function FormularzZgloszenia() {
  const [projekt, setProjekt] = useState('')
  const [rodzaj, setRodzaj] = useState<RodzajZgloszenia | ''>('')
  const [opis, setOpis] = useState('')
  const [kontakt, setKontakt] = useState('')
  const [pulapka, setPulapka] = useState('')
  const [stan, setStan] = useState<'pisze' | 'wysyla' | 'gotowe'>('pisze')
  const [blad, setBlad] = useState<string | null>(null)

  // Link w stopce strony może wybrać ją z góry: /zglos?projekt=crmp-system
  useEffect(() => {
    const z = new URLSearchParams(window.location.search).get('projekt')
    // eslint-disable-next-line react-hooks/set-state-in-effect -- adres zna dopiero przeglądarka
    if (PROJEKTY_ZGLOSZEN.some((p) => p.id === z)) setProjekt(z!)
  }, [])

  async function wyslij(e: React.FormEvent) {
    e.preventDefault()
    setStan('wysyla')
    setBlad(null)
    try {
      await wywolaj('/api/zglos', json('POST', { projekt, rodzaj, opis, kontakt, strona_www: pulapka }))
      setStan('gotowe')
    } catch (er) {
      setBlad((er as Error).message)
      setStan('pisze')
    }
  }

  if (stan === 'gotowe') {
    return (
      <div role="status" className="deck-card rounded-lg p-6">
        <h2 className="text-xl font-semibold">Dziękujemy, mamy to</h2>
        <p className="mt-2 text-[14px] leading-relaxed text-deck-muted">Zespół IT zobaczy zgłoszenie na swojej liście.{kontakt.trim() && ' Jeśli będziemy mieć pytania, odezwiemy się.'}</p>
        <button type="button" onClick={() => { setOpis(''); setRodzaj(''); setStan('pisze') }} className="mt-4 min-h-11 rounded-md border border-white/12 px-4 text-[13.5px] transition hover:border-deck-accent/40">Zgłoś coś jeszcze</button>
      </div>
    )
  }
  return (
    <form onSubmit={wyslij} className="deck-card grid gap-6 rounded-lg p-5 sm:p-6">
      <fieldset>
        <legend className="mb-2 text-[14px] font-medium">Co się stało?</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {Object.entries(RODZAJE_ZGLOSZEN).map(([k, n]) => (
            <label key={k} className={KAFEL}><input type="radio" name="rodzaj" required value={k} checked={rodzaj === k} onChange={() => setRodzaj(k as RodzajZgloszenia)} className="sr-only" />{n}</label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-[14px] font-medium">Której strony dotyczy?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {PROJEKTY_ZGLOSZEN.map((p) => (
            <label key={p.id} className={KAFEL}><input type="radio" name="projekt" required value={p.id} checked={projekt === p.id} onChange={() => setProjekt(p.id)} className="sr-only" />{p.nazwa}</label>
          ))}
        </div>
      </fieldset>
      <label className="text-[14px] font-medium">Opisz to własnymi słowami
        <textarea required minLength={MIN_OPISU} maxLength={MAKS_OPISU} rows={5} value={opis} onChange={(e) => setOpis(e.target.value)} placeholder="Co klikasz, co widzisz i czego się spodziewasz" className="deck-input mt-2 w-full rounded-md p-3 text-[16px] font-normal sm:text-[14px]" />
      </label>
      <label className="text-[14px] font-medium">E-mail albo Messenger <span className="font-normal text-deck-muted">(nie trzeba)</span>
        <input maxLength={120} value={kontakt} onChange={(e) => setKontakt(e.target.value)} className="deck-input mt-2 min-h-11 w-full rounded-md px-3 text-[16px] font-normal sm:text-[14px]" />
        <span className="mt-1.5 block text-[12.5px] font-normal text-deck-muted">Zobaczy go tylko Zespół IT. Usuwamy go po zamknięciu zgłoszenia.</span>
      </label>
      <div className="absolute -left-[9999px]" aria-hidden="true"><label>Strona WWW<input tabIndex={-1} autoComplete="off" value={pulapka} onChange={(e) => setPulapka(e.target.value)} /></label></div>
      {blad && <p role="alert" className="text-[13px] text-deck-danger">{blad}</p>}
      <button type="submit" disabled={stan === 'wysyla'} className="deck-button min-h-12 rounded-md px-5 text-[15px] disabled:opacity-50">{stan === 'wysyla' ? 'Wysyłam…' : 'Wyślij zgłoszenie'}</button>
    </form>
  )
}
