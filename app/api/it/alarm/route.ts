import { NextResponse } from 'next/server'
import { sprawdzAlarm } from '@/lib/it/alarmDane'

export const runtime = 'nodejs'
export const maxDuration = 60

/**
 * Budzik dla strażnika, bez hasła. Niczego nie bierze od wołającego: awarie sam
 * czyta z GitHuba, więc obcy może najwyżej przyspieszyć sprawdzenie.
 */
export async function POST() {
  try {
    return NextResponse.json({ stan: await sprawdzAlarm(Date.now()) })
  } catch (e) {
    console.error('[alarm]:', e)
    return NextResponse.json({ error: 'Nie udało się sprawdzić awarii' }, { status: 502 })
  }
}
