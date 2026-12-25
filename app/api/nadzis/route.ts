import { NextResponse, type NextRequest } from 'next/server'
import { zapiszDecyzje } from '@/lib/nadzis/dane'
import { sprawdzDecyzje } from '@/lib/nadzis/decyzje'
import { blad, cialo, trasa } from '@/lib/nadzis/http'

export const runtime = 'nodejs'

/** „Zrobione”, „odłóż” o `dni` albo „cofnij” na liście „Na dziś”. */
export function POST(req: NextRequest) {
  return trasa(req, async () => {
    const d = sprawdzDecyzje(await cialo(req))
    if (!d) return blad('Nieprawidłowa decyzja', 400)
    await zapiszDecyzje(d.id, d.akcja, d.dni, Date.now())
    return NextResponse.json({ ok: true })
  })
}
