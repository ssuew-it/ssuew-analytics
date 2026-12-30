'use client'
import { useState } from 'react'
import { AlertTriangle, ArrowUpRight, Sparkles } from 'lucide-react'
import { Logotyp } from '@/components/ui/Logotyp'
import { odmiana } from '@/lib/asystent/fakty'
import { temu } from '@/lib/it/daty'
import { klientIt } from '@/lib/it/klient'
import type { PozycjaKolejki, Testy } from '@/lib/it/model'
import type { OpisPr } from '@/lib/it/opisPr'
import { krotkaNazwa } from '@/lib/status/uslugi'
import { Przypnij } from './Przypnij'

const TESTY: Record<Exclude<Testy, null>, { nazwa: string; styl: string }> = {
  ok: { nazwa: 'kontrole przechodzą', styl: 'text-deck-accent' },
  blad: { nazwa: 'kontrole nie przechodzą', styl: 'text-deck-danger' },
  trwa: { nazwa: 'kontrole trwają', styl: 'text-deck-warn' },
}
const PRZYCISK: Record<PozycjaKolejki['rodzaj'], string> = { pr: 'Sprawdź', awaria: 'Zobacz', testy: 'Zobacz', galaz: 'Otwórz', przeglad: 'Otwórz' }
const MNIEJSZY = 'inline-flex min-h-9 items-center gap-1.5 rounded-md border border-white/10 px-2.5 text-[12px] text-deck-muted transition hover:border-deck-accent/40 hover:text-deck-text disabled:opacity-50'

export type OpisyKolejki = Record<string, OpisPr & { sha: string }>

/** Wszystko, co czeka na człowieka. `projekt` zawęża listę na stronie jednego systemu. */
export function Kolejka({ pozycje, opisy = {}, naTablicy = [], teraz, jedenSystem = false }: {
  pozycje: PozycjaKolejki[]
  opisy?: OpisyKolejki
  /** Linki zadań, które już są na tablicy. */
  naTablicy?: string[]
  teraz: number
  jedenSystem?: boolean
}) {
  const [filtr, setFiltr] = useState<string | null>(null)
  const systemy = [...new Set(pozycje.map((p) => p.projekt))]
  // Po scaleniu ostatniego PR wybrany system znika z listy, a z nim filtr.
  const wybrany = filtr && systemy.includes(filtr) ? filtr : null
  const widoczne = wybrany ? pozycje.filter((p) => p.projekt === wybrany) : pozycje
  return (
    <section className="deck-card kol rounded-lg" aria-labelledby="it-kolejka">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-[18px] pt-[18px]">
        <h2 id="it-kolejka" className="text-[17px] font-semibold">Czeka na Ciebie{pozycje.length > 0 && <span className="ml-2 tabular-nums text-deck-muted">{pozycje.length}</span>}</h2>
        {!jedenSystem && systemy.length > 1 && (
          <div role="group" aria-label="Pokaż system" className="flex flex-wrap gap-1.5">
            <button type="button" aria-pressed={!wybrany} onClick={() => setFiltr(null)} className="kol-filtr">Wszystkie</button>
            {systemy.map((s) => (
              <button key={s} type="button" aria-pressed={wybrany === s} onClick={() => setFiltr(s)} className="kol-filtr">
                <Logotyp projekt={s} className="h-5 w-5" />{krotkaNazwa(s)} <span className="tabular-nums">{pozycje.filter((p) => p.projekt === s).length}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      {pozycje.length === 0 ? (
        <p className="px-[18px] pb-[18px] pt-2 text-[13.5px] text-deck-muted">Nic nie czeka. Nowy PR, awaria albo błąd kontroli pojawi się tutaj od razu.</p>
      ) : (
        <ul className="mt-3 divide-y divide-white/8 border-t border-white/8">
          {widoczne.map((p) => <Pozycja key={p.id} p={p} opis={opisy[p.url]} jest={naTablicy.includes(p.url)} teraz={teraz} />)}
        </ul>
      )}
    </section>
  )
}

function Pozycja({ p, opis, jest, teraz }: { p: PozycjaKolejki; opis?: OpisPr & { sha: string }; jest: boolean; teraz: number }) {
  const pr = p.pr
  return (
    <li className="kol-pozycja" data-pilnosc={p.pilnosc}>
      <Logotyp projekt={p.projekt} className="h-11 w-11" />
      <div className="min-w-0">
        <p className="text-[12.5px] font-semibold text-deck-text">
          {krotkaNazwa(p.projekt)}
          <span className="font-normal text-deck-muted">{pr && ` · PR #${pr.nr}`} · {p.co}</span>
        </p>
        <h3 className="mt-0.5 break-words text-[15.5px] font-medium leading-snug">{p.nazwa}</h3>
        <p className="mt-1 text-[12.5px] text-deck-muted">
          {pr ? (
            <>
              {pr.autor}, <span className={p.zalega ? 'text-deck-warn' : ''}>{temu(p.od, teraz)}</span>
              {pr.testy && <> · <span className={TESTY[pr.testy].styl}>{TESTY[pr.testy].nazwa}</span></>}
              {pr.rozmiar && ` · ${odmiana(pr.rozmiar.pliki, ['plik', 'pliki', 'plików'])}, +${pr.rozmiar.plus} -${pr.rozmiar.minus}`}
            </>
          ) : temu(p.od, teraz)}
        </p>
        {pr && <Streszczenie key={pr.sha} repo={p.projekt} nr={pr.nr} opis={opis && (!pr.sha || opis.sha === pr.sha) ? opis : null} />}
      </div>
      <div className="kol-akcje">
        <a href={pr ? `${p.url}/files` : p.url} target="_blank" rel="noopener noreferrer" aria-label={`${PRZYCISK[p.rodzaj]}: ${p.nazwa}, ${krotkaNazwa(p.projekt)}`} className="deck-button inline-flex min-h-10 items-center gap-1.5 rounded-md px-3.5 text-[13px]">
          {PRZYCISK[p.rodzaj]} <ArrowUpRight size={15} aria-hidden="true" />
        </a>
        {!jest && <Przypnij tytul={p.nazwa} projekt={p.projekt} link={p.url} />}
      </div>
    </li>
  )
}

/** Zwykle opis jest gotowy, bo pisze go budzik. Przycisk jest na wypadek, gdyby jeszcze nie zdążył. */
function Streszczenie({ repo, nr, opis }: { repo: string; nr: number; opis: OpisPr | null }) {
  const [swiezy, setSwiezy] = useState<OpisPr | null>(null)
  const [trwa, setTrwa] = useState(false)
  const [blad, setBlad] = useState<string | null>(null)
  const o = opis ?? swiezy
  if (o) {
    return (
      <div className="kol-opis">
        <p className="text-[13px] leading-relaxed">{o.zmiana}</p>
        {o.uwagi.length > 0 && (
          <ul aria-label="Na co uważać" className="mt-1.5 grid gap-1 text-[12.5px] text-deck-muted">
            {o.uwagi.map((u) => <li key={u} className="flex gap-2"><AlertTriangle size={13} aria-hidden="true" className="mt-[3px] shrink-0 text-deck-warn" />{u}</li>)}
          </ul>
        )}
        <p className="mt-1.5 text-[11.5px] text-deck-muted">Streścił asystent. Może się mylić, więc przed scaleniem zajrzyj do zmian.</p>
      </div>
    )
  }
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={trwa}
        onClick={async () => {
          setTrwa(true)
          setBlad(null)
          try {
            setSwiezy(await klientIt.opiszPr(repo, nr))
          } catch (e) {
            setBlad((e as Error).message)
          } finally {
            setTrwa(false)
          }
        }}
        className={MNIEJSZY}
      >
        <Sparkles size={13} aria-hidden="true" /> {trwa ? 'Czytam zmiany…' : 'Streść zmiany'}
      </button>
      {blad && <p role="alert" className="text-[12.5px] text-deck-danger">{blad}</p>}
    </div>
  )
}
