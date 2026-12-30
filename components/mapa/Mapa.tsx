'use client'
import { use, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { odmiana } from '@/lib/asystent/fakty'
import { ograniczonyRuch } from '@/lib/deck/rozbicie'
import type { ObszarNaDzis, Pilnosc, PozycjaNaDzis } from '@/lib/nadzis/lista'
import { OBSZARY } from '@/lib/nadzis/obszary'

/** Położenie planety w procentach: szeroki ekran i telefon (dwie kolumny pod środkiem). */
const PLANETY: { obszar: ObszarNaDzis; link: string; x: number; y: number; tx: number; ty: number }[] = [
  { obszar: 'orbita', link: '/orbita', x: 50, y: 15, tx: 27, ty: 27 },
  { obszar: 'skrzynka', link: '/skrzynka', x: 80, y: 28, tx: 73, ty: 27 },
  { obszar: 'dziennik', link: '/dziennik', x: 87, y: 60, tx: 27, ty: 48 },
  { obszar: 'it', link: '/it', x: 66, y: 83, tx: 73, ty: 48 },
  { obszar: 'strony', link: '/strony', x: 34, y: 83, tx: 27, ty: 69 },
  { obszar: 'analityka', link: '/analytics', x: 13, y: 60, tx: 73, ty: 69 },
  { obszar: 'planer', link: '/planer', x: 20, y: 28, tx: 50, ty: 89 },
]
const SRODEK = { x: 50, y: 50, tx: 50, ty: 9 }

/** Im bliżej terminu, tym ciaśniejsza, szybsza i czerwieńsza orbita. */
const ORBITY: Record<Pilnosc, { promien: number; obrot: number; kolor: string; linia: string }> = {
  pilne: { promien: 52, obrot: 9, kolor: 'var(--color-deck-danger)', linia: 'rgba(255, 138, 138, 0.35)' },
  dzis: { promien: 63, obrot: 18, kolor: 'var(--color-deck-accent)', linia: 'rgba(46, 230, 166, 0.28)' },
  wkrotce: { promien: 74, obrot: 32, kolor: 'var(--color-deck-warn)', linia: 'rgba(217, 176, 106, 0.22)' },
}
const POZIOMY = Object.keys(ORBITY) as Pilnosc[]
const MAKS_KSIEZYCOW = 8
const LOT_MS = 620

const zmienne = (p: { x: number; y: number; tx: number; ty: number }) =>
  ({ '--x': `${p.x}%`, '--y': `${p.y}%`, '--tx': `${p.tx}%`, '--ty': `${p.ty}%` }) as React.CSSProperties

const opis = (nazwa: string, sprawy: PozycjaNaDzis[] | null) => {
  if (!sprawy) return nazwa
  const pilne = sprawy.filter((s) => s.pilnosc === 'pilne').length
  return `${nazwa}: ${sprawy.length ? odmiana(sprawy.length, ['sprawa', 'sprawy', 'spraw']) : 'czysto'}${pilne ? `, w tym pilne: ${pilne}` : ''}`
}

export function MapaZDanymi({ pozycje }: { pozycje: Promise<PozycjaNaDzis[] | null> }) {
  const p = use(pozycje)
  return (
    <>
      <Mapa pozycje={p} />
      {p === null && <p role="alert" className="mt-3 text-center text-[12.5px] text-deck-danger">Nie udało się zebrać spraw - mapa pokazuje same moduły.</p>}
    </>
  )
}

/** Moduły jako planety, otwarte sprawy jako księżyce. `null` - spraw jeszcze (albo wcale) nie ma. */
export function Mapa({ pozycje }: { pozycje: PozycjaNaDzis[] | null }) {
  const router = useRouter()
  const niebo = useRef<HTMLDivElement>(null)
  const [cel, setCel] = useState<string | null>(null)
  const system = pozycje?.filter((p) => p.obszar === 'system') ?? []

  function lec(e: React.MouseEvent<HTMLAnchorElement>, link: string) {
    // Nowa karta i ograniczony ruch - zwykły link.
    if (e.ctrlKey || e.metaKey || e.shiftKey || ograniczonyRuch() || !niebo.current) return
    e.preventDefault()
    const n = niebo.current.getBoundingClientRect()
    const p = e.currentTarget.getBoundingClientRect()
    niebo.current.style.transformOrigin = `${p.left + p.width / 2 - n.left}px ${p.top + p.height / 2 - n.top}px`
    setCel(link)
    setTimeout(() => router.push(link), LOT_MS)
  }

  return (
    <div className="mapa-okno">
      <div ref={niebo} className={`mapa ${cel ? 'mapa-lot' : ''}`} style={{ '--lot': `${LOT_MS}ms` } as React.CSSProperties}>
        <div className="mapa-gwiazdy" aria-hidden="true" />
        {(['mapa-linie-szerokie', 'mapa-linie-telefon'] as const).map((k, telefon) => (
          <svg key={k} className={`mapa-linie ${k}`} aria-hidden="true">
            {PLANETY.map((p) => (
              <line
                key={p.obszar}
                x1={`${telefon ? SRODEK.tx : SRODEK.x}%`} y1={`${telefon ? SRODEK.ty : SRODEK.y}%`}
                x2={`${telefon ? p.tx : p.x}%`} y2={`${telefon ? p.ty : p.y}%`}
              />
            ))}
          </svg>
        ))}

        <Link href="/" className="mapa-miejsce mapa-slonce" style={zmienne(SRODEK)} aria-label={system.length ? opis('Kokpit, system', system) : 'Kokpit'}>
          <span className={system.length ? 'text-deck-danger' : ''}>DECK</span>
        </Link>

        {PLANETY.map((p) => {
          const sprawy = pozycje?.filter((s) => s.obszar === p.obszar) ?? null
          return (
            <Link
              key={p.obszar}
              href={p.link}
              onClick={(e) => lec(e, p.link)}
              className="mapa-miejsce mapa-planeta"
              style={zmienne(p)}
              data-pilne={sprawy?.some((s) => s.pilnosc === 'pilne') || undefined}
              aria-label={opis(OBSZARY[p.obszar], sprawy)}
            >
              {POZIOMY.map((poziom) => {
                const tu = sprawy?.filter((s) => s.pilnosc === poziom) ?? []
                if (!tu.length) return null
                const o = ORBITY[poziom]
                return (
                  <span
                    key={poziom}
                    aria-hidden="true"
                    className="mapa-orbita"
                    style={{ width: o.promien * 2, height: o.promien * 2, borderColor: o.linia, animationDuration: `${o.obrot}s` }}
                  >
                    {tu.slice(0, MAKS_KSIEZYCOW).map((s, i, t) => (
                      <i
                        key={s.id}
                        data-testid="ksiezyc"
                        style={{ background: o.kolor, color: o.kolor, transform: `rotate(${(360 * i) / t.length}deg) translateX(${o.promien}px)` }}
                      />
                    ))}
                  </span>
                )
              })}
              <span className="mapa-tarcza" style={{ '--planeta': `url(/mapa/${p.obszar}.webp)` } as React.CSSProperties}><b>{sprawy ? sprawy.length : ''}</b></span>
              <span className="mapa-nazwa">{OBSZARY[p.obszar]}</span>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
