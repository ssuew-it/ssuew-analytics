import { NextResponse, type NextRequest } from 'next/server'
import { ktoPyta } from '@/lib/auth/guard'
import { indeksPalety } from '@/lib/paleta/indeks'

export const runtime = 'nodejs'

/** Treść dla Ctrl+K. Zakres zależy od roli - patrz `indeksPalety`. */
export async function GET(req: NextRequest) {
  const kto = await ktoPyta(req)
  if (!kto) return NextResponse.json({ error: 'Wymagane logowanie' }, { status: 401 })
  return NextResponse.json(await indeksPalety(kto.rola, new Date()))
}
