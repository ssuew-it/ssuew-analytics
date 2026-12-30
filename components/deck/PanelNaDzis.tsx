'use client'
import { use, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Bell, Check, Clock } from 'lucide-react'
import { rozbij } from '@/lib/deck/rozbicie'
import { klientNaDzis } from '@/lib/nadzis/klient'
import type { Pilnosc, PozycjaNaDzis } from '@/lib/nadzis/lista'
import { OBSZARY } from '@/lib/nadzis/obszary'
import { PorannyStart } from './PorannyStart'

const PILNOSCI: Record<Pilnosc, { nazwa: string; styl: string }> = {
  pilne: { nazwa: 'pilne', styl: 'text-deck-danger' },
  dzis: { nazwa: 'dziś', styl: 'text-deck-accent' },
  wkrotce: { nazwa: 'wkrótce', styl: 'text-deck-muted' },
}
const ODLOZENIA = [{ dni: 1, nazwa: 'do jutra' }, { dni: 3, nazwa: 'na 3 dni' }, { dni: 7, nazwa: 'na tydzień' }]
/** Tyle widać od razu - lista ma się mieścić nad modułami. */
const WIDOCZNE = 5
/** Od tylu czystych dni z rzędu nad horyzontem wschodzi słońce. */
const DNI_DO_SWITU = 5

const PRZYCISK = 'inline-flex min-h-9 items-center gap-1.5 rounded-md border border-white/10 px-2.5 text-[11.5px] text-deck-muted transition hover:border-deck-accent/40 hover:text-deck-text'

function Naglowek({ ile, licznik }: { ile: number | null; licznik?: React.Ref<HTMLSpanElement> }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 id="nadzis-tytul" className="text-[17px] font-semibold tracking-[-0.015em]">
        Na dziś
        {/* Klucz odtwarza podskok przy każdej zmianie liczby; miejsce zostaje także przy zerze - tam lecą cząsteczki. */}
        <span ref={licznik} className="ml-2 inline-block min-w-3">
          {ile ? <span key={ile} className="deck-licznik inline-block font-mono text-[13px] text-deck-accent">{ile}</span> : null}
        </span>
      </h2>
      <Link href="/powiadomienia" className={PRZYCISK}>
        <Bell size={13} aria-hidden="true" /> Powiadomienia
      </Link>
    </div>
  )
}

export function SzkieletNaDzis() {
  return (
    <section aria-labelledby="nadzis-tytul" className="deck-card rounded-lg p-[18px]">
      <Naglowek ile={null} />
      <div className="mt-3 h-16 animate-pulse rounded-lg bg-white/[0.04]" aria-hidden="true" />
    </section>
  )
}

/**
 * Wszystko, co wymaga dziś reakcji, z każdego modułu. „Zrobione” i „Odłóż”
 * zdejmują wiersz z listy (i z porannego maila), nie zmieniając nic w module.
 */
export function PanelNaDzis({ pozycje }: { pozycje: Promise<PozycjaNaDzis[] | null> }) {
  const poczatkowe = use(pozycje)
  const [ukryte, setUkryte] = useState<ReadonlySet<string>>(new Set())
  const [ostatnia, setOstatnia] = useState<{ pozycja: PozycjaNaDzis; opis: string } | null>(null)
  const [odkladana, setOdkladana] = useState<string | null>(null)
  const [wszystkie, setWszystkie] = useState(false)
  const [blad, setBlad] = useState<string | null>(null)
  const [seria, setSeria] = useState<number | null>(null)
  /** Rozbłysk tylko po odhaczeniu ostatniej sprawy, nie przy wejściu na pustą listę. */
  const [rozblysk, setRozblysk] = useState(false)
  const licznik = useRef<HTMLSpanElement>(null)

  const lista = (poczatkowe ?? []).filter((p) => !ukryte.has(p.id))
  const ile = lista.length

  // Liczba na ikonie przypiętej aplikacji - ta sama co na liście.
  useEffect(() => {
    if (poczatkowe && 'setAppBadge' in navigator) void navigator.setAppBadge(ile).catch(() => {})
  }, [poczatkowe, ile])

  // Pusta lista to czysty dzień - także wtedy, gdy rano nic nie czekało.
  const czysto = poczatkowe !== null && ile === 0
  useEffect(() => {
    if (!czysto) return
    let aktualny = true
    // Seria to dodatek: gdy zapis się nie uda, lista działa dalej bez niej.
    klientNaDzis.czysto().then((s) => { if (aktualny) setSeria(s.ile) }, () => {})
    return () => { aktualny = false }
  }, [czysto])

  function ustawUkryta(id: string, ukryta: boolean) {
    setUkryte((u) => {
      const n = new Set(u)
      if (ukryta) n.add(id)
      else n.delete(id)
      return n
    })
  }

  async function zdejmij(p: PozycjaNaDzis, dni?: number, wiersz?: Element | null) {
    if (!dni) rozbij(wiersz, licznik.current)
    setBlad(null)
    setRozblysk(!dni && ile === 1)
    setOdkladana(null)
    ustawUkryta(p.id, true)
    setOstatnia({ pozycja: p, opis: dni ? `Odłożone ${ODLOZENIA.find((o) => o.dni === dni)!.nazwa}` : 'Zrobione' })
    try {
      await klientNaDzis.decyzja(p.id, dni ? 'odloz' : 'zrobione', dni)
    } catch (e) {
      ustawUkryta(p.id, false)
      setOstatnia(null)
      setRozblysk(false)
      setBlad((e as Error).message)
    }
  }

  async function cofnij(p: PozycjaNaDzis) {
    setBlad(null)
    try {
      await klientNaDzis.decyzja(p.id, 'cofnij')
      ustawUkryta(p.id, false)
      setOstatnia(null)
    } catch (e) {
      setBlad((e as Error).message)
    }
  }

  return (
    <section aria-labelledby="nadzis-tytul" className={`deck-card rounded-lg p-[18px] ${czysto ? 'relative min-h-[230px] overflow-hidden' : ''}`}>
      {czysto && <div data-testid="mostek" className="mostek" style={{ backgroundImage: `url(/mostek/${(seria ?? 0) >= DNI_DO_SWITU ? 'swit' : 'noc'}.webp)` }} aria-hidden="true" />}
      <div className="relative">
      {poczatkowe && poczatkowe.length > 0 && <PorannyStart pozycje={poczatkowe} />}
      {rozblysk && <div className="deck-rozblysk" aria-hidden="true" />}
      <Naglowek ile={ile} licznik={licznik} />

      {blad && <p role="alert" className="mt-3 text-[12px] text-deck-danger">{blad}</p>}

      {poczatkowe === null ? (
        <p className="mt-3 text-[12.5px] text-deck-muted">Nie udało się zebrać listy - odśwież stronę za chwilę.</p>
      ) : ile === 0 ? (
        <div className="mt-3 text-[12.5px] text-deck-muted">
          <p>Nic nie czeka na Twoją reakcję.</p>
          {seria !== null && (
            <p className="deck-licznik mt-1 text-[15px] font-semibold text-deck-accent">
              Czysty pokład{seria > 1 ? ` - ${seria}. dzień roboczy z rzędu` : ''}
            </p>
          )}
        </div>
      ) : (
        <ul className="mt-2 divide-y divide-white/8">
          {(wszystkie ? lista : lista.slice(0, WIDOCZNE)).map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5">
              <Link href={p.link} className="group min-w-0 flex-1 basis-64">
                <span className="block text-[11px] text-deck-muted">
                  <span className={PILNOSCI[p.pilnosc].styl}>{PILNOSCI[p.pilnosc].nazwa}</span> · {OBSZARY[p.obszar]}
                </span>
                <b className="mt-0.5 block break-words text-[13.5px] font-semibold text-deck-text transition group-hover:text-deck-accent">{p.tytul}</b>
                {p.szczegol && <span className="block text-[12px] leading-relaxed text-deck-muted">{p.szczegol}</span>}
              </Link>
              <div className="flex flex-wrap gap-1.5">
                {odkladana === p.id ? (
                  ODLOZENIA.map((o) => (
                    <button key={o.dni} type="button" onClick={() => void zdejmij(p, o.dni)} className={PRZYCISK}>
                      {o.nazwa}
                    </button>
                  ))
                ) : (
                  <>
                    <button type="button" onClick={(e) => void zdejmij(p, undefined, e.currentTarget.closest('li'))} aria-label={`Zrobione: ${p.tytul}`} className={PRZYCISK}>
                      <Check size={13} aria-hidden="true" /> Zrobione
                    </button>
                    <button type="button" onClick={() => setOdkladana(p.id)} aria-label={`Odłóż: ${p.tytul}`} className={PRZYCISK}>
                      <Clock size={13} aria-hidden="true" /> Odłóż
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {ile > WIDOCZNE && (
        <button type="button" onClick={() => setWszystkie((w) => !w)} className={`${PRZYCISK} mt-2`}>
          {wszystkie ? 'Pokaż mniej' : `Pokaż wszystkie (${ile})`}
        </button>
      )}

      {ostatnia && (
        <p role="status" className="mt-3 flex flex-wrap items-center gap-2 text-[12px] text-deck-muted">
          {ostatnia.opis}: {ostatnia.pozycja.tytul}
          <button type="button" onClick={() => void cofnij(ostatnia.pozycja)} className="min-h-9 px-1 text-deck-accent underline underline-offset-2">
            Cofnij
          </button>
        </p>
      )}
      </div>
    </section>
  )
}
