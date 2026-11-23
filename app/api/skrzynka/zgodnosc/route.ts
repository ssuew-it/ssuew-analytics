import { NextResponse, type NextRequest } from 'next/server'
import { tylkoWlasciciel } from '@/lib/asystent/tylkoWlasciciel'
import { wszystkieSprawy } from '@/lib/skrzynka/dane'
import { zgodnosc } from '@/lib/skrzynka/klasyfikacja'
import { TYLKO_WLASCICIEL } from '@/lib/skrzynka/typy'

export const runtime = 'nodejs'

/** Spec Skrzynki 4 §8.5: kategorie systemu wobec ręcznych etykiet w Gmailu - przed włączeniem prawdziwych etykiet w E3. */
export async function GET(req: NextRequest) {
  const { odmowa } = await tylkoWlasciciel(req, TYLKO_WLASCICIEL)
  if (odmowa) return odmowa
  try {
    return NextResponse.json(zgodnosc(await wszystkieSprawy()))
  } catch (e) {
    console.error('[skrzynka] zgodność:', e)
    return NextResponse.json({ error: 'Nie udało się policzyć zgodności - spróbuj ponownie.' }, { status: 500 })
  }
}
