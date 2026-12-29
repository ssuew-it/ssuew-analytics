import { NextResponse } from 'next/server'
import { czytajCentrum } from '@/lib/centrum/dane'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Publiczne: telewizor pyta co minutę. Odpowiedź trzyma sieć Vercela, więc wiele ekranów to jedno zapytanie. */
export async function GET() {
  try {
    return NextResponse.json(await czytajCentrum(Date.now()), { headers: { 'Cache-Control': 'public, s-maxage=50, stale-while-revalidate=30' } })
  } catch (e) {
    console.error('[centrum]:', e)
    return NextResponse.json({ error: 'GitHub nie odpowiedział' }, { status: 502 })
  }
}
