import { NextResponse, type NextRequest } from 'next/server'
import { gasList, gasWrite, GasError, odswiezAnalytics } from '@/lib/gas/client'
import { ktoPyta } from '@/lib/auth/guard'
import { naEdycje, ZLA_EDYCJA } from '@/lib/import/komorki'

function blad(e: unknown) {
  return NextResponse.json({ error: (e as Error).message }, { status: e instanceof GasError ? e.kod : 500 })
}

export async function GET(req: NextRequest) {
  // Proxy wpuszcza każdego z ciasteczkiem, także wygasłym - tu sprawdzamy token.
  if (!(await ktoPyta(req))) return NextResponse.json({ error: 'Wymagane logowanie' }, { status: 401 })
  try {
    return NextResponse.json(await gasList('rekrutacje'))
  } catch (e) {
    return blad(e)
  }
}

export async function POST(req: NextRequest) {
  const pytajacy = await ktoPyta(req)
  if (!pytajacy) return NextResponse.json({ error: 'Wymagane logowanie' }, { status: 401 })
  if (pytajacy.rola !== 'owner') return NextResponse.json({ error: 'Brak uprawnień do zapisu' }, { status: 403 })

  const { edycja, zgloszenia, przyjeci } = await req.json()
  if (!edycja || zgloszenia == null || przyjeci == null) {
    return NextResponse.json({ error: 'Brakujące pola' }, { status: 400 })
  }

  // „J27” obok „J'27” byłyby dwiema różnymi rekrutacjami.
  const e = naEdycje(String(edycja))
  if (!e) return NextResponse.json({ error: ZLA_EDYCJA }, { status: 400 })

  try {
    const [wiersz] = await gasWrite('rekrutacje', 'upsert', [{ ...e, zgloszenia, przyjeci }])
    odswiezAnalytics()
    return NextResponse.json(wiersz, { status: 201 })
  } catch (e) {
    return blad(e)
  }
}
