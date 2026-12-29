import { NextResponse, type NextRequest } from 'next/server'
import { tylkoWlasciciel } from '@/lib/asystent/tylkoWlasciciel'
import { usunZgloszenie } from '@/lib/it/zespolDane'

export const runtime = 'nodejs'

/** Zamyka zgłoszenie z formularza - razem z kontaktem osoby zgłaszającej. */
export async function DELETE(req: NextRequest) {
  const { odmowa } = await tylkoWlasciciel(req, 'Zgłoszenia zamyka tylko właściciel')
  if (odmowa) return odmowa
  const id = req.nextUrl.searchParams.get('id') ?? ''
  if (!/^[A-Za-z0-9]{10,40}$/.test(id)) return NextResponse.json({ error: 'Nie ma takiego zgłoszenia' }, { status: 400 })
  await usunZgloszenie(id)
  return NextResponse.json({ ok: true })
}
