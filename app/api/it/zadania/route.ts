import { randomUUID } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { tylkoWlasciciel } from '@/lib/asystent/tylkoWlasciciel'
import { MAKS_ZADAN, naZadanie } from '@/lib/it/zadania'
import { usunZadanie, zapiszZadanie } from '@/lib/it/zespolDane'

export const runtime = 'nodejs'

const ID = /^[0-9a-f-]{36}$/
const ODMOWA = 'Tablica zadań jest tylko dla właściciela'

export async function PUT(req: NextRequest) {
  const { odmowa } = await tylkoWlasciciel(req, ODMOWA)
  if (odmowa) return odmowa
  const body = (await req.json().catch(() => null)) as { id?: unknown } | null
  const z = naZadanie(body)
  const id = body?.id ?? randomUUID()
  if (!z || typeof id !== 'string' || !ID.test(id)) {
    return NextResponse.json({ error: 'Podaj nazwę zadania, a link zacznij od https://' }, { status: 400 })
  }
  if (!(await zapiszZadanie({ id, ...z, zmiana: Date.now() }))) {
    return NextResponse.json({ error: `Na tablicy jest już ${MAKS_ZADAN} zadań - usuń te, które nie są potrzebne` }, { status: 409 })
  }
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: NextRequest) {
  const { odmowa } = await tylkoWlasciciel(req, ODMOWA)
  if (odmowa) return odmowa
  const id = req.nextUrl.searchParams.get('id') ?? ''
  if (!ID.test(id)) return NextResponse.json({ error: 'Nie ma takiego zadania' }, { status: 400 })
  await usunZadanie(id)
  return NextResponse.json({ ok: true })
}
