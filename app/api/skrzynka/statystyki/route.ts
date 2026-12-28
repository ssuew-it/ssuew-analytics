import { NextResponse, type NextRequest } from 'next/server'
import { ktoPyta } from '@/lib/auth/guard'
import { sprawyDoLiczb } from '@/lib/skrzynka/dane'
import { okresStatystyk, poczatekOkresu } from '@/lib/skrzynka/okresStatystyk'
import { csvStatystyk, policzStatystyki } from '@/lib/skrzynka/statystyki'
import { ETYKIETY_KATEGORII } from '@/lib/skrzynka/widok'

export const runtime = 'nodejs'

/** Liczby skrzynki do Excela. Także dla zarządu: nie ma w nich tematów, adresów ani nazwisk. */
export async function GET(req: NextRequest) {
  if (!(await ktoPyta(req))) return NextResponse.json({ error: 'Brak dostępu' }, { status: 401 })
  const dni = okresStatystyk(req.nextUrl.searchParams.get('dni'))
  const teraz = Date.now()
  const od = poczatekOkresu(dni, teraz)
  try {
    const csv = csvStatystyk(policzStatystyki(await sprawyDoLiczb(od), od, teraz), ETYKIETY_KATEGORII)
    // Znacznik BOM - bez niego Excel psuje polskie litery.
    return new NextResponse(`\uFEFF${csv}`, {
      headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="skrzynka-${dni}-dni.csv"`, 'cache-control': 'no-store' },
    })
  } catch (e) {
    console.error('[skrzynka] statystyki:', e)
    return NextResponse.json({ error: 'Nie udało się policzyć statystyk - spróbuj ponownie.' }, { status: 500 })
  }
}
