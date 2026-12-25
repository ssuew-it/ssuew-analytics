import { NextResponse, type NextRequest } from 'next/server'
import { tylkoWlasciciel } from '@/lib/asystent/tylkoWlasciciel'
import { BladSkrzynki, komunikatBledu } from '@/lib/skrzynka/google'

export const TYLKO_WLASCICIEL_NA_DZIS = 'Powiadomienia są tylko dla właściciela'

export const blad = (error: string, status: number) => NextResponse.json({ error }, { status })
export const cialo = (req: NextRequest) => req.json().catch(() => null)

/** Wspólna obsługa tras „Na dziś”: tylko właściciel, błędy Gmaila słowami, reszta 500 bez szczegółów. */
export async function trasa(req: NextRequest, f: () => Promise<NextResponse>): Promise<NextResponse> {
  const { odmowa } = await tylkoWlasciciel(req, TYLKO_WLASCICIEL_NA_DZIS)
  if (odmowa) return odmowa
  try {
    return await f()
  } catch (e) {
    console.error('[na dziś]', e)
    if (e instanceof BladSkrzynki) {
      const k = komunikatBledu(e)
      return blad(k.error, k.status)
    }
    return blad('Powiadomienia chwilowo niedostępne - spróbuj ponownie', 500)
  }
}
