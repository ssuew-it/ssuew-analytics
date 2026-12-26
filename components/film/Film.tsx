'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight, Maximize, Pause, Play, RotateCcw, Volume2, VolumeX, X } from 'lucide-react'
import { Licznik } from '@/components/ui/Licznik'
import { ograniczonyRuch } from '@/lib/deck/rozbicie'
import { KLIPY, UJECIE_MS, type Ujecie } from '@/lib/film/ujecia'

const PRZYCISK = 'grid h-11 w-11 place-items-center rounded-lg border border-white/10 bg-black/40 text-deck-text/80 transition hover:border-deck-accent/40 hover:text-deck-text disabled:opacity-30'
const WYCISZENIE_MS = 2500

/** Słowa wyjeżdżają zza krawędzi jedno po drugim. */
function Slowa({ tekst, opoznienie = 0 }: { tekst: string; opoznienie?: number }) {
  return (
    <>
      <span className="sr-only">{tekst}</span>
      <span aria-hidden="true">
        {tekst.split(' ').map((s, i) => (
          <span key={i} className="film-slowo"><i style={{ animationDelay: `${opoznienie + i * 90}ms` }}>{s}</i>{' '}</span>
        ))}
      </span>
    </>
  )
}

function Tresc({ u }: { u: Ujecie }) {
  const maks = Math.max(1, ...(u.slupki?.map((s) => s.ile) ?? []))
  return (
    <section key={u.id} className={`film-tresc flex flex-1 flex-col justify-center gap-[clamp(14px,3vh,38px)] ${u.id === 'final' ? 'items-center text-center' : ''}`}>
      <div className="max-w-[1100px]">
        <p className="film-nad text-[clamp(13px,1.4vw,22px)] font-semibold text-deck-accent">{u.nad}</p>
        <h1 className={`mt-2 font-extrabold leading-[1.05] tracking-[-0.035em] ${u.liczba ? 'text-[clamp(26px,4vw,64px)]' : 'text-[clamp(44px,8.6vw,150px)]'}`}><Slowa tekst={u.tytul} opoznienie={180} /></h1>
      </div>
      {u.liczba && (
        <p className="film-liczba flex flex-wrap items-baseline gap-x-[clamp(12px,1.6vw,30px)] leading-none">
          <span className={`text-[clamp(88px,19vw,320px)] font-black tracking-[-0.06em] ${u.klip === 'rekord' ? 'film-zloto' : ''}`}>{u.liczba.przed}<Licznik wartosc={u.liczba.wartosc} miejsca={u.liczba.miejsca} ms={2200} /></span>
          <span className="text-[clamp(24px,4vw,68px)] font-bold text-deck-text/80">{u.liczba.jednostka}</span>
        </p>
      )}
      {u.finalowe && u.finalowe.length > 0 && (
        <ul className="flex flex-wrap justify-center gap-x-[clamp(28px,6vw,110px)] gap-y-5">
          {u.finalowe.map((f, i) => (
            <li key={f.podpis} className="film-wejscie" style={{ animationDelay: `${900 + i * 260}ms` }}>
              <b className="film-zloto block text-[clamp(48px,7.4vw,128px)] font-black leading-none tracking-[-0.05em]"><Licznik wartosc={f.wartosc} miejsca={0} ms={2400} /></b>
              <span className="text-[clamp(13px,1.4vw,22px)] text-deck-text/80">{f.podpis}</span>
            </li>
          ))}
        </ul>
      )}
      {u.opis && <p className="film-wejscie text-[clamp(16px,2vw,32px)] text-deck-text/80" style={{ animationDelay: '1100ms' }}>{u.opis}</p>}
      {u.slupki && (
        <ul aria-label="Wydarzenia w miesiącach" className="flex h-[clamp(90px,17vh,190px)] w-full max-w-[900px] items-stretch gap-[clamp(4px,1vw,14px)]">
          {u.slupki.map((s, i) => (
            <li key={i} className="flex min-w-0 flex-1 flex-col justify-end text-center text-[clamp(10px,1vw,15px)]">
              <span className={s.szczyt ? 'font-bold text-deck-warn' : 'text-deck-text/70'}>{s.ile}</span>
              <span className="mt-1 flex min-h-0 flex-1 items-end" aria-hidden="true"><i className="scena-slupek block w-full rounded-t" style={{ height: `${Math.max(2, (s.ile / maks) * 100)}%`, background: s.szczyt ? 'var(--color-deck-warn)' : 'rgba(46, 230, 166, 0.5)', animationDelay: `${1000 + i * 80}ms` }} /></span>
              <span className="mt-1 text-deck-text/70" title={s.nazwa}>{s.nazwa.slice(0, 3)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

interface Props {
  ujecia: Ujecie[]
  zawiodly: string[]
  zakresy: { id: string; nazwa: string }[]
  zakres: string
}

/** Podsumowanie okresu jako film: klipy w tle, muzyka i liczby z modułów. */
export function Film({ ujecia, zawiodly, zakresy, zakres }: Props) {
  const router = useRouter()
  const [etap, setEtap] = useState<'okladka' | 'film' | 'koniec'>('okladka')
  const [i, setI] = useState(0)
  const [pauza, setPauza] = useState(false)
  const [cicho, setCicho] = useState(false)
  // Przy ograniczonym ruchu nic nie przewija się samo.
  const [recznie, setRecznie] = useState(false)
  const muzyka = useRef<HTMLAudioElement>(null)
  const klipy = useRef<Partial<Record<string, HTMLVideoElement | null>>>({})

  const u = ujecia[i]
  const gra = etap === 'film' && !pauza

  const odtworz = () => {
    setRecznie(ograniczonyRuch())
    setI(0)
    setPauza(false)
    setEtap('film')
    const m = muzyka.current
    if (!m) return
    m.currentTime = 0
    m.volume = 1
    // Wprost z kliknięcia - telefon nie pozwala włączyć dźwięku później.
    void m.play()?.catch(() => {})
  }
  const idz = useCallback((o: number) => {
    if (i + o >= ujecia.length) setEtap('koniec')
    else setI(Math.max(0, i + o))
  }, [i, ujecia.length])
  const wyjdz = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    router.push('/')
  }, [router])

  useEffect(() => {
    for (const [nazwa, v] of Object.entries(klipy.current)) {
      if (!v) continue
      if (nazwa === u.klip && gra && !recznie) {
        // Klip ma 6 sekund, ujęcie 8 - zwolnione wypełnia całość i zatrzymuje się na ostatniej klatce.
        v.playbackRate = 0.76
        void v.play()?.catch(() => {})
      } else v.pause()
    }
  }, [u.klip, gra, recznie, i])
  useEffect(() => {
    const v = klipy.current[u.klip]
    if (v && etap === 'film') v.currentTime = 0
  }, [i, u.klip, etap])

  useEffect(() => {
    const m = muzyka.current
    if (!m || etap === 'okladka') return
    if (etap === 'film') {
      if (pauza) m.pause()
      else void m.play()?.catch(() => {})
      return
    }
    const start = performance.now()
    const od = m.volume
    const id = setInterval(() => {
      const t = Math.min(1, (performance.now() - start) / WYCISZENIE_MS)
      m.volume = od * (1 - t)
      if (t === 1) { m.pause(); clearInterval(id) }
    }, 60)
    return () => clearInterval(id)
  }, [etap, pauza])

  useEffect(() => {
    const klawisz = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return wyjdz()
      if (etap !== 'film' || ((e.key === ' ' || e.key === 'Enter') && e.target instanceof HTMLButtonElement)) return
      if (e.key === ' ') setPauza((p) => !p)
      else if (e.key === 'ArrowRight') idz(1)
      else if (e.key === 'ArrowLeft') idz(-1)
      else if (e.key.toLowerCase() === 'm') setCicho((c) => !c)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', klawisz)
    return () => window.removeEventListener('keydown', klawisz)
  }, [etap, idz, wyjdz])

  return (
    <main className="film fixed inset-0 z-50 overflow-y-auto overflow-x-hidden bg-[#03060b]" data-pauza={pauza || undefined}>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0">
        {KLIPY.map((k) => (
          <video
            key={k} ref={(v) => { klipy.current[k] = v }} src={`/klipy/${k}.mp4`} muted playsInline preload={k === 'start' ? 'auto' : etap === 'okladka' ? 'metadata' : 'auto'}
            className="film-klip" style={{ opacity: etap === 'film' ? (u.klip === k ? 1 : 0) : k === (etap === 'koniec' ? 'final' : 'start') ? 0.75 : 0 }}
          />
        ))}
        <div className="film-cien" />
        {etap === 'film' && <div key={i} className="film-blysk" />}
      </div>
      <audio ref={muzyka} src="/klipy/muzyka.mp3" preload="auto" muted={cicho} />

      {etap === 'film' ? (
        <div className="relative z-10 flex min-h-full flex-col px-[clamp(20px,6vw,110px)] pb-[clamp(14px,3vh,34px)] pt-[max(16px,env(safe-area-inset-top))]">
          <div className="flex gap-1.5" aria-hidden="true">
            {ujecia.map((x, n) => (
              <span key={x.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/20">
                {n < i && <i className="block h-full bg-white/85" />}
                {n === i && (recznie ? <i className="block h-full bg-white/85" /> : <i key={i} data-testid="postep" className="film-postep block h-full bg-white/85" style={{ animationDuration: `${UJECIE_MS}ms` }} onAnimationEnd={() => idz(1)} />)}
              </span>
            ))}
          </div>
          <Tresc key={u.id} u={u} />
          <nav aria-label="Sterowanie filmem" className="flex items-center gap-2">
            <button type="button" className={PRZYCISK} onClick={() => idz(-1)} disabled={i === 0} aria-label="Poprzednie ujęcie"><ChevronLeft size={20} /></button>
            {!recznie && <button type="button" className={PRZYCISK} onClick={() => setPauza((p) => !p)} aria-label={pauza ? 'Wznów' : 'Pauza'}>{pauza ? <Play size={18} /> : <Pause size={18} />}</button>}
            <button type="button" className={PRZYCISK} onClick={() => idz(1)} aria-label="Następne ujęcie"><ChevronRight size={20} /></button>
            <button type="button" className={`${PRZYCISK} ml-auto`} onClick={() => setCicho((c) => !c)} aria-label={cicho ? 'Włącz muzykę' : 'Wycisz muzykę'}>{cicho ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
            {/* iPhone nie ma pełnego ekranu dla stron. */}
            <button type="button" className={`${PRZYCISK} hidden md:grid`} onClick={() => void document.documentElement.requestFullscreen?.().catch(() => {})} aria-label="Pełny ekran"><Maximize size={18} /></button>
            <button type="button" className={PRZYCISK} onClick={wyjdz} aria-label="Zamknij film"><X size={20} /></button>
          </nav>
        </div>
      ) : (
        <div className="relative z-10 flex min-h-full flex-col items-center justify-center gap-7 px-6 py-16 text-center">
          <button type="button" className={`${PRZYCISK} absolute right-5 top-[max(20px,env(safe-area-inset-top))]`} onClick={wyjdz} aria-label="Zamknij film"><X size={20} /></button>
          <h1 className="text-[clamp(38px,7vw,104px)] font-extrabold leading-[1.02] tracking-[-0.04em]">{etap === 'koniec' ? 'Do zobaczenia' : 'Film z kadencji'}</h1>
          <button type="button" onClick={odtworz} className="film-start inline-flex min-h-14 items-center gap-3 rounded-full bg-deck-accent px-8 text-[17px] font-bold text-deck-bg-deep">
            {etap === 'koniec' ? <><RotateCcw size={20} aria-hidden="true" /> Jeszcze raz</> : <><Play size={20} aria-hidden="true" /> Odtwórz z muzyką</>}
          </button>
          <nav aria-label="Okres filmu" className="flex max-w-[720px] flex-wrap justify-center gap-2">
            {zakresy.map((z) => (
              <Link key={z.id} href={`/film?zakres=${z.id}`} aria-current={z.id === zakres ? 'page' : undefined} className={`inline-flex min-h-10 items-center rounded-full border px-4 text-[13px] ${z.id === zakres ? 'border-deck-accent/60 bg-black/50 text-deck-accent' : 'border-white/15 bg-black/40 text-deck-text/80 hover:border-white/40'}`}>{z.nazwa}</Link>
            ))}
          </nav>
          {ujecia.length < 4 && <p className="max-w-[520px] text-[13.5px] text-deck-text/80">Na razie film jest krótki, bo w tym okresie jest mało danych. <Link href="/analytics/wpis" className="text-deck-accent underline">Uzupełnij je w Analityce</Link>.</p>}
          {zawiodly.length > 0 && <p role="alert" className="text-[13px] text-deck-danger">Bez ujęć z: {zawiodly.join(', ')} - nie udało się ich odczytać.</p>}
        </div>
      )}
    </main>
  )
}
