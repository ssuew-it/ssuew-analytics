import { NextResponse, type NextRequest } from 'next/server'
import { BladAsystenta, komunikatBledu as komunikatAsystenta } from '@/lib/asystent/gemini'
import { tylkoWlasciciel } from '@/lib/asystent/tylkoWlasciciel'
import { BladSkrzynki, komunikatBledu } from '@/lib/skrzynka/google'
import { utworzSzkicWGmailu } from '@/lib/skrzynka/szkicWGmailu'
import { TYLKO_WLASCICIEL } from '@/lib/skrzynka/typy'

export const runtime = 'nodejs'
export const maxDuration = 60

/** Szkic odpowiedzi w Gmailu dla jednej sprawy. Zaznaczone sprawy przeglądarka wysyła po kolei - każda ma swój czas. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { odmowa } = await tylkoWlasciciel(req, TYLKO_WLASCICIEL)
  if (odmowa) return odmowa
  try {
    const wynik = await utworzSzkicWGmailu((await params).id)
    return wynik ? NextResponse.json(wynik) : NextResponse.json({ error: 'Nie ma takiej sprawy' }, { status: 404 })
  } catch (e) {
    if (e instanceof BladSkrzynki && e.rodzaj === 'brak-watku') return NextResponse.json({ error: 'Tego wątku nie ma już w Gmailu.' }, { status: 404 })
    const { status, error } = e instanceof BladAsystenta ? komunikatAsystenta(e) : komunikatBledu(e)
    return NextResponse.json({ error }, { status })
  }
}
