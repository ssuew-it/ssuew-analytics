import { NextResponse, type NextRequest } from 'next/server'
import { generujOdprawe } from '@/lib/asystent/dane'
import { komunikatBledu } from '@/lib/asystent/gemini'
import { obrazTeraz } from '@/lib/asystent/obraz'
import { tylkoWlasciciel } from '@/lib/asystent/tylkoWlasciciel'

export const runtime = 'nodejs'
/** Mocny model z zapasem i jedną poprawką liczb. */
export const maxDuration = 240

/** „Odśwież” w panelu odprawy - nowa odprawa od razu. Tylko właściciel. */
export async function POST(req: NextRequest) {
  const { kto, odmowa } = await tylkoWlasciciel(req)
  if (odmowa) return odmowa
  const teraz = new Date()
  try {
    return NextResponse.json(await generujOdprawe(await obrazTeraz(kto.rola, teraz), teraz.getTime()))
  } catch (e) {
    const { status, error } = komunikatBledu(e)
    return NextResponse.json({ error }, { status })
  }
}
