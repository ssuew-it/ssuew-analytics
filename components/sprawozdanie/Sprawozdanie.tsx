'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Clapperboard, Copy, Printer, RotateCcw } from 'lucide-react'
import { NaglowekEkranu } from '@/components/ui/NaglowekEkranu'
import { json, wywolaj } from '@/lib/asystent/klient'
import { WLASNE } from '@/lib/sprawozdanie/poprawki'
import type { Sekcja } from '@/lib/sprawozdanie/szkic'

const KSZTALT = 'inline-flex min-h-10 items-center gap-1.5 rounded-md border px-3 text-[12.5px] transition'
const NARZEDZIE = `${KSZTALT} border-white/10 text-deck-muted hover:border-deck-accent/40 hover:text-deck-text`

interface Props {
  zakres: { id: string; nazwa: string; trwa: boolean }
  zakresy: { id: string; nazwa: string }[]
  szkic: Sekcja[]
  /** `null` - nie udało się ich odczytać; zapis nadpisałby je w ciemno. */
  poprawki: Record<string, string> | null
  zawiodly: string[]
}

export function Sprawozdanie({ zakres, zakresy, szkic, poprawki, zawiodly }: Props) {
  // Tylko to, co zmienione ręcznie - reszta dalej idzie za danymi.
  const [wlasne, setWlasne] = useState<Record<string, string>>(poprawki ?? {})
  const [zapisane, setZapisane] = useState(poprawki ?? {})
  const [stan, setStan] = useState<{ ok: boolean; tekst: string } | null>(null)
  const [trwa, setTrwa] = useState(false)

  const zSzkicu = new Map(szkic.map((s) => [s.id, s]))
  const [wstep, wnioski] = WLASNE
  // Poprawiona sekcja nie znika, gdy z danych zniknie jej temat.
  const osierocone = Object.keys(wlasne).filter((id) => !zSzkicu.has(id) && !WLASNE.some((w) => w.id === id) && wlasne[id].trim()).map((id) => ({ id, tytul: 'Twoja sekcja', tekst: '' }))
  const sekcje: (Sekcja & { podpowiedz?: string })[] = [{ ...wstep, tekst: '' }, ...szkic, ...osierocone, { ...wnioski, tekst: '' }]
  const tresc = (s: Sekcja) => wlasne[s.id] ?? s.tekst
  const zmienione = JSON.stringify(Object.entries(wlasne).sort()) !== JSON.stringify(Object.entries(zapisane).sort())

  useEffect(() => {
    if (!zmienione) return
    const ostrzez = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', ostrzez)
    return () => window.removeEventListener('beforeunload', ostrzez)
  }, [zmienione])

  const wpisz = (s: Sekcja, t: string) => {
    setStan(null)
    setWlasne((w) => {
      const n = { ...w, [s.id]: t }
      if (t === s.tekst) delete n[s.id]
      return n
    })
  }
  const zapisz = async () => {
    setTrwa(true)
    try {
      await wywolaj('/api/sprawozdanie', json('PUT', { zakres: zakres.id, sekcje: wlasne }))
      setZapisane(wlasne)
      setStan({ ok: true, tekst: 'Zapisane.' })
    } catch (e) {
      setStan({ ok: false, tekst: e instanceof Error ? e.message : 'Nie udało się zapisać' })
    } finally {
      setTrwa(false)
    }
  }
  const kopiuj = async () => {
    const t = [`Sprawozdanie: ${zakres.nazwa}`, ...sekcje.filter((s) => tresc(s).trim()).map((s) => `${s.tytul}\n\n${tresc(s).trim()}`)].join('\n\n\n')
    try {
      await navigator.clipboard.writeText(t)
      setStan({ ok: true, tekst: 'Skopiowane - wklej do Dokumentów Google albo Worda.' })
    } catch {
      setStan({ ok: false, tekst: 'Przeglądarka nie pozwoliła skopiować.' })
    }
  }

  return (
    <main className="raport mx-auto w-full max-w-[900px] p-[clamp(16px,2.4vw,34px)]">
      <NaglowekEkranu tytul="Sprawozdanie" opis={`${zakres.nazwa}, Samorząd Studentów UEW`}>
        <div className="flex flex-wrap gap-2 print:hidden">
          <Link href={`/film?zakres=${zakres.id}`} className={NARZEDZIE}><Clapperboard size={14} aria-hidden="true" /> Film</Link>
          <button type="button" className={NARZEDZIE} onClick={() => void kopiuj()}><Copy size={14} aria-hidden="true" /> Kopiuj tekst</button>
          <button type="button" className={NARZEDZIE} onClick={() => window.print()}><Printer size={14} aria-hidden="true" /> Drukuj albo zapisz PDF</button>
        </div>
      </NaglowekEkranu>
      <nav aria-label="Okres sprawozdania" className="mb-4 flex flex-wrap gap-2 print:hidden">
        {zakresy.map((z) => (
          <Link key={z.id} href={`/sprawozdanie?zakres=${z.id}`} aria-current={z.id === zakres.id ? 'page' : undefined} className={z.id === zakres.id ? `${KSZTALT} border-deck-accent/50 text-deck-accent` : NARZEDZIE}
            onClick={(e) => { if (zmienione && !window.confirm('Masz niezapisane poprawki. Przejść bez zapisywania?')) e.preventDefault() }}>{z.nazwa}</Link>
        ))}
      </nav>
      <div className="grid gap-3 print:gap-5">
        {zakres.trwa && <p className="text-[12.5px] text-deck-muted print:hidden">Ten okres jeszcze trwa. Sekcje, których nie zmienisz, będą się same uaktualniać.</p>}
        {zawiodly.length > 0 && <p role="alert" className="text-[12.5px] text-deck-danger print:hidden">Szkic niepełny. Nie udało się odczytać: {zawiodly.join(', ')}.</p>}
        {!poprawki && <p role="alert" className="text-[12.5px] text-deck-danger print:hidden">Nie udało się odczytać Twoich zapisanych poprawek, więc zapis jest wyłączony. Odśwież stronę.</p>}
        {!szkic.length && <p className="text-[13px] text-deck-muted print:hidden">W tym okresie nie ma jeszcze danych do opisania.</p>}
        {sekcje.map((s) => (
          <section key={s.id} className={`deck-card raport-sekcja rounded-lg p-[18px] ${tresc(s).trim() ? '' : 'print:hidden'}`}>
            <div className="mb-2 flex min-h-8 items-center justify-between gap-3">
              <h2 className="text-[15px] font-semibold">{s.tytul}</h2>
              {s.tekst && wlasne[s.id] !== undefined && (
                <button type="button" className="inline-flex min-h-8 items-center gap-1.5 text-[12px] text-deck-muted hover:text-deck-text print:hidden" onClick={() => wpisz(s, s.tekst)}><RotateCcw size={13} aria-hidden="true" /> Przywróć z danych</button>
              )}
            </div>
            {/* Pole rośnie z tekstem; na papier idzie zwykły akapit, bo pole ucięłoby treść. */}
            <div className="pole-rosnace print:hidden" data-tekst={`${tresc(s)} `}>
              <textarea aria-label={s.tytul} rows={2} value={tresc(s)} placeholder={s.podpowiedz} maxLength={20000} onChange={(e) => wpisz(s, e.target.value)} />
            </div>
            <div className="hidden whitespace-pre-line text-[13px] leading-relaxed print:block">{tresc(s)}</div>
          </section>
        ))}
      </div>
      <div className="sticky bottom-3 mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-white/10 bg-deck-bg-deep/95 p-3 print:hidden">
        <button type="button" onClick={() => void zapisz()} disabled={trwa || !zmienione || !poprawki} className="min-h-11 rounded-md bg-deck-accent px-4 text-sm font-semibold text-deck-bg-deep disabled:opacity-50">{trwa ? 'Zapisywanie…' : 'Zapisz poprawki'}</button>
        {stan ? <span role={stan.ok ? 'status' : 'alert'} className={`text-[12.5px] ${stan.ok ? 'text-deck-accent' : 'text-deck-danger'}`}>{stan.tekst}</span> : <span className="text-[12px] text-deck-muted">{zmienione ? 'Masz niezapisane poprawki.' : 'Wszystko możesz zmienić - kliknij w tekst.'}</span>}
      </div>
    </main>
  )
}
