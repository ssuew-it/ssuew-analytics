import { NextResponse, type NextRequest } from 'next/server'
import { zapiszUstawieniaNaDzis } from '@/lib/nadzis/dane'
import { blad, cialo, trasa } from '@/lib/nadzis/http'
import { sprawdzUstawieniaNaDzis } from '@/lib/nadzis/ustawienia'

export const runtime = 'nodejs'

/** Poranny mail: włącznik i adres. */
export function PUT(req: NextRequest) {
  return trasa(req, async () => {
    const u = sprawdzUstawieniaNaDzis(await cialo(req))
    if (typeof u === 'string') return blad(u, 400)
    await zapiszUstawieniaNaDzis(u)
    return NextResponse.json(u)
  })
}
