import { NextResponse, type NextRequest } from 'next/server'
import { gasList, gasListSwieza, gasWrite, GasError, odswiezAnalytics } from '@/lib/gas/client'
import { ktoPyta } from '@/lib/auth/guard'
import { FUNKCJE, bladNaboru } from '@/lib/nabory/nabory'
import type { Nabor } from '@/types'

const POLA = ['funkcja', 'projekt', 'obszar', 'rok', 'terminy', 'status'] as const
const MAKS_ZNAKOW = 400

const zle = (error: string, status = 400) => NextResponse.json({ error }, { status })
const blad = (e: unknown) => zle((e as Error).message, e instanceof GasError ? e.kod : 500)

async function odmowa(req: NextRequest) {
  const pytajacy = await ktoPyta(req)
  if (!pytajacy) return zle('Wymagane logowanie', 401)
  return pytajacy.rola === 'owner' ? null : zle('Brak uprawnień do zapisu', 403)
}

/** Tylko znane pola, przycięte; `null` - coś nie jest tekstem. */
function wybierz(body: unknown): Partial<Pick<Nabor, (typeof POLA)[number]>> | null {
  if (!body || typeof body !== 'object') return null
  const wynik: Record<string, string> = {}
  for (const p of POLA) {
    const v = (body as Record<string, unknown>)[p]
    if (v === undefined) continue
    if (typeof v !== 'string' || v.length > MAKS_ZNAKOW) return null
    wynik[p] = v.trim()
  }
  return wynik
}

/** Pole, którego dana funkcja nie używa, zostaje puste - inaczej mieszałoby w zestawieniu obszarów. */
function uporzadkuj<T extends Omit<Nabor, 'id' | 'created_at'>>(n: T): T {
  const f = FUNKCJE[n.funkcja]
  return { ...n, projekt: f.projekt ? n.projekt : '', obszar: f.obszar ? n.obszar : '' }
}

export async function GET(req: NextRequest) {
  if (!(await ktoPyta(req))) return zle('Wymagane logowanie', 401)
  try {
    return NextResponse.json(await gasList('nabory'))
  } catch (e) {
    return blad(e)
  }
}

export async function POST(req: NextRequest) {
  const nie = await odmowa(req)
  if (nie) return nie
  const pola = wybierz(await req.json().catch(() => null))
  if (!pola) return zle('Nieprawidłowe dane naboru')
  const nowy = { projekt: '', obszar: '', rok: '', terminy: '', status: 'trwa', ...pola } as Omit<Nabor, 'id' | 'created_at'>
  const powod = bladNaboru(nowy)
  if (powod) return zle(powod)
  try {
    const [wiersz] = await gasWrite('nabory', 'insert', [{ ...uporzadkuj(nowy) }])
    odswiezAnalytics()
    return NextResponse.json(wiersz, { status: 201 })
  } catch (e) {
    return blad(e)
  }
}

export async function PATCH(req: NextRequest) {
  const nie = await odmowa(req)
  if (nie) return nie
  const body = await req.json().catch(() => null)
  const zmiany = wybierz(body)
  if (!zmiany || typeof body.id !== 'string' || !body.id) return zle('Nieprawidłowe dane naboru')
  try {
    // Sprawdzamy cały nabór po zmianie, a nie samą zmianę - i na świeżych danych.
    const byl = (await gasListSwieza('nabory')).find((n) => n.id === body.id)
    if (!byl) return zle('Nie ma już takiego naboru', 404)
    const powod = bladNaboru({ ...byl, ...zmiany })
    if (powod) return zle(powod)
    const [wiersz] = await gasWrite('nabory', 'update', [{ id: byl.id, ...zmiany }])
    odswiezAnalytics()
    return NextResponse.json(wiersz)
  } catch (e) {
    return blad(e)
  }
}
