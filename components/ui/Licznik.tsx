'use client'
import { useEffect, useState } from 'react'
import { ograniczonyRuch } from '@/lib/deck/rozbicie'
import { easeOutCubic, formatNumber } from '@/lib/format'

/** Liczy od zera - efekt wejścia na dużych planszach, gdzie obok nie ma innych liczb, które by myliło. */
export function Licznik({ wartosc, miejsca, ms = 1400 }: { wartosc: number; miejsca: number; ms?: number }) {
  // Zero także przy ograniczonym ruchu: serwer nie zna ustawienia, a różny tekst psuje hydrację.
  const [n, setN] = useState(0)
  useEffect(() => {
    if (ograniczonyRuch()) {
      setN(wartosc)
      return
    }
    const start = performance.now()
    let uchwyt = requestAnimationFrame(function krok(teraz) {
      const t = Math.min(1, Math.max(0, (teraz - start) / ms))
      setN(t < 1 ? wartosc * easeOutCubic(t) : wartosc)
      if (t < 1) uchwyt = requestAnimationFrame(krok)
    })
    return () => cancelAnimationFrame(uchwyt)
  }, [wartosc, ms])
  return (
    <>
      <span aria-hidden="true" className="tabular-nums">{formatNumber(n, miejsca)}</span>
      <span className="sr-only">{formatNumber(wartosc, miejsca)}</span>
    </>
  )
}
