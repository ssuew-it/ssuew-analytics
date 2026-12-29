import { NextResponse, type NextRequest } from 'next/server'
import { tylkoWlasciciel } from '@/lib/asystent/tylkoWlasciciel'
import { naAdresy, zapiszAdresyOdprawy } from '@/lib/it/zespolDane'

export const runtime = 'nodejs'

/** Kto dostaje poniedziałkową odprawę. Pusta lista ją wyłącza. */
export async function PUT(req: NextRequest) {
  const { odmowa } = await tylkoWlasciciel(req, 'Odprawę ustawia tylko właściciel')
  if (odmowa) return odmowa
  const body = (await req.json().catch(() => null)) as { adresy?: unknown } | null
  const adresy = naAdresy(body?.adresy)
  if (!adresy) return NextResponse.json({ error: 'Któryś adres jest niepoprawny (najwyżej 20 adresów)' }, { status: 400 })
  await zapiszAdresyOdprawy(adresy)
  return NextResponse.json({ ok: true })
}
