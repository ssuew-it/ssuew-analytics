'use client'
import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useAnalyticsData } from '@/lib/useAnalyticsData'
import { useAuth } from '@/lib/auth/useAuth'
import { axisTick, chartTheme, tooltipStyle } from '@/lib/chartTheme'
import { dzisWarszawa } from '@/lib/czas'
import { biezacyOkres } from '@/lib/import/braki'
import { porownajOkresy } from '@/lib/kpi/serie'
import {
  ANKIETA, CZLONKOWIE_LATO, CZLONKOWIE_ZIMA, MIESIACE_ZEBRAN, PRZYJECI, TEAM, ZARZAD, ZEBRANIE,
  jednaWartosc, obrazKomisji, opisZmiany, ostatnieLata, sredniaZebran, sumaWierszy, type KpiKomisji, type Porownanie,
} from '@/lib/kpi/komisje'
import { BentoCard } from '@/components/ui/BentoCard'
import { ModuleSkeleton } from '@/components/ui/ModuleSkeleton'
import { KomorkaKpi } from './KomorkaKpi'

const pl = (n: number | null) => (n === null ? '-' : String(n).replace('.', ','))
const krotko = (okres: string) => okres.replace(/20(\d\d)\/20(\d\d)/, '$1/$2')

function kolorZmiany({ przed, teraz }: Porownanie) {
  if (przed === null || teraz === null || przed === teraz) return 'text-deck-muted'
  return teraz > przed ? 'text-deck-accent' : 'text-deck-warn'
}

/** „13,9” dużą liczbą, pod spodem zmiana wobec poprzedniego roku. */
function Wynik({ p }: { p: Porownanie }) {
  return (
    <td className="px-2 py-2 text-right tabular">
      <div className="text-deck-text">{pl(p.teraz)}</div>
      <div className={`text-[10px] ${kolorZmiany(p)}`}>{opisZmiany(p.przed, p.teraz) || ' '}</div>
    </td>
  )
}

const KOLUMNY: { tytul: string; opis: string; licz: (k: KpiKomisji, przed: string, teraz: string) => Porownanie }[] = [
  { tytul: 'Średnio na zebraniu', opis: 'porównanie tylko z miesięcy, w których zebranie było w obu latach', licz: sredniaZebran },
  { tytul: 'Członkowie', opis: 'liczba członków po ankiecie zimowej', licz: (k, a, b) => jednaWartosc(k, CZLONKOWIE_ZIMA, a, b) },
  { tytul: 'Przyjęci', opis: 'rekrutacja jesienna i wiosenna razem', licz: (k, a, b) => sumaWierszy(k, [PRZYJECI], a, b) },
  { tytul: 'Ankieta zimowa', opis: 'liczba odpowiedzi', licz: (k, a, b) => jednaWartosc(k, ANKIETA, a, b) },
  { tytul: 'Zgłoszenia do projektów', opis: 'do zarządów i teamów, tylko projekty z liczbą w obu latach', licz: (k, a, b) => sumaWierszy(k, [ZARZAD, TEAM], a, b) },
]

export default function KomisjeClient() {
  const { kpiMetrics, loading, error, addKpiMetric, updateKpiMetric } = useAnalyticsData()
  const { rola } = useAuth()
  const [wybrana, setWybrana] = useState('')
  const [blad, setBlad] = useState<string | null>(null)
  const komisje = useMemo(() => obrazKomisji(kpiMetrics), [kpiMetrics])
  const lata = useMemo(() => ostatnieLata(komisje), [komisje])

  if (loading) return <ModuleSkeleton />
  if (!lata) {
    return (
      <BentoCard title="Komisje" sub="frekwencja, członkowie i zgłoszenia do projektów">
        <p className="text-[12px] text-deck-muted">{error ? `Nie udało się wczytać danych: ${error}` : 'Nie ma jeszcze żadnych liczb komisji.'}</p>
      </BentoCard>
    )
  }

  const { przed, teraz } = lata
  const k = komisje.find((x) => x.nazwa === wybrana) ?? komisje[0]
  const edycja = rola === 'owner'
  // Bieżący rok jest zawsze - inaczej pierwszej liczby nie byłoby gdzie wpisać.
  const okresy = [...new Set([...komisje.flatMap((x) => x.okresy), ...(edycja ? [biezacyOkres(dzisWarszawa(new Date()))] : [])])].sort(porownajOkresy).slice(-3)

  async function zapisz(nazwa: string, okres: string, wartosc: number) {
    setBlad(null)
    const byl = k.wartosc(nazwa, okres)
    try {
      await (byl ? updateKpiMetric(byl.id, { wartosc }) : addKpiMetric({ kategoria: k.kategoria, nazwa, okres, wartosc }))
    } catch (e) {
      setBlad(`Nie zapisano (${nazwa}, ${okres}): ${(e as Error).message}`)
      throw e
    }
  }
  const komorka = (nazwa: string, okres: string) => (
    <td key={`${nazwa}|${okres}`} className="px-2 py-1 text-right tabular">
      <KomorkaKpi
        key={`${k.nazwa}|${nazwa}|${okres}`}
        wartosc={k.wartosc(nazwa, okres)?.wartosc ?? null}
        opis={`${k.nazwa}, ${nazwa}, ${okres}`}
        edycja={edycja}
        onZapisz={(v) => zapisz(nazwa, okres, v)}
      />
    </td>
  )
  const naglowkiLat = okresy.map((o) => <th key={o} scope="col" className="px-2 py-1 text-right font-medium">{krotko(o)}</th>)

  const wykres = MIESIACE_ZEBRAN.map((m) => ({ miesiac: m.slice(0, 3), ...Object.fromEntries(okresy.map((o) => [o, k.wartosc(ZEBRANIE + m, o)?.wartosc])) }))
  const zDanymi = okresy.filter((o) => MIESIACE_ZEBRAN.some((m) => k.wartosc(ZEBRANIE + m, o)))
  const zebrania = sredniaZebran(k, przed, teraz)
  // Projekty wszystkich komisji: ta, która jeszcze nic nie wpisała, też musi mieć gdzie.
  const projekty = [...new Set(komisje.flatMap((x) => x.nazwy).flatMap((n) => [ZARZAD, TEAM].filter((p) => n.startsWith(p)).map((p) => n.slice(p.length))))]
  const maProjekty = k.nazwy.some((n) => n.startsWith(ZARZAD) || n.startsWith(TEAM))

  return (
    <div className="space-y-3">
      <BentoCard title="Komisje obok siebie" sub={`${teraz}${przed ? `, zmiana wobec ${przed}` : ''} · kliknij komisję, żeby zobaczyć szczegóły`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] border-collapse text-[12px]">
            <thead>
              <tr className="text-[11px] text-deck-muted">
                <th scope="col" className="px-2 py-1 text-left font-medium">Komisja</th>
                {KOLUMNY.map((c) => <th key={c.tytul} scope="col" title={c.opis} className="px-2 py-1 text-right font-medium">{c.tytul}</th>)}
              </tr>
            </thead>
            <tbody>
              {komisje.map((x) => (
                <tr key={x.nazwa} className={`border-t border-deck-border ${x === k ? 'bg-deck-accent/10' : ''}`}>
                  <th scope="row" className="p-0 text-left font-medium">
                    <button type="button" aria-pressed={x === k} onClick={() => setWybrana(x.nazwa)} className={`w-full px-2 py-3 text-left transition hover:text-deck-accent ${x === k ? 'text-deck-accent' : 'text-deck-text'}`}>{x.nazwa}</button>
                  </th>
                  {KOLUMNY.map((c) => <Wynik key={c.tytul} p={c.licz(x, przed, teraz)} />)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </BentoCard>

      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-1 pt-2">
        <h2 className="text-lg font-semibold text-deck-text">{k.nazwa}</h2>
        {edycja && <span className="text-[11px] text-deck-muted">Liczby z kreskowaną linią możesz zmienić, a puste uzupełnić. Zapisują się po Enterze.</span>}
      </div>
      {blad && <p role="alert" className="rounded-lg border border-deck-danger-border bg-deck-danger-bg/70 px-3 py-2 text-[12px] text-deck-danger">{blad}</p>}

      <BentoCard
        title="Obecni na zebraniach"
        sub={zebrania.przed !== null ? `średnio ${pl(zebrania.teraz)} osób, rok wcześniej ${pl(zebrania.przed)} (${zebrania.miesiace} wspólnych miesięcy)` : `średnio ${pl(zebrania.teraz)} osób`}
      >
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <div className="h-64" role="img" aria-label={`Obecni na zebraniach komisji ${k.nazwa} w kolejnych miesiącach, liczby w tabeli obok`}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={wykres} margin={{ top: 4, right: 4, left: -24, bottom: 0 }} barGap={2}>
                <CartesianGrid vertical={false} stroke={chartTheme.grid} />
                <XAxis dataKey="miesiac" tick={axisTick} tickLine={false} />
                <YAxis tick={axisTick} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {zDanymi.map((o) => (
                  <Bar key={o} dataKey={o} name={krotko(o)} radius={[4, 4, 0, 0]} fill={o === zDanymi.at(-1) ? chartTheme.accent : o === zDanymi.at(-2) ? chartTheme.violet : chartTheme.axis} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
          <table className="w-full self-start text-[12px]">
            <thead><tr className="text-[11px] text-deck-muted"><th scope="col" className="px-2 py-1 text-left font-medium">Miesiąc</th>{naglowkiLat}</tr></thead>
            <tbody>
              {MIESIACE_ZEBRAN.map((m) => (
                <tr key={m} className="border-t border-deck-border"><th scope="row" className="px-2 text-left font-normal">{m}</th>{okresy.map((o) => komorka(ZEBRANIE + m, o))}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </BentoCard>

      <div className="grid items-start gap-3 lg:grid-cols-[1fr_1.4fr]">
        <BentoCard title="Ludzie i ankieta" sub="liczba osób">
          <table className="w-full text-[12px]">
            <thead><tr className="text-[11px] text-deck-muted"><th scope="col" className="px-2 py-1 text-left font-medium">Co liczymy</th>{naglowkiLat}</tr></thead>
            <tbody>
              {[
                ['Przyjęci jesienią', `${PRZYJECI}jesień`], ['Przyjęci wiosną', `${PRZYJECI}wiosna`],
                ['Członkowie po ankiecie zimowej', CZLONKOWIE_ZIMA], ['Członkowie po ankiecie letniej', CZLONKOWIE_LATO],
                ['Odpowiedzi w ankiecie zimowej', ANKIETA],
              ].map(([etykieta, nazwa]) => (
                <tr key={nazwa} className="border-t border-deck-border"><th scope="row" className="px-2 text-left font-normal">{etykieta}</th>{okresy.map((o) => komorka(nazwa, o))}</tr>
              ))}
            </tbody>
          </table>
        </BentoCard>

        <BentoCard title="Zgłoszenia do projektów" sub={maProjekty ? 'ile osób zgłosiło się do tego obszaru w projekcie' : 'ta komisja nie ma jeszcze żadnych zgłoszeń'}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-[12px]">
              <thead className="text-[11px] text-deck-muted">
                <tr><td /><th scope="colgroup" colSpan={okresy.length} className="px-2 text-right font-medium text-deck-text">Zarząd</th><th scope="colgroup" colSpan={okresy.length} className="px-2 text-right font-medium text-deck-text">Team</th></tr>
                <tr><th scope="col" className="px-2 py-1 text-left font-medium">Projekt</th>{naglowkiLat}{okresy.map((o) => <th key={`t${o}`} scope="col" className="px-2 py-1 text-right font-medium">{krotko(o)}</th>)}</tr>
              </thead>
              <tbody>
                {projekty.map((p) => (
                  <tr key={p} className="border-t border-deck-border">
                    <th scope="row" className="whitespace-nowrap px-2 text-left font-normal">{p}</th>
                    {okresy.map((o) => komorka(ZARZAD + p, o))}
                    {okresy.map((o) => komorka(TEAM + p, o))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </BentoCard>
      </div>
    </div>
  )
}
