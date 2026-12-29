import { Logotyp } from '@/components/ui/Logotyp'
import { dzisWarszawa } from '@/lib/czas'
import { naIso } from '@/lib/planer/trwanie'
import { odmiana } from '@/lib/asystent/fakty'
import { DOKUMENTACJA } from '@/lib/it/dokumentacja'
import { bezPr, ileDni, sprawyIt, type GalazIt, type PrIt, type RepoIt, type SprawaIt, type Testy } from '@/lib/it/model'
import { konstelacja } from '@/lib/it/konstelacja'
import { narzedziaProjektu } from '@/lib/it/uslugi'
import { Awarie } from './Awarie'
import { KartaProjektu } from './KartaProjektu'
import { MapaIt } from './MapaIt'
import { krotkaNazwa } from '@/lib/status/uslugi'
import { Narzedzia } from './Narzedzia'
import { Przypnij } from './Przypnij'
import { SkrotyDokumentacji } from './SkrotyDokumentacji'

const TESTY: Record<Exclude<Testy, null>, { nazwa: string; styl: string }> = {
  ok: { nazwa: 'kontrole przechodzą', styl: 'text-deck-accent' },
  blad: { nazwa: 'kontrole nie przechodzą', styl: 'text-deck-danger' },
  trwa: { nazwa: 'kontrole trwają', styl: 'text-deck-warn' },
}
const STANY: Record<PrIt['stan'], string> = { szkic: 'szkic', czeka: 'do sprawdzenia', poprawki: 'do poprawy', zatwierdzony: 'zatwierdzony, do scalenia' }
const PILNOSC: Record<SprawaIt['pilnosc'], { nazwa: string; styl: string }> = {
  pilne: { nazwa: 'pilne', styl: 'text-deck-danger' },
  dzis: { nazwa: 'dziś', styl: 'text-deck-accent' },
  wkrotce: { nazwa: 'wkrótce', styl: 'text-deck-muted' },
}
const LINK = 'underline-offset-2 hover:text-deck-accent hover:underline'

const temu = (od: number, teraz: number) => {
  const n = ileDni(od, teraz)
  return n === 0 ? 'dzisiaj' : n === 1 ? 'wczoraj' : `${n} dni temu`
}
const wynik = (t: Testy) => (t ? <span className={TESTY[t].styl}>{TESTY[t].nazwa}</span> : <span>bez kontroli</span>)

function opisGalezi(g: GalazIt): string {
  if (g.maPr) return 'ma PR'
  if (g.wlasne === null) return 'nie da się porównać z główną'
  return g.wlasne === 0 ? 'scalona, można usunąć' : `${odmiana(g.wlasne, ['commit', 'commity', 'commitów'])} bez PR`
}

export function SzkieletIt() {
  return <div className="deck-card h-64 animate-pulse rounded-lg" role="status" aria-label="Pytam GitHub" />
}

/** `naTablicy` - linki zadań, które już są na tablicy. */
export function PanelIt({ repozytoria, teraz, naTablicy = [] }: { repozytoria: RepoIt[]; teraz: number; naTablicy?: string[] }) {
  const repoSprawy = (id: string) => repozytoria.find((r) => r.nazwa === id.split(':')[1])?.nazwa ?? null
  const sprawy = sprawyIt(repozytoria, teraz)
  const pr = repozytoria.flatMap((r) => r.pr)
  const naStart = repozytoria.flatMap((r) => r.naStart.map((z) => ({ ...z, repo: r.nazwa })))
  const liczby = [
    { nazwa: 'PR do sprawdzenia', ile: pr.filter((p) => p.stan === 'czeka').length },
    { nazwa: 'gałęzie z pracą bez PR', ile: repozytoria.flatMap((r) => r.galezie).filter(bezPr).length },
    { nazwa: 'projekty z błędem kontroli', ile: repozytoria.filter((r) => r.testy === 'blad').length },
  ]
  return (
    <div className="grid gap-3">
      <MapaIt planety={konstelacja(repozytoria, teraz)} />
      <section className="deck-card rounded-lg p-[18px]" aria-labelledby="it-sprawy">
        <dl className="flex flex-wrap gap-x-10 gap-y-3 border-b border-white/8 pb-4">
          {liczby.map((l) => (
            <div key={l.nazwa} className="flex items-baseline gap-2">
              <dt className="order-2 text-[12.5px] text-deck-muted">{l.nazwa}</dt>
              <dd className="text-[26px] font-bold leading-none tabular-nums">{l.ile}</dd>
            </div>
          ))}
        </dl>
        <h2 id="it-sprawy" className="mt-4 text-[15px] font-semibold">Czeka na GitHubie</h2>
        {sprawy.length === 0 ? (
          <p className="mt-1.5 text-[13px] text-deck-muted">Nic nie zalega. PR pojawi się tu po 2 dniach czekania, gałąź bez PR po tygodniu. Kontrole to testy i wdrożenie na Vercelu.</p>
        ) : (
          <ul className="mt-2 divide-y divide-white/8">
            {sprawy.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                <a href={s.url} target="_blank" rel="noopener noreferrer" className={`break-words text-[13.5px] font-medium ${LINK}`}>{s.tytul}</a>
                <p className="mt-0.5 text-[12px] text-deck-muted"><span className={PILNOSC[s.pilnosc].styl}>{PILNOSC[s.pilnosc].nazwa}</span> · {s.szczegol}</p>
                </div>
                <Przypnij tytul={s.tytul} projekt={repoSprawy(s.id)} link={s.url} jest={naTablicy.includes(s.url)} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-3 lg:grid-cols-2">
      <Awarie lista={repozytoria.flatMap((r) => r.awarie)} />
      <section className="deck-card rounded-lg p-[18px]" aria-labelledby="it-na-start">
        <h2 id="it-na-start" className="text-[15px] font-semibold">Zadania na start</h2>
        {naStart.length === 0 ? (
          <p className="mt-1.5 text-[13px] text-deck-muted">Nie ma jeszcze żadnych. Na GitHubie wybierz w projekcie „New issue”, a potem „Zadanie na start” - pojawi się tutaj.</p>
        ) : (
          <ul className="mt-2 grid gap-2">
            {naStart.map((z) => (
              <li key={z.url} className="flex items-center justify-between gap-3 text-[13.5px]">
                <span className="min-w-0">
                <a href={z.url} target="_blank" rel="noopener noreferrer" className={`break-words ${LINK}`}>{z.tytul}</a>
                <span className="text-[12px] text-deck-muted"> · {krotkaNazwa(z.repo)}</span>
                </span>
                <Przypnij tytul={z.tytul} projekt={z.repo} link={z.url} jest={naTablicy.includes(z.url)} />
              </li>
            ))}
          </ul>
        )}
      </section>
      </div>

      <ul className="grid gap-3 lg:grid-cols-2">
        {repozytoria.map((r) => <li key={r.nazwa} className="min-w-0"><Repo r={r} teraz={teraz} naTablicy={naTablicy} /></li>)}
      </ul>
    </div>
  )
}

function Repo({ r, teraz, naTablicy }: { r: RepoIt; teraz: number; naTablicy: string[] }) {
  return (
    <article className="deck-card h-full rounded-lg p-[18px]">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <h2 className="flex min-w-0 items-center gap-2.5 text-[15px] font-semibold"><Logotyp projekt={r.nazwa} className="h-8 w-8" /><a href={r.url} target="_blank" rel="noopener noreferrer" className={LINK}>{krotkaNazwa(r.nazwa)}</a></h2>
        <Narzedzia repo={r.nazwa} lista={narzedziaProjektu(r)} male />
      </div>
      {DOKUMENTACJA[r.nazwa] && <p className="text-[12.5px] text-deck-muted">{DOKUMENTACJA[r.nazwa].opis}</p>}
      <p className="mt-1.5 text-[12px] text-deck-muted">{r.glowna}: {wynik(r.testy)} · ostatnia zmiana {temu(r.zmiana, teraz)}</p>
      <KartaProjektu repo={r.nazwa} karta={r.karta} dzis={naIso(dzisWarszawa(new Date(teraz)))} />

      {r.pr.length > 0 && (
        <ul aria-label={`Pull requesty ${r.nazwa}`} className="mt-3 grid gap-2">
          {r.pr.map((p) => (
            <li key={p.nr} className="flex items-center justify-between gap-3">
              <div className="min-w-0">
              <a href={p.url} target="_blank" rel="noopener noreferrer" className={`break-words text-[13px] ${LINK}`}>PR #{p.nr}: {p.tytul}</a>
              <p className="text-[12px] text-deck-muted">{STANY[p.stan]} · {p.autor}, {temu(p.od, teraz)} · {wynik(p.testy)}</p>
              </div>
              <Przypnij tytul={p.tytul} projekt={r.nazwa} link={p.url} jest={naTablicy.includes(p.url)} />
            </li>
          ))}
        </ul>
      )}
      {r.galezie.length > 0 && (
        <ul aria-label={`Gałęzie ${r.nazwa}`} className="mt-3 grid gap-2">
          {r.galezie.map((g) => (
            <li key={g.nazwa}>
              <a href={g.url} target="_blank" rel="noopener noreferrer" className={`break-all font-mono text-[12.5px] ${LINK}`}>{g.nazwa}</a>
              <p className="text-[12px] text-deck-muted"><span className={bezPr(g) ? 'text-deck-warn' : ''}>{opisGalezi(g)}</span> · {g.autor}, {temu(g.ostatni, teraz)}</p>
            </li>
          ))}
        </ul>
      )}
      {r.uciete && <p className="mt-2 text-[12px] text-deck-warn">Pokazujemy 60 pierwszych gałęzi - resztę zobaczysz na GitHubie.</p>}
      <div className="mt-3"><SkrotyDokumentacji nazwa={r.nazwa} /></div>
    </article>
  )
}
