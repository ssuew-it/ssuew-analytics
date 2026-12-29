import { NextResponse, after } from 'next/server'
import { sprawdzAlarm } from '@/lib/it/alarmDane'
import { dopilnujSkrzynki } from '@/lib/skrzynka/synchronizacja'

export const runtime = 'nodejs'
export const maxDuration = 60

/**
 * Budzik dla strażnika, bez hasła. Niczego nie bierze od wołającego: awarie sam
 * czyta z GitHuba, więc obcy może najwyżej przyspieszyć sprawdzenie. Ten sam
 * budzik co kwadrans pilnuje synchronizacji Skrzynki.
 */
export async function POST() {
  const skrzynka = () => after(() => dopilnujSkrzynki().catch((e) => console.error('[skrzynka] budzik:', e)))
  try {
    const stan = await sprawdzAlarm(Date.now())
    if (stan !== 'za-czesto') skrzynka()
    return NextResponse.json({ stan })
  } catch (e) {
    skrzynka()
    console.error('[alarm]:', e)
    return NextResponse.json({ error: 'Nie udało się sprawdzić awarii' }, { status: 502 })
  }
}
