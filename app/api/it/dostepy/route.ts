import { randomUUID } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { tylkoWlasciciel } from '@/lib/asystent/tylkoWlasciciel'
import { naDostep } from '@/lib/it/dostepy'
import { usunDostep, zapiszDostep } from '@/lib/it/zespolDane'

export const runtime = 'nodejs'

const ID = /^[0-9a-f-]{36}$/
const ODMOWA = 'Rejestr dostępów jest tylko dla właściciela'

export async function PUT(req: NextRequest) {
  const { odmowa } = await tylkoWlasciciel(req, ODMOWA)
  if (odmowa) return odmowa
  const body = (await req.json().catch(() => null)) as { id?: unknown } | null
  const d = naDostep(body)
  const id = body?.id ?? randomUUID()
  if (!d || typeof id !== 'string' || !ID.test(id)) {
    return NextResponse.json({ error: 'Podaj nazwę, a link zacznij od https://' }, { status: 400 })
  }
  await zapiszDostep({ id, ...d })
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: NextRequest) {
  const { odmowa } = await tylkoWlasciciel(req, ODMOWA)
  if (odmowa) return odmowa
  const id = req.nextUrl.searchParams.get('id') ?? ''
  if (!ID.test(id)) return NextResponse.json({ error: 'Nie ma takiego wpisu' }, { status: 400 })
  await usunDostep(id)
  return NextResponse.json({ ok: true })
}
