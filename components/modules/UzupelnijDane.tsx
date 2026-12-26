'use client'
import { useMemo, useState } from 'react'
import { BentoCard } from '@/components/ui/BentoCard'
import { ModuleSkeleton } from '@/components/ui/ModuleSkeleton'
import { dzisWarszawa } from '@/lib/czas'
import { biezacyOkres, zbierzBraki, type Brak } from '@/lib/import/braki'
import { naLiczbe, przesunOkres, rozbijTabele } from '@/lib/import/komorki'
import { zaplanuj, type PozycjaPlanu } from '@/lib/import/plan'
import { rozpoznaj } from '@/lib/import/rozpoznaj'
import { MAKS_WIERSZY, NAZWY_POL, NAZWY_ZBIOROW, ZBIORY, type Wartosc, type WierszImportu } from '@/lib/import/typy'
import type { WynikImportu } from '@/lib/import/zapis'
import { useStanArkusza } from '@/lib/useStanArkusza'

const POLE = 'min-h-10 w-full rounded-md border border-deck-border bg-deck-bg px-3 py-2 text-sm text-deck-text'
const ETYKIETA = 'mb-1 block text-[11px] text-deck-muted'
const GLOWNY = 'min-h-11 rounded-md bg-deck-accent px-4 py-2 text-sm font-semibold text-deck-bg-deep disabled:opacity-50'

type Komunikat = { ok: boolean; tekst: string } | null

function opisWyniku(w: WynikImportu): Komunikat {
  const czesci = [w.dodane && `dodane: ${w.dodane}`, w.poprawione && `poprawione: ${w.poprawione}`, w.bezZmian && `bez zmian: ${w.bezZmian}`].filter(Boolean).join(', ')
  if (!w.przerwano) return { ok: true, tekst: `Zapisane w arkuszu. ${czesci}.` }
  return { ok: false, tekst: `Zapis przerwany. ${w.przerwano}. ${czesci ? `Do arkusza trafiło: ${czesci}. ` : ''}Kliknij zapis jeszcze raz - to, co już jest, się nie zdubluje.` }
}

function useZapis(zapisz: (w: WierszImportu[]) => Promise<WynikImportu>) {
  const [trwa, setTrwa] = useState(false)
  const [komunikat, setKomunikat] = useState<Komunikat>(null)
  const wyslij = async (wiersze: WierszImportu[]) => {
    setTrwa(true)
    setKomunikat(null)
    try {
      const w = await zapisz(wiersze)
      setKomunikat(opisWyniku(w))
      return !w.przerwano
    } catch (e) {
      setKomunikat({ ok: false, tekst: e instanceof Error ? e.message : 'Nie udało się zapisać' })
      return false
    } finally {
      setTrwa(false)
    }
  }
  return { trwa, komunikat, wyslij, wyczysc: () => setKomunikat(null) }
}

function Pasek({ k }: { k: Komunikat }) {
  if (!k) return null
  return <p role={k.ok ? 'status' : 'alert'} className={`rounded-md border px-3 py-2 text-[12.5px] ${k.ok ? 'border-deck-accent/40 text-deck-accent' : 'border-deck-danger-border text-deck-danger'}`}>{k.tekst}</p>
}

/** Dwie drogi do tego samego zapisu: wpisanie braków po kolei albo wklejenie tabeli. */
export function UzupelnijDane({ tryb }: { tryb: 'braki' | 'tabela' }) {
  const a = useStanArkusza()
  if (a.laduje) return <ModuleSkeleton />
  if (a.bledy.length) {
    return (
      <BentoCard title="Nie udało się odczytać arkusza">
        <p role="alert" className="text-[12.5px] text-deck-danger">{a.bledy.join(' · ')}</p>
        <p className="mt-2 text-[12px] text-deck-muted">Bez niego nie wiadomo, co już w nim jest. Odśwież stronę za chwilę.</p>
      </BentoCard>
    )
  }
  return tryb === 'braki' ? <Braki stan={a.stan} zapisz={a.zapisz} /> : <WklejTabele stan={a.stan} zapisz={a.zapisz} />
}

type Dane = Pick<ReturnType<typeof useStanArkusza>, 'stan' | 'zapisz'>

/* ─── Braki ─────────────────────────────────────────────────── */

const kluczPola = (b: Brak, pole: string) => `${b.id}#${pole}`

function Braki({ stan, zapisz }: Dane) {
  const grupy = useMemo(() => zbierzBraki(stan, dzisWarszawa(new Date())), [stan])
  const [wpisane, setWpisane] = useState<Record<string, string>>({})
  const [zakonczone, setZakonczone] = useState<Record<string, boolean>>({})
  const z = useZapis(zapisz)

  const gotowe = grupy.flatMap((g) => g.braki).flatMap((b) => {
    const pola = b.pola.flatMap(({ pole }) => {
      const t = wpisane[kluczPola(b, pole)]?.trim()
      return t ? [{ pole, n: naLiczbe(t) }] : []
    })
    if (!pola.length) return []
    const wiersz: WierszImportu = { zbior: b.wiersz.zbior, pola: { ...b.wiersz.pola, ...Object.fromEntries(pola.filter((p) => p.n !== null).map((p) => [p.pole, p.n!])) } }
    if (b.wiersz.zbior === 'kohorty') wiersz.pola.in_progress = !zakonczone[b.id]
    if (pola.some((p) => p.n === null)) wiersz.blad = 'to nie jest liczba'
    return [{ b, wiersz }]
  })
  const plan = zaplanuj(gotowe.map((g) => g.wiersz), stan)
  const bledy = new Map(gotowe.flatMap((g, i) => (plan[i].blad ? [[g.b.id, plan[i].blad!] as const] : [])))
  const razem = grupy.reduce((s, g) => s + g.braki.length, 0)

  const zapiszWpisane = async () => {
    if (await z.wyslij(gotowe.map((g) => g.wiersz))) setWpisane({})
  }

  if (!razem) {
    return (
      <>
        <Pasek k={z.komunikat} />
        <BentoCard title="Wszystko uzupełnione">
          <p className="text-[12.5px] text-deck-muted">W arkuszu nie ma luk. Nowe pojawią się tutaj same, gdy minie miesiąc albo rekrutacja.</p>
        </BentoCard>
      </>
    )
  }
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void zapiszWpisane() }}>
      <Pasek k={z.komunikat} />
      {grupy.map((g, i) => (
        <details key={g.id} open={i === 0} className="deck-card rounded-lg">
          <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-3 px-4 py-3">
            <span><b className="text-sm font-semibold">{g.tytul}</b> <span className="ml-1 text-[11.5px] text-deck-muted">{g.opis}</span></span>
            <span className="font-mono text-[13px] text-deck-accent">{g.braki.length}</span>
          </summary>
          <ul className="divide-y divide-white/8 border-t border-white/8 px-4">
            {g.braki.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5">
                <span className="min-w-[180px] flex-1">
                  <span className="block text-[13px]">{b.tytul}</span>
                  {b.podpowiedz && <span className="text-[11.5px] text-deck-muted">{b.podpowiedz}</span>}
                  {bledy.has(b.id) && <span role="alert" className="block text-[11.5px] text-deck-danger">{bledy.get(b.id)}</span>}
                </span>
                {b.pola.map((p) => (
                  <input
                    key={p.pole} inputMode="decimal" aria-label={`${b.tytul}, ${p.etykieta}`} placeholder={p.etykieta}
                    className="min-h-10 w-[118px] rounded-md border border-deck-border bg-deck-bg px-2.5 text-[16px] tabular-nums md:text-[13px]"
                    value={wpisane[kluczPola(b, p.pole)] ?? ''}
                    onChange={(e) => setWpisane((w) => ({ ...w, [kluczPola(b, p.pole)]: e.target.value }))}
                  />
                ))}
                {b.wiersz.zbior === 'kohorty' && (
                  <label className="flex min-h-10 items-center gap-2 text-[11.5px] text-deck-muted">
                    <input type="checkbox" checked={!zakonczone[b.id]} onChange={(e) => setZakonczone((x) => ({ ...x, [b.id]: !e.target.checked }))} /> wciąż działają
                  </label>
                )}
              </li>
            ))}
          </ul>
        </details>
      ))}
      <div className="sticky bottom-3 flex items-center gap-3 rounded-lg border border-white/10 bg-deck-bg-deep/95 p-3">
        <button type="submit" className={GLOWNY} disabled={z.trwa || !gotowe.length || bledy.size > 0}>{z.trwa ? 'Zapisywanie…' : `Zapisz wpisane (${gotowe.length})`}</button>
        <span className="text-[12px] text-deck-muted">{bledy.size ? 'Popraw pola zaznaczone na czerwono.' : 'Puste pola zostają bez zmian.'}</span>
      </div>
    </form>
  )
}

/* ─── Wklejanie ─────────────────────────────────────────────── */

const pokaz = (v: Wartosc) => (Array.isArray(v) ? String(v.filter(Boolean).length) : typeof v === 'boolean' ? (v ? 'tak' : 'nie') : typeof v === 'number' ? v.toLocaleString('pl-PL') : v)

function tytul({ zbior, pola: p }: WierszImportu): string {
  if (zbior === 'kpi') return `${p.kategoria}: ${p.nazwa}, ${p.okres || 'rok nieznany'}`
  if (zbior === 'projekty') return `${p.projekt}, ${p.edycja}`
  if (zbior === 'czlonkowie') return `${p.imie_nazwisko}${p.kohorta_edycja ? `, ${p.kohorta_edycja}` : ''}`
  return String(p.edycja)
}

const PLAKIETKI: Record<PozycjaPlanu['stan'], { tekst: string; klasa: string }> = {
  nowy: { tekst: 'nowe', klasa: 'text-deck-accent' },
  zmiana: { tekst: 'zmiana', klasa: 'text-deck-warn' },
  'bez-zmian': { tekst: 'już jest', klasa: 'text-deck-muted' },
  blad: { tekst: 'błąd', klasa: 'text-deck-danger' },
}

/** Rok i sezon wynikają z edycji - w podglądzie nowego wiersza tylko zaśmiecają. */
const WYNIKAJACE = ['rok', 'sezon']

function WklejTabele({ stan, zapisz }: Dane) {
  const teraz = biezacyOkres(dzisWarszawa(new Date()))
  const [tekst, setTekst] = useState('')
  const [okresWybrany, setOkres] = useState<string | null>(null)
  const [kategoria, setKategoria] = useState('Wydarzenia')
  const [edycja, setEdycja] = useState('')
  const [odznaczone, setOdznaczone] = useState<Set<string>>(new Set())
  const z = useZapis(zapisz)

  const { r, okres } = useMemo(() => {
    const tabela = rozbijTabele(tekst)
    const opcje = { kategoria, edycja, serie: stan.kpi }
    // Najpierw rocznik z samej tabeli - od niego zależy okres dla „JWK 2025”.
    const okres = okresWybrany ?? rozpoznaj(tabela, { ...opcje, okres: teraz }).okresZTabeli ?? teraz
    return { r: rozpoznaj(tabela, { ...opcje, okres }), okres }
  }, [tekst, kategoria, edycja, okresWybrany, stan.kpi, teraz])
  const plan = useMemo(() => zaplanuj(r.wiersze, stan).map((p, i) => ({ ...p, klucz: `${i}:${tytul(p.wiersz)}` })), [r, stan])

  const ile = (s: PozycjaPlanu['stan']) => plan.filter((p) => p.stan === s).length
  const doZapisu = plan.filter((p) => (p.stan === 'nowy' || p.stan === 'zmiana') && !odznaczone.has(p.klucz))
  const kategorie = [...new Set(['SKS', 'Wydarzenia', 'Ankieta', 'Koordynatorzy', ...stan.kpi.map((k) => k.kategoria)])]

  return (
    <div className="space-y-3">
      <BentoCard title="Wklej tabelę" sub="z Excela, Arkuszy Google albo przepisaną ręcznie">
        <textarea
          aria-label="Tabela do wklejenia" rows={tekst ? 7 : 9} spellCheck={false}
          className={`${POLE} font-mono text-[16px] leading-relaxed md:text-[12.5px]`}
          placeholder={'Zaznacz komórki, skopiuj i wklej tutaj.\nMożesz wkleić cały arkusz KPI naraz - sumy i stosunki pominę.\n\nDziała też zwykły tekst:\nRekrutacja Jesienna 26\t120\t40\nPaździernik 2026: 51\nJWK 2026: 60'}
          value={tekst} onChange={(e) => { setTekst(e.target.value); setOdznaczone(new Set()); z.wyczysc() }}
        />
        {tekst.trim() && (
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div>
              <label className={ETYKIETA} htmlFor="import-okres">Rocznik tabeli</label>
              <select id="import-okres" className={POLE} value={okres} onChange={(e) => setOkres(e.target.value)}>
                {[...new Set([okres, ...Array.from({ length: 7 }, (_, i) => przesunOkres(teraz, -i))])].sort().reverse().map((o) => <option key={o}>{o}</option>)}
              </select>
            </div>
            {r.bezKategorii && (
              <div>
                <label className={ETYKIETA} htmlFor="import-kategoria">Kategoria KPI bez nagłówka</label>
                <input id="import-kategoria" list="import-kategorie" className={POLE} value={kategoria} onChange={(e) => setKategoria(e.target.value)} />
                <datalist id="import-kategorie">{kategorie.map((k) => <option key={k} value={k} />)}</datalist>
              </div>
            )}
            {r.bezEdycji && (
              <div>
                <label className={ETYKIETA} htmlFor="import-edycja">Z jakiej rekrutacji są te osoby</label>
                <input id="import-edycja" className={POLE} placeholder="np. J'25" value={edycja} onChange={(e) => setEdycja(e.target.value)} />
              </div>
            )}
          </div>
        )}
      </BentoCard>
      <Pasek k={z.komunikat} />

      {tekst.trim() && (
        <BentoCard title="Co się zmieni w arkuszu" sub={`nowe ${ile('nowy')}, zmiany ${ile('zmiana')}, już jest ${ile('bez-zmian')}, z błędem ${ile('blad')}`}>
          {!plan.length && <p className="text-[12.5px] text-deck-muted">Nie widzę tu danych, które umiem zapisać.</p>}
          {ZBIORY.map((zbior) => {
            const moje = plan.filter((p) => p.wiersz.zbior === zbior)
            const widoczne = moje.filter((p) => p.stan !== 'bez-zmian')
            if (!moje.length) return null
            return (
              <section key={zbior} className="mt-3 first:mt-0">
                <h3 className="text-[12.5px] font-semibold">{NAZWY_ZBIOROW[zbior]}</h3>
                {!widoczne.length && <p className="py-2 text-[12px] text-deck-muted">Wszystko już jest w arkuszu.</p>}
                <ul className="divide-y divide-white/8">
                  {widoczne.map((p) => (
                    <li key={p.klucz} className="py-1.5">
                      <label className={`flex items-start gap-3 ${p.stan === 'blad' ? '' : 'cursor-pointer'}`}>
                        <input
                          type="checkbox" className="mt-1 h-4 w-4" disabled={p.stan === 'blad'} checked={p.stan !== 'blad' && !odznaczone.has(p.klucz)}
                          onChange={() => setOdznaczone((o) => { const n = new Set(o); if (!n.delete(p.klucz)) n.add(p.klucz); return n })}
                        />
                        <span className="min-w-0 flex-1 text-[12.5px]">
                          <span className="font-medium">{tytul(p.wiersz)}</span>
                          <span className="block text-[12px] text-deck-muted">
                            {p.blad ? <span className="text-deck-danger">{p.blad}</span> : p.zmiany.filter((x) => p.stan === 'zmiana' || !WYNIKAJACE.includes(x.pole)).map((x, i) => (
                              <span key={x.pole}>{i > 0 && ', '}{NAZWY_POL[x.pole] ?? x.pole}: {p.stan === 'zmiana' && <><s>{pokaz(x.z) || 'puste'}</s> → </>}<b className="font-semibold text-deck-text">{pokaz(x.na)}</b></span>
                            ))}
                            {p.wiersz.uwaga && <span className="ml-2 opacity-80">({p.wiersz.uwaga})</span>}
                          </span>
                        </span>
                        <span className={`text-[11.5px] ${PLAKIETKI[p.stan].klasa}`}>{PLAKIETKI[p.stan].tekst}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
          {r.pominiete.length > 0 && (
            <details className="mt-3 text-[12px] text-deck-muted">
              <summary className="min-h-8 cursor-pointer">Pominięte wiersze: {r.pominiete.length}</summary>
              <ul className="mt-1 space-y-1">{r.pominiete.map((p) => <li key={p.nr}>{p.nr}. {p.tekst} - {p.powod}</li>)}</ul>
            </details>
          )}
          {plan.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button type="button" className={GLOWNY} disabled={z.trwa || !doZapisu.length || doZapisu.length > MAKS_WIERSZY} onClick={() => void z.wyslij(doZapisu.map((p) => p.wiersz))}>
                {z.trwa ? 'Zapisywanie…' : `Zapisz w arkuszu (${doZapisu.length})`}
              </button>
              {doZapisu.length > MAKS_WIERSZY && <span className="text-[12px] text-deck-danger">Najwyżej {MAKS_WIERSZY} wierszy naraz - wklej w dwóch częściach.</span>}
            </div>
          )}
        </BentoCard>
      )}
    </div>
  )
}
