import Link from 'next/link'
import type { Zadanie } from '@/lib/orbita/typy'
import { adresSprawy } from '@/lib/skrzynka/typy'

/** Skąd wzięło się zadanie. Mail otwiera się od razu na właściwej sprawie. */
export function ZrodloZadania({ zrodlo }: { zrodlo: Zadanie['zrodlo'] }) {
  if (!zrodlo) return null
  if (zrodlo.typ === 'dziennik') return <>{' '}<span className="text-deck-muted">(z Dziennika)</span></>
  return <>{' '}<Link href={adresSprawy(zrodlo.sprawaId)} className="text-deck-accent underline-offset-2 hover:underline">otwórz maila</Link></>
}
