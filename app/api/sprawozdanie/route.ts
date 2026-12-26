import { NextResponse, type NextRequest } from 'next/server'
import { tylkoWlasciciel } from '@/lib/asystent/tylkoWlasciciel'
import { sprawdzPoprawki } from '@/lib/sprawozdanie/poprawki'
import { zapiszPoprawki } from '@/lib/sprawozdanie/zrodla'

export const runtime = 'nodejs'

/** Poprawki naniesione na szkic - zastępują poprzednie dla tego okresu. */
export async function PUT(req: NextRequest) {
  const { odmowa } = await tylkoWlasciciel(req, 'Sprawozdanie jest tylko dla właściciela')
  if (odmowa) return odmowa
  const p = sprawdzPoprawki(await req.json().catch(() => null))
  if (!p) return NextResponse.json({ error: 'Nieprawidłowe dane sprawozdania' }, { status: 400 })
  try {
    await zapiszPoprawki(p.zakres, p.sekcje, Date.now())
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[sprawozdanie] zapis:', e)
    return NextResponse.json({ error: 'Nie udało się zapisać - spróbuj ponownie' }, { status: 500 })
  }
}
