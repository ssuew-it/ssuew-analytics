import { NextResponse, after } from 'next/server'
import { sprawdzAlarm } from '@/lib/it/alarmDane'
import { czytajRepozytoria, itPodlaczone } from '@/lib/it/dane'
import { dopilnujOpisow } from '@/lib/it/opisPrDane'
import { dopilnujPr } from '@/lib/it/prDane'
import { dopilnujSkrzynki } from '@/lib/skrzynka/synchronizacja'

export const runtime = 'nodejs'
export const maxDuration = 60

/**
 * Budzik dla strażnika, bez hasła. Niczego nie bierze od wołającego: awarie sam
 * czyta z GitHuba, więc obcy może najwyżej przyspieszyć sprawdzenie. Ten sam
 * budzik co kwadrans pilnuje synchronizacji Skrzynki i PR-ów Zespołu IT.
 */
export async function POST() {
  const wTle = () => {
    after(() => dopilnujSkrzynki().catch((e) => console.error('[skrzynka] budzik:', e)))
    if (!itPodlaczone()) return
    const teraz = Date.now()
    after(async () => {
      try {
        const repozytoria = await czytajRepozytoria()
        await dopilnujPr(repozytoria, teraz)
        await dopilnujOpisow(repozytoria)
      } catch (e) {
        console.error('[it] budzik:', e)
      }
    })
  }
  try {
    const stan = await sprawdzAlarm(Date.now())
    if (stan !== 'za-czesto') wTle()
    return NextResponse.json({ stan })
  } catch (e) {
    wTle()
    console.error('[alarm]:', e)
    return NextResponse.json({ error: 'Nie udało się sprawdzić awarii' }, { status: 502 })
  }
}
