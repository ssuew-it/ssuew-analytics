'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { RODZAJE_DOSTEPU, osoby, polska, type Dostep, type RodzajDostepu } from '@/lib/it/dostepy'
import { klientIt } from '@/lib/it/klient'

const PRZYCISK = 'inline-flex min-h-9 items-center rounded-md border border-white/10 px-2.5 text-[12px] text-deck-muted transition hover:border-deck-accent/40 hover:text-deck-text disabled:opacity-50'
const POLE = 'deck-input mt-1 min-h-10 w-full rounded-md px-2.5 text-[13px]'
type Szkic = Omit<Dostep, 'id' | 'osoby'> & { id?: string; osoby: string }
const PUSTY: Szkic = { nazwa: '', rodzaj: 'konto', url: null, osoby: '', wygasa: null, uwagi: '' }

/** Kto ma dostęp do czego i co kiedy wygasa. Hasła tu nie wchodzą. */
export function RejestrDostepow({ lista, dzis }: { lista: Dostep[]; dzis: string }) {
  const router = useRouter()
  const [szkic, setSzkic] = useState<Szkic | null>(null)
  const [osoba, setOsoba] = useState('')
  const [pytam, setPytam] = useState<string | null>(null)
  const [trwa, setTrwa] = useState(false)
  const [blad, setBlad] = useState<string | null>(null)
  const ludzie = osoby(lista)
  const widoczne = osoba ? lista.filter((d) => d.osoby.includes(osoba)) : lista

  async function wykonaj(praca: () => Promise<unknown>) {
    if (trwa) return
    setTrwa(true)
    setBlad(null)
    try {
      await praca()
      setSzkic(null)
      setPytam(null)
      router.refresh()
    } catch (e) {
      setBlad((e as Error).message)
    } finally {
      setTrwa(false)
    }
  }

  return (
    <div className="grid gap-3">
      <section className="deck-card rounded-lg p-[18px]">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <label className="text-[12px] text-deck-muted">Pokaż dostępy osoby
            <select value={osoba} onChange={(e) => setOsoba(e.target.value)} className={POLE}>
              <option value="">Wszystkie</option>
              {ludzie.map((o) => <option key={o}>{o}</option>)}
            </select>
          </label>
          <button type="button" onClick={() => setSzkic(PUSTY)} className="deck-button min-h-10 rounded-md px-3.5 text-[13px]">Dodaj dostęp</button>
        </div>
        <p className="mt-3 text-[12.5px] text-deck-muted">
          {osoba ? `Gdy ${osoba} odchodzi z zespołu: odbierz dostęp w każdej usłudze z listy i odhacz go tutaj.` : 'Nie wpisuj tu haseł ani kluczy - te trzymaj w menedżerze haseł. Tu jest tylko informacja, kto ma dostęp.'}
        </p>
        {szkic && (
          <form
            aria-label="Dostęp"
            onSubmit={(e) => {
              e.preventDefault()
              void wykonaj(() => klientIt.zapiszDostep({ ...szkic, osoby: szkic.osoby.split(/[,\n]/) }))
            }}
            className="mt-4 grid gap-3 border-t border-white/8 pt-4 text-[12px] text-deck-muted sm:grid-cols-2"
          >
            <label>Nazwa<input required maxLength={80} placeholder="Domena uew.pl" value={szkic.nazwa} onChange={(e) => setSzkic({ ...szkic, nazwa: e.target.value })} className={POLE} /></label>
            <label>Rodzaj
              <select value={szkic.rodzaj} onChange={(e) => setSzkic({ ...szkic, rodzaj: e.target.value as RodzajDostepu })} className={POLE}>
                {Object.entries(RODZAJE_DOSTEPU).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
              </select>
            </label>
            <label>Kto ma dostęp (po przecinku)<input value={szkic.osoby} onChange={(e) => setSzkic({ ...szkic, osoby: e.target.value })} className={POLE} /></label>
            <label>Wygasa (jeśli wygasa)<input type="date" value={szkic.wygasa ?? ''} onChange={(e) => setSzkic({ ...szkic, wygasa: e.target.value || null })} className={POLE} /></label>
            <label>Link do panelu<input type="url" placeholder="https://" value={szkic.url ?? ''} onChange={(e) => setSzkic({ ...szkic, url: e.target.value || null })} className={POLE} /></label>
            <label>Uwagi<input maxLength={300} placeholder="Kto płaci, gdzie jest hasło" value={szkic.uwagi} onChange={(e) => setSzkic({ ...szkic, uwagi: e.target.value })} className={POLE} /></label>
            <div className="flex gap-2 sm:col-span-2">
              <button type="submit" disabled={trwa} className="deck-button min-h-10 rounded-md px-3.5 text-[13px] disabled:opacity-50">{trwa ? 'Zapisuję…' : 'Zapisz'}</button>
              <button type="button" onClick={() => setSzkic(null)} className={PRZYCISK}>Anuluj</button>
            </div>
          </form>
        )}
        {blad && <p role="alert" className="mt-3 text-[12.5px] text-deck-danger">{blad}</p>}
      </section>

      {widoczne.length === 0 ? (
        <p className="text-[13px] text-deck-muted">{osoba ? 'Ta osoba nie ma już żadnych dostępów.' : 'Rejestr jest pusty. Zacznij od domen, konta GitHub, Vercela i Supabase.'}</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {widoczne.map((d) => (
            <li key={d.id} className="deck-card rounded-lg p-[18px]">
              <h2 className="break-words text-[15px] font-semibold">
                {d.url ? <a href={d.url} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:text-deck-accent hover:underline">{d.nazwa}</a> : d.nazwa}
              </h2>
              <p className="text-[12.5px] text-deck-muted">
                {RODZAJE_DOSTEPU[d.rodzaj]}
                {d.wygasa && <> · <span className={d.wygasa < dzis ? 'text-deck-danger' : ''}>{d.wygasa < dzis ? 'wygasło' : 'wygasa'} {polska(d.wygasa)}</span></>}
              </p>
              <p className="mt-2 break-words text-[13px]">{d.osoby.length ? d.osoby.join(', ') : <span className="text-deck-warn">nikt nie ma dostępu</span>}</p>
              {d.uwagi && <p className="mt-1 break-words text-[12.5px] text-deck-muted">{d.uwagi}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {osoba ? (
                  <button type="button" disabled={trwa} onClick={() => wykonaj(() => klientIt.zapiszDostep({ ...d, osoby: d.osoby.filter((o) => o !== osoba) }))} className={PRZYCISK}>Dostęp odebrany</button>
                ) : pytam === d.id ? (
                  <>
                    <span className="text-[12.5px]">Usunąć wpis?</span>
                    <button type="button" disabled={trwa} onClick={() => wykonaj(() => klientIt.usunDostep(d.id))} className={`${PRZYCISK} text-deck-danger`}>Usuń</button>
                    <button type="button" onClick={() => setPytam(null)} className={PRZYCISK}>Zostaw</button>
                  </>
                ) : (
                  <>
                    <button type="button" aria-label={`Edytuj ${d.nazwa}`} onClick={() => setSzkic({ ...d, osoby: d.osoby.join(', ') })} className={PRZYCISK}>Edytuj</button>
                    <button type="button" aria-label={`Usuń ${d.nazwa}`} onClick={() => setPytam(d.id)} className={PRZYCISK}>Usuń</button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
