import { NextResponse, type NextRequest } from 'next/server'
import { dzisWarszawa } from '@/lib/czas'
import { zapiszCzystyDzien } from '@/lib/nadzis/dane'
import { trasa } from '@/lib/nadzis/http'
import { naIso } from '@/lib/planer/trwanie'

export const runtime = 'nodejs'

/** Lista „Na dziś” jest pusta - dolicza dzisiejszy dzień do serii i zwraca, który to dzień z rzędu. */
export function POST(req: NextRequest) {
  return trasa(req, async () => NextResponse.json({ ile: await zapiszCzystyDzien(naIso(dzisWarszawa(new Date()))) }))
}
