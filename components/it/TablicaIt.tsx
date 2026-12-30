'use client'
import { startTransition, useOptimistic, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, Pencil, Pin, Trash2 } from 'lucide-react'
import { Logotyp } from '@/components/ui/Logotyp'
import { DOKUMENTACJA } from '@/lib/it/dokumentacja'
import { polska } from '@/lib/it/dostepy'
import { klientIt } from '@/lib/it/klient'
import { KOLUMNY, MAKS_TYTULU, ulozTablice, type StanZadania, type TrescZadania, type ZadanieIt } from '@/lib/it/zadania'
import { krotkaNazwa } from '@/lib/status/uslugi'

const IKONA = 'grid h-9 w-9 place-items-center rounded-md text-deck-muted transition hover:bg-white/[0.06] hover:text-deck-text disabled:opacity-30'
const PRZYCISK = 'inline-flex min-h-9 items-center rounded-md border border-white/10 px-2.5 text-[12px] text-deck-muted transition hover:border-deck-accent/40 hover:text-deck-text disabled:opacity-50'
const POLE = 'deck-input mt-1 min-h-10 w-full rounded-md px-2.5 text-[16px] sm:text-[13px]'
const STANY = Object.keys(KOLUMNY) as StanZadania[]
const PUSTE: TrescZadania = { tytul: '', projekt: null, kto: '', termin: null, link: null, stan: 'czeka', przypiete: false }
const SYSTEMY = [
  <option key="" value="">Cały zespół</option>,
  ...Object.keys(DOKUMENTACJA).filter((id) => id !== '.github').map((id) => <option key={id} value={id}>{krotkaNazwa(id)}</option>),
]
/** Karta z GitHuba sama mówi, którego PR dotyczy. */
const nrPr = (link: string | null) => /\/pull\/(\d+)/.exec(link ?? '')?.[1]
type Szkic = TrescZadania & { id?: string }

/** Tablica zadań Zespołu IT. Karty przeciąga się myszą albo przesuwa strzałkami (telefon, klawiatura). */
export function TablicaIt({ lista, dzis, teraz }: { lista: ZadanieIt[]; dzis: string; teraz: number }) {
  const router = useRouter()
  // Karta przeskakuje od razu, a gdy zapis się nie uda, sama wraca.
  const [zadania, podmien] = useOptimistic(lista, (stare, z: ZadanieIt) => stare.map((x) => (x.id === z.id ? z : x)))
  const [nowe, setNowe] = useState('')
  const [nowyProjekt, setNowyProjekt] = useState('')
  const [szkic, setSzkic] = useState<Szkic | null>(null)
  const [pytam, setPytam] = useState<string | null>(null)
  const [nad, setNad] = useState<StanZadania | null>(null)
  const [trwa, setTrwa] = useState(false)
  const [blad, setBlad] = useState<string | null>(null)
  const tablica = ulozTablice(zadania, teraz)

  async function wykonaj(praca: () => Promise<unknown>): Promise<boolean> {
    setBlad(null)
    setTrwa(true)
    try {
      await praca()
      router.refresh()
      return true
    } catch (e) {
      setBlad((e as Error).message)
      return false
    } finally {
      setTrwa(false)
    }
  }
  const zmien = (z: ZadanieIt, n: Partial<TrescZadania>) => startTransition(async () => {
    podmien({ ...z, ...n })
    await wykonaj(() => klientIt.zapiszZadanie({ ...z, ...n }))
  })

  return (
    <section className="deck-card tab-it rounded-lg p-[18px]" aria-labelledby="it-tablica">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <h2 id="it-tablica" className="scroll-mt-6 text-[17px] font-semibold">Tablica zadań</h2>
        <form
          className="flex w-full flex-wrap gap-2 sm:w-auto sm:flex-nowrap"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!trwa && (await wykonaj(() => klientIt.zapiszZadanie({ ...PUSTE, tytul: nowe, projekt: nowyProjekt || null })))) setNowe('')
          }}
        >
          <input required maxLength={MAKS_TYTULU} value={nowe} onChange={(e) => setNowe(e.target.value)} aria-label="Nowe zadanie" placeholder="Co jest do zrobienia?" className="deck-input min-h-10 w-full rounded-md px-3 text-[16px] sm:min-w-[260px] sm:text-[13.5px]" />
          <select aria-label="System nowego zadania" value={nowyProjekt} onChange={(e) => setNowyProjekt(e.target.value)} className="deck-input min-h-10 flex-1 rounded-md px-2.5 text-[16px] sm:text-[13px]">{SYSTEMY}</select>
          <button type="submit" disabled={trwa} className="deck-button min-h-10 shrink-0 rounded-md px-3.5 text-[13px] disabled:opacity-50">Dodaj</button>
        </form>
      </div>
      {blad && <p role="alert" className="mt-3 text-[12.5px] text-deck-danger">{blad}</p>}

      {szkic && (
        <form
          aria-label="Edycja zadania"
          className="mt-4 grid gap-3 rounded-lg border border-deck-accent/30 p-4 text-[12px] text-deck-muted sm:grid-cols-2 lg:grid-cols-4"
          onSubmit={async (e) => {
            e.preventDefault()
            if (await wykonaj(() => klientIt.zapiszZadanie(szkic))) setSzkic(null)
          }}
        >
          <label className="sm:col-span-2 lg:col-span-4">Zadanie<input required maxLength={MAKS_TYTULU} value={szkic.tytul} onChange={(e) => setSzkic({ ...szkic, tytul: e.target.value })} className={POLE} /></label>
          <label>System
            <select value={szkic.projekt ?? ''} onChange={(e) => setSzkic({ ...szkic, projekt: e.target.value || null })} className={POLE}>
              {SYSTEMY}
            </select>
          </label>
          <label>Kto robi<input maxLength={80} value={szkic.kto} onChange={(e) => setSzkic({ ...szkic, kto: e.target.value })} className={POLE} /></label>
          <label>Termin<input type="date" value={szkic.termin ?? ''} onChange={(e) => setSzkic({ ...szkic, termin: e.target.value || null })} className={POLE} /></label>
          <label>Link<input type="url" placeholder="https://" value={szkic.link ?? ''} onChange={(e) => setSzkic({ ...szkic, link: e.target.value || null })} className={POLE} /></label>
          <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
            <button type="submit" disabled={trwa} className="deck-button min-h-10 rounded-md px-3.5 text-[13px] disabled:opacity-50">{trwa ? 'Zapisuję…' : 'Zapisz'}</button>
            <button type="button" onClick={() => setSzkic(null)} className={PRZYCISK}>Anuluj</button>
          </div>
        </form>
      )}

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {STANY.map((stan, i) => (
          <section
            key={stan}
            aria-labelledby={`tab-${stan}`}
            className="tab-kolumna"
            data-nad={nad === stan || undefined}
            onDragOver={(e) => { e.preventDefault(); if (nad !== stan) setNad(stan) }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setNad(null) }}
            onDrop={(e) => {
              e.preventDefault()
              setNad(null)
              const z = zadania.find((x) => x.id === e.dataTransfer.getData('text/plain'))
              if (z && z.stan !== stan) zmien(z, { stan })
            }}
          >
            <h3 id={`tab-${stan}`} className="flex items-baseline justify-between px-1 text-[13px] font-medium">{KOLUMNY[stan]} <span className="tabular-nums text-deck-muted">{tablica[stan].length}</span></h3>
            {tablica[stan].length === 0 ? (
              <p className="px-1 py-3 text-[12.5px] text-deck-muted">{stan === 'czeka' ? 'Wpisz zadanie powyżej albo dodaj sprawę z listy na górze.' : stan === 'robie' ? 'Przeciągnij tu to, czym się zajmujesz. Nowe PR wpadają same.' : 'Scalone PR trafiają tu same, a wszystko znika po 14 dniach.'}</p>
            ) : (
              <ul className="mt-2 grid gap-2">
                {tablica[stan].map((z) => (
                  <li key={z.id} draggable onDragStart={(e) => { e.dataTransfer.setData('text/plain', z.id); e.dataTransfer.effectAllowed = 'move' }} className="tab-karta" data-pin={z.przypiete || undefined} data-gotowe={stan === 'gotowe' || undefined}>
                    <div className="flex items-start gap-2.5">
                      {z.projekt && <Logotyp projekt={z.projekt} className="h-8 w-8" />}
                      <div className="min-w-0 flex-1">
                        {z.link ? <a href={z.link} target="_blank" rel="noopener noreferrer" draggable={false} className="tab-tytul underline-offset-2 hover:text-deck-accent hover:underline">{z.tytul}</a> : <p className="tab-tytul">{z.tytul}</p>}
                        {(z.projekt || z.kto || z.termin) && (
                          <p className="mt-0.5 text-[12px] text-deck-muted">
                            {[z.projekt && krotkaNazwa(z.projekt), nrPr(z.link) && `PR #${nrPr(z.link)}`, z.kto].filter(Boolean).join(' · ')}
                            {z.termin && <>{(z.projekt || z.kto) && ' · '}<span className={stan !== 'gotowe' && z.termin < dzis ? 'text-deck-danger' : stan !== 'gotowe' && z.termin === dzis ? 'text-deck-warn' : ''}>do {polska(z.termin)}</span></>}
                          </p>
                        )}
                      </div>
                      <button type="button" aria-pressed={z.przypiete} aria-label={`${z.przypiete ? 'Odepnij' : 'Przypnij'}: ${z.tytul}`} title={z.przypiete ? 'Odepnij' : 'Przypnij na górze'} onClick={() => zmien(z, { przypiete: !z.przypiete })} className={`${IKONA} -mr-1.5 -mt-1.5 shrink-0 ${z.przypiete ? 'text-deck-accent' : ''}`}><Pin size={15} fill={z.przypiete ? 'currentColor' : 'none'} /></button>
                    </div>
                    {pytam === z.id ? (
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[12.5px]">Usunąć zadanie?
                        <button type="button" disabled={trwa} onClick={async () => { if (await wykonaj(() => klientIt.usunZadanie(z.id))) setPytam(null) }} className={`${PRZYCISK} text-deck-danger`}>Usuń</button>
                        <button type="button" onClick={() => setPytam(null)} className={PRZYCISK}>Zostaw</button>
                      </div>
                    ) : (
                      <div className="-mb-1.5 -ml-1.5 mt-1 flex">
                        <button type="button" disabled={i === 0} aria-label={`Cofnij: ${z.tytul}`} title="Cofnij" onClick={() => zmien(z, { stan: STANY[i - 1] })} className={IKONA}><ArrowLeft size={15} /></button>
                        <button type="button" disabled={i === STANY.length - 1} aria-label={`Dalej: ${z.tytul}`} title={i === 0 ? 'Zaczynam' : 'Gotowe'} onClick={() => zmien(z, { stan: STANY[i + 1] })} className={IKONA}><ArrowRight size={15} /></button>
                        <button type="button" aria-label={`Edytuj: ${z.tytul}`} title="Edytuj" onClick={() => setSzkic(z)} className={`${IKONA} ml-auto`}><Pencil size={14} /></button>
                        <button type="button" aria-label={`Usuń: ${z.tytul}`} title="Usuń" onClick={() => setPytam(z.id)} className={IKONA}><Trash2 size={14} /></button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </section>
  )
}
