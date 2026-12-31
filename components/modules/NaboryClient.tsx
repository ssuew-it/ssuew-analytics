'use client'
import { useMemo, useState, type FormEvent } from 'react'
import { useAnalyticsData } from '@/lib/useAnalyticsData'
import { useAuth } from '@/lib/auth/useAuth'
import { dzisWarszawa } from '@/lib/czas'
import { biezacyOkres } from '@/lib/import/braki'
import { przesunOkres } from '@/lib/import/komorki'
import { TEAM, ZARZAD, obrazKomisji } from '@/lib/kpi/komisje'
import { porownajOkresy } from '@/lib/kpi/serie'
import {
  FUNKCJE, KOLEJNOSC_FUNKCJI, OBSZARY_STARTOWE, STATUSY, bezKoordynatoraZaPierwszym, bladNaboru, ileOkazji, nazwaNaboru,
  poTerminie, policzNabory, przedluzenia, terminy, wgFunkcji, wgObszaru, zTerminow, type WierszNaborow,
} from '@/lib/nabory/nabory'
import { naIso, przesunDate, zIso } from '@/lib/planer/trwanie'
import { useNabory, type NowyNabor, type ZmianaNaboru } from '@/lib/useNabory'
import type { FunkcjaNaboru, Nabor } from '@/types'
import { BentoCard } from '@/components/ui/BentoCard'
import { KpiTile } from '@/components/ui/KpiTile'
import { ModuleSkeleton } from '@/components/ui/ModuleSkeleton'

const POLE = 'deck-input mt-1 min-h-10 w-full rounded-md px-2.5 text-[16px] text-deck-text sm:text-[13px]'
const PRZYCISK = 'min-h-9 rounded-md border border-deck-border px-3 text-[12px] text-deck-text transition hover:border-deck-accent hover:text-deck-accent disabled:opacity-50'
const data = (iso: string) => iso.split('-').reverse().join('.')

function Formularz({ rok, obszary, projekty, onDodaj }: { rok: string; obszary: string[]; projekty: string[]; onDodaj: (n: NowyNabor) => Promise<void> }) {
  const [funkcja, setFunkcja] = useState<FunkcjaNaboru>('koordynator')
  const [projekt, setProjekt] = useState('')
  const [obszar, setObszar] = useState('')
  const [termin, setTermin] = useState('')
  const [blad, setBlad] = useState<string | null>(null)
  const [trwa, setTrwa] = useState(false)
  const f = FUNKCJE[funkcja]

  async function wyslij(e: FormEvent) {
    e.preventDefault()
    if (trwa) return
    const nowy: NowyNabor = { funkcja, projekt: f.projekt ? projekt.trim() : '', obszar: f.obszar ? obszar : '', rok, terminy: termin }
    const powod = bladNaboru({ ...nowy, status: 'trwa' })
    setBlad(powod)
    if (powod) return
    setTrwa(true)
    try {
      await onDodaj(nowy)
      // Funkcja i termin zostają: nabory ogłasza się zwykle po kilka naraz.
      setProjekt('')
      setObszar('')
    } catch (x) {
      setBlad(`Nie zapisano: ${(x as Error).message}`)
    } finally {
      setTrwa(false)
    }
  }

  return (
    <BentoCard title="Nowy nabór" sub={`rok ${rok}`} span={4}>
      <form onSubmit={wyslij} noValidate className="grid items-end gap-3 text-[12px] text-deck-muted sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto_auto]">
        <label>Funkcja
          <select value={funkcja} onChange={(e) => setFunkcja(e.target.value as FunkcjaNaboru)} className={POLE}>
            {KOLEJNOSC_FUNKCJI.map((x) => <option key={x} value={x}>{FUNKCJE[x].nazwa}</option>)}
          </select>
        </label>
        {f.projekt && (
          <label>Projekt
            <input list="nabory-projekty" maxLength={60} value={projekt} onChange={(e) => setProjekt(e.target.value)} placeholder="np. Gala" className={POLE} />
            <datalist id="nabory-projekty">{projekty.map((p) => <option key={p} value={p} />)}</datalist>
          </label>
        )}
        {f.obszar && (
          <label>Obszar
            <select value={obszar} onChange={(e) => setObszar(e.target.value)} className={POLE}>
              <option value="">wybierz</option>
              {obszary.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </label>
        )}
        <label>Termin zgłoszeń<input type="date" value={termin} onChange={(e) => setTermin(e.target.value)} className={POLE} /></label>
        <button type="submit" disabled={trwa} className="deck-button min-h-10 rounded-md px-4 text-[13px] font-semibold disabled:opacity-50">{trwa ? 'Zapisuję…' : 'Dodaj nabór'}</button>
      </form>
      {blad && <p role="alert" className="mt-3 text-[12px] text-deck-danger">{blad}</p>}
    </BentoCard>
  )
}

function Zestawienie({ tytul, sub, pierwsza, wiersze }: { tytul: string; sub: string; pierwsza: string; wiersze: WierszNaborow[] }) {
  return (
    <BentoCard title={tytul} sub={sub} span={1}>
      {wiersze.length ? (
        <table className="w-full border-collapse text-[12px]">
          <thead>
            <tr className="text-[11px] text-deck-muted">
              <th scope="col" className="px-2 py-1 text-left font-medium">{pierwsza}</th>
              <th scope="col" className="px-2 py-1 text-right font-medium">Nabory</th>
              <th scope="col" className="px-2 py-1 text-right font-medium">Przedłużone</th>
              <th scope="col" className="px-2 py-1 text-right font-medium">Razem przedłużeń</th>
            </tr>
          </thead>
          <tbody className="text-deck-text">
            {wiersze.map((w) => (
              <tr key={w.nazwa} className="border-t border-deck-border">
                <th scope="row" className="px-2 py-2 text-left font-normal">{w.nazwa}</th>
                <td className="px-2 py-2 text-right tabular">{w.nabory}</td>
                <td className={`px-2 py-2 text-right tabular ${w.przedluzone ? 'text-deck-warn' : ''}`}>{w.przedluzone}</td>
                <td className="px-2 py-2 text-right tabular">{w.przedluzenia}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="text-[12px] text-deck-muted">Pojawi się z pierwszym naborem do zarządu albo zespołu.</p>}
    </BentoCard>
  )
}

const KOLOR_STATUSU: Record<Nabor['status'], string> = {
  trwa: 'text-deck-text', obsadzony: 'text-deck-accent', nieobsadzony: 'text-deck-danger', odwolany: 'text-deck-muted',
}

function Wiersz({ n, dzis, edycja, onZmien }: { n: Nabor; dzis: string; edycja: boolean; onZmien: (z: ZmianaNaboru) => Promise<void> }) {
  const [nowyTermin, setNowyTermin] = useState<string | null>(null)
  const [blad, setBlad] = useState<string | null>(null)
  const [trwa, setTrwa] = useState(false)
  const lista = terminy(n)
  const ile = przedluzenia(n)
  const spoznony = poTerminie(n, zIso(dzis)!)
  const nazwa = nazwaNaboru(n)

  async function zmien(z: ZmianaNaboru) {
    const powod = bladNaboru({ ...n, ...z })
    setBlad(powod)
    if (powod || trwa) return
    setTrwa(true)
    try {
      await onZmien(z)
      setNowyTermin(null)
    } catch (x) {
      setBlad(`Nie zapisano: ${(x as Error).message}`)
    } finally {
      setTrwa(false)
    }
  }

  return (
    <li className={`deck-row rounded-lg p-3 ${n.status === 'odwolany' ? 'opacity-60' : ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <div className="text-[13.5px] font-medium text-deck-text">{nazwa}</div>
          <div className="mt-1 text-[11.5px] text-deck-muted">
            termin {lista.map(data).join(' → ')} · <span className={ile ? 'text-deck-warn' : ''}>{ileOkazji(ile)}</span> · <span className={KOLOR_STATUSU[n.status]}>{STATUSY[n.status]}</span>
            {spoznony && <span className="text-deck-danger"> · po terminie, wpisz wynik</span>}
          </div>
        </div>
        {edycja && (
          <div className="flex flex-wrap gap-2" role="group" aria-label={nazwa}>
            {n.status === 'trwa' ? (
              <>
                <button type="button" disabled={trwa} onClick={() => zmien({ status: 'obsadzony' })} className={PRZYCISK}>Obsadzony</button>
                <button type="button" disabled={trwa} onClick={() => zmien({ status: 'nieobsadzony' })} className={PRZYCISK}>Nieobsadzony</button>
                <button type="button" disabled={trwa} aria-expanded={nowyTermin !== null} onClick={() => setNowyTermin(nowyTermin === null ? naIso(przesunDate(zIso([lista.at(-1)!, dzis].sort().at(-1)!)!, 7)) : null)} className={PRZYCISK}>Przedłuż</button>
                {ile > 0 && <button type="button" disabled={trwa} onClick={() => zmien({ terminy: zTerminow(lista.slice(0, -1)) })} className={PRZYCISK}>Cofnij przedłużenie</button>}
                <button type="button" disabled={trwa} title="nabór odwołany albo wpisany przez pomyłkę - nie liczy się w zestawieniach" onClick={() => zmien({ status: 'odwolany' })} className={PRZYCISK}>Odwołaj</button>
              </>
            ) : <button type="button" disabled={trwa} onClick={() => zmien({ status: 'trwa' })} className={PRZYCISK}>Otwórz ponownie</button>}
          </div>
        )}
      </div>
      {nowyTermin !== null && n.status === 'trwa' && (
        <form noValidate onSubmit={(e) => { e.preventDefault(); void zmien({ terminy: zTerminow([...lista, nowyTermin]) }) }} className="mt-3 flex flex-wrap items-end gap-2 text-[12px] text-deck-muted">
          <label>Nowy termin<input type="date" value={nowyTermin} onChange={(e) => setNowyTermin(e.target.value)} className={POLE} /></label>
          <button type="submit" disabled={trwa} className="deck-button min-h-10 rounded-md px-4 text-[13px] font-semibold disabled:opacity-50">Zapisz przedłużenie</button>
        </form>
      )}
      {blad && <p role="alert" className="mt-2 text-[12px] text-deck-danger">{blad}</p>}
    </li>
  )
}

export default function NaboryClient() {
  const { nabory, loading, blad, dodaj, zmien } = useNabory()
  const { kpiMetrics } = useAnalyticsData()
  const { rola } = useAuth()
  const [rok, setRok] = useState('')
  const dzis = dzisWarszawa(new Date())
  const edycja = rola === 'owner'

  const komisje = useMemo(() => obrazKomisji(kpiMetrics), [kpiMetrics])
  const obszary = komisje.length ? komisje.map((k) => k.nazwa) : OBSZARY_STARTOWE
  // Podpowiedzi z tego, co już jest: ta sama nazwa projektu nie rozjedzie się na dwie pisownie.
  const projekty = useMemo(() => [...new Set([
    ...nabory.map((n) => n.projekt),
    ...kpiMetrics.filter((k) => k.kategoria === 'Koordynatorzy').map((k) => k.nazwa),
    ...komisje.flatMap((k) => k.nazwy).flatMap((x) => [ZARZAD, TEAM].filter((p) => x.startsWith(p)).map((p) => x.slice(p.length))),
  ])].filter(Boolean).sort((a, b) => a.localeCompare(b, 'pl')), [nabory, kpiMetrics, komisje])

  if (loading) return <ModuleSkeleton />
  if (blad) return <BentoCard title="Nabory"><p role="alert" className="text-[12px] text-deck-danger">{blad}</p></BentoCard>

  const tenRok = biezacyOkres(dzis)
  // Następny rok też: wiosną szuka się już ludzi na kolejną kadencję.
  const lata = [...new Set([...nabory.map((n) => n.rok), tenRok, przesunOkres(tenRok, 1)])].sort(porownajOkresy).reverse()
  const wybrany = rok || tenRok
  const isoDzis = naIso(dzis)
  const kolej = (n: Nabor) => (poTerminie(n, dzis) ? 0 : n.status === 'trwa' ? 1 : n.status === 'odwolany' ? 3 : 2)
  const lista = nabory
    .filter((n) => n.rok === wybrany)
    .sort((a, b) => kolej(a) - kolej(b) || terminy(a).at(-1)!.localeCompare(terminy(b).at(-1)!) || nazwaNaboru(a).localeCompare(nazwaNaboru(b), 'pl'))
  const razem = policzNabory(lista)
  const bezKoord = bezKoordynatoraZaPierwszym(lista)

  return (
    <div className="space-y-4">
      <BentoCard
        span={4}
        title="Nabory na funkcje"
        sub="ile razy trzeba było przedłużyć nabór koordynatora, członka zarządu i członków zespołów projektowych"
        action={
          <label className="flex items-center gap-2 text-[11px] text-deck-muted">Rok
            <select value={wybrany} onChange={(e) => setRok(e.target.value)} className="deck-input min-h-9 rounded-md px-2 text-[16px] text-deck-text sm:text-[12px]">
              {lata.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </label>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <KpiTile label="Przedłużone nabory" value={`${razem.przedluzone} z ${razem.nabory}`} sub={wybrany} accent="accent" />
          <KpiTile label="Razem przedłużeń" value={String(razem.przedluzenia)} sub="każdy kolejny termin to jedno" />
          <KpiTile label="Bez koordynatora za pierwszym razem" value={String(bezKoord.length)} sub={bezKoord.length ? bezKoord.join(', ') : 'wskaźnik IV.3 Strategii 2-letniej'} accent="violet" />
        </div>
      </BentoCard>

      {edycja && <Formularz rok={wybrany} obszary={obszary} projekty={projekty} onDodaj={dodaj} />}

      <BentoCard title={`Nabory · ${wybrany}`} sub="najpierw te, które czekają na wynik" span={4}>
        {lista.length ? (
          <ul className="space-y-2">
            {lista.map((n) => <Wiersz key={n.id} n={n} dzis={isoDzis} edycja={edycja} onZmien={(z) => zmien(n.id, z)} />)}
          </ul>
        ) : <p className="text-[12px] text-deck-muted">{edycja ? 'Nie ma jeszcze żadnego naboru. Dodaj pierwszy powyżej.' : 'Nie ma jeszcze żadnego naboru w tym roku.'}</p>}
      </BentoCard>

      {lista.length > 0 && (
        <div className="grid items-start gap-3 lg:grid-cols-2">
          <Zestawienie tytul="Według funkcji" sub="na co najtrudniej znaleźć ludzi" pierwsza="Funkcja" wiersze={wgFunkcji(lista)} />
          <Zestawienie tytul="Według obszaru" sub="członkowie zarządu i zespołów projektowych" pierwsza="Obszar" wiersze={wgObszaru(lista)} />
        </div>
      )}
    </div>
  )
}
