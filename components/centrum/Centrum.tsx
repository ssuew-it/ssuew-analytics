'use client'
import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { Maximize } from 'lucide-react'
import { wywolaj } from '@/lib/asystent/klient'
import { Logotyp } from '@/components/ui/Logotyp'
import { odmiana } from '@/lib/asystent/fakty'
import { ileTemu, noweWdrozenia, OPISY_PLANET, type Centrum as Dane, type WdrozenieCentrum } from '@/lib/centrum/model'
import { godzinaWarszawa } from '@/lib/czas'
import { czasOdpowiedzi, okresPulsu } from '@/lib/status/puls'
import { ograniczonyRuch } from '@/lib/deck/rozbicie'

const CO_ILE_MS = 60_000
const STARE_MS = 5 * CO_ILE_MS
/** Telewizor nie jest nigdy odświeżany ręcznie, a po wdrożeniu powinien dostać nową wersję ekranu. */
const PRZELADUJ_MS = 12 * 3_600_000
const OBIEG_MS = 9 * 60_000
const LOT_MS = 1500
const OGLOSZENIE_MS = 8000
const SRODEK = { x: 50, y: 48 }

const miejsce = (i: number, ile: number, obrot: number) => {
  const kat = ((i / ile + obrot) * 2 - 0.5) * Math.PI
  // Zaokrąglone, bo serwer i przeglądarka różnią się na ostatnich cyfrach.
  return { x: Number((SRODEK.x + 38 * Math.cos(kat)).toFixed(2)), y: Number((SRODEK.y + 36 * Math.sin(kat)).toFixed(2)) }
}

function naglowek(d: Dane): string {
  const zepsute = d.planety.filter((p) => p.stan === 'awaria').map((p) => p.nazwa)
  if (zepsute.length) return `Nie działa: ${zepsute.join(', ')}`
  const wolne = d.planety.filter((p) => p.stan === 'wolno').map((p) => p.nazwa)
  if (wolne.length) return `Zwalnia: ${wolne.join(', ')}`
  return d.ogolny === 'dziala' ? 'Wszystkie systemy działają' : 'Brak świeżych pomiarów'
}

/** Ekran na telewizor w biurze: sam się odświeża, nie gaśnie i ogłasza wdrożenia oraz awarie. */
export function Centrum() {
  const [dane, setDane] = useState<Dane | null>(null)
  const [odczyt, setOdczyt] = useState<number | null>(null)
  const [blad, setBlad] = useState(false)
  const [teraz, setTeraz] = useState<number | null>(null)
  const [kolejka, setKolejka] = useState<WdrozenieCentrum[]>([])
  const ostatnie = useRef<WdrozenieCentrum[] | null>(null)

  useEffect(() => {
    const start = Date.now()
    const pobierz = async () => {
      try {
        const d = await wywolaj<Dane>('/api/centrum')
        if (Date.now() - start > PRZELADUJ_MS) return window.location.reload()
        // Bez GitHuba lista jest pusta; zapamiętana ogłosiłaby potem całą historię.
        if (d.github) {
          const nowe = noweWdrozenia(ostatnie.current, d.wdrozenia)
          ostatnie.current = d.wdrozenia
          if (nowe.length) setKolejka((k) => [...k, ...nowe.reverse()])
        }
        setDane(d)
        setOdczyt(Date.now())
        setBlad(false)
      } catch {
        setBlad(true)
      }
    }
    void pobierz()
    const id = setInterval(pobierz, CO_ILE_MS)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    const tik = () => setTeraz(Date.now())
    tik()
    const id = setInterval(tik, 1000)
    return () => clearInterval(id)
  }, [])

  // Przeglądarka zwalnia blokadę wygaszania, gdy karta znika z ekranu.
  useEffect(() => {
    let blokada: WakeLockSentinel | null = null
    const wlacz = () => {
      if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then((b) => { blokada = b }).catch(() => {})
    }
    wlacz()
    document.addEventListener('visibilitychange', wlacz)
    return () => {
      document.removeEventListener('visibilitychange', wlacz)
      void blokada?.release().catch(() => {})
    }
  }, [])

  const ogloszenie = kolejka[0]
  useEffect(() => {
    if (!ogloszenie) return
    const id = setTimeout(() => setKolejka((k) => k.slice(1)), OGLOSZENIE_MS)
    return () => clearTimeout(id)
  }, [ogloszenie])

  if (!dane) {
    return <main className="grid min-h-dvh place-items-center p-6 text-center text-[18px] text-deck-muted">{blad ? <p role="alert">Nie udało się pobrać danych. Próbuję ponownie co minutę.</p> : <p role="status">Łączę z systemami...</p>}</main>
  }
  const stare = teraz !== null && odczyt !== null && teraz - odczyt > STARE_MS
  const stan = stare ? 'nieznany' : dane.ogolny === 'dziala' && dane.planety.some((p) => p.stan === 'wolno') ? 'wolno' : dane.ogolny
  return (
    <main className="ce" data-stan={stan}>
      <header className="ce-gora">
        <div aria-live="polite">
          <h1 className="ce-stan">{stare ? 'Brak połączenia' : naglowek(dane)}</h1>
          <p className="ce-pod">{stare ? `Ostatnie dane z ${godzinaWarszawa(new Date(odczyt!))}` : dane.sprawdzono ? `Zespół IT Samorządu · strony sprawdzone o ${godzinaWarszawa(new Date(dane.sprawdzono))}` : 'Zespół IT Samorządu'}</p>
        </div>
        <time className="ce-zegar">{teraz && godzinaWarszawa(new Date(teraz))}</time>
        <button type="button" className="ce-przycisk grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-white/10 text-deck-muted transition hover:border-deck-accent/40 hover:text-deck-text" onClick={() => void document.documentElement.requestFullscreen?.().catch(() => {})} aria-label="Pełny ekran"><Maximize size={18} /></button>
      </header>
      <Mapa dane={dane} stan={stan} stare={stare} ogloszenie={ogloszenie} />
      <section className="ce-bok" aria-labelledby="ce-wdrozenia">
        <h2 id="ce-wdrozenia">{dane.github ? `W tym tygodniu ${odmiana(dane.wTygodniu, ['zmiana', 'zmiany', 'zmian'])} na stronach` : 'Wdrożenia'}</h2>
        {dane.wdrozenia.length ? (
          <ul className="ce-lista">
            {dane.wdrozenia.map((w) => (
              <li key={w.id}>
                <button type="button" className="ce-wpis" title="Pokaż na mapie" onClick={() => setKolejka([{ ...w }])}>
                  <Logotyp projekt={w.projekt} />
                  <b>{w.tekst}</b>
                  <span className="ce-kiedy">{w.nazwa} · {ileTemu((teraz ?? w.kiedy) - w.kiedy)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ce-pod">{dane.github ? 'W ostatnich 30 dniach nic nowego.' : 'Lista pojawi się po połączeniu D.E.C.K. z GitHubem.'}</p>
        )}
      </section>
    </main>
  )
}

function Mapa({ dane, stan, stare, ogloszenie }: { dane: Dane; stan: string; stare: boolean; ogloszenie?: WdrozenieCentrum }) {
  const planety = useRef(new Map<string, HTMLElement>())
  const linie = useRef(new Map<string, SVGLineElement>())
  const impuls = useRef<HTMLSpanElement>(null)
  const ile = dane.planety.length

  // Położenie zmienia się w każdej klatce, więc poza Reactem. Powolny obieg
  // chroni też telewizor przed wypaleniem stałego obrazu.
  useEffect(() => {
    if (ograniczonyRuch()) return
    const start = performance.now()
    const cel = ogloszenie?.projekt
    let klatka = 0
    const rysuj = (t: number) => {
      let i = 0
      for (const [id, el] of planety.current) {
        // Od czasu zegarowego: po wymianie danych planety nie skaczą.
        const m = miejsce(i++, ile, (Date.now() % OBIEG_MS) / OBIEG_MS)
        el.style.left = `${m.x}%`
        el.style.top = `${m.y}%`
        const l = linie.current.get(id)
        l?.setAttribute('x2', `${m.x}%`)
        l?.setAttribute('y2', `${m.y}%`)
        if (id === cel && impuls.current) {
          const p = Math.min(1, Math.max(0, t - start) / LOT_MS) ** 2
          impuls.current.style.left = `${SRODEK.x + (m.x - SRODEK.x) * p}%`
          impuls.current.style.top = `${SRODEK.y + (m.y - SRODEK.y) * p}%`
          impuls.current.style.opacity = p < 1 ? '1' : '0'
        }
      }
      klatka = requestAnimationFrame(rysuj)
    }
    klatka = requestAnimationFrame(rysuj)
    return () => cancelAnimationFrame(klatka)
  }, [ile, ogloszenie])

  return (
    <section className="ce-mapa" aria-label="Mapa systemów" data-stare={stare || undefined}>
      <svg aria-hidden="true">
        <ellipse cx={`${SRODEK.x}%`} cy={`${SRODEK.y}%`} rx="38%" ry="36%" className="it-orbita" />
        {dane.planety.map((p, i) => {
          const m = miejsce(i, ile, 0)
          return <line key={p.id} ref={(el) => { if (el) linie.current.set(p.id, el); else linie.current.delete(p.id) }} x1={`${SRODEK.x}%`} y1={`${SRODEK.y}%`} x2={`${m.x}%`} y2={`${m.y}%`} className="ce-linia" data-stan={p.stan} />
        })}
      </svg>
      <div className="ce-slonce" data-stan={stan} aria-hidden="true"><Image src="/logotypy/sygnet.svg" alt="" width={106} height={120} unoptimized /></div>
      <ul>
        {dane.planety.map((p, i) => {
          const m = miejsce(i, ile, 0)
          return (
            <li key={p.id} ref={(el) => { if (el) planety.current.set(p.id, el); else planety.current.delete(p.id) }} className="ce-planeta" data-stan={p.stan} data-wdrozenie={ogloszenie?.projekt === p.id || undefined} style={{ left: `${m.x}%`, top: `${m.y}%` }}>
              {p.ms !== null && !stare && <span className="ce-puls" style={{ animationDuration: `${okresPulsu(p.ms)}s` }} aria-hidden="true" />}
              <Logotyp projekt={p.id} className="ce-tarcza" />
              {p.pr > 0 && <span className="ce-ksiezyce" aria-hidden="true">{Array.from({ length: Math.min(p.pr, 6) }, (_, n) => <i key={n} style={{ '--n': n, '--ile': Math.min(p.pr, 6) } as React.CSSProperties} />)}</span>}
              <span className="ce-nazwa">{p.nazwa} <small>{OPISY_PLANET[p.stan]}{p.ms !== null && ` · ${czasOdpowiedzi(p.ms)}`}{p.pr > 0 && ` · ${p.pr} PR`}</small></span>
            </li>
          )
        })}
      </ul>
      {ogloszenie && <span ref={impuls} className="ce-impuls" style={{ opacity: 0 }} aria-hidden="true" />}
      {ogloszenie && <p key={ogloszenie.id} role="status" className="ce-ogloszenie"><Logotyp projekt={ogloszenie.projekt} /><span><strong className="text-deck-accent">{ogloszenie.nazwa}</strong> · {ogloszenie.tekst}</span></p>}
    </section>
  )
}
