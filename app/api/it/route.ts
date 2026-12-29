import { NextResponse, type NextRequest } from 'next/server'
import { tylkoWlasciciel } from '@/lib/asystent/tylkoWlasciciel'
import { naKarte, zapiszKarte } from '@/lib/it/karty'

export const runtime = 'nodejs'

/** Nazwa repozytorium GitHuba. Bez `__...__`: takich kluczy Firestore nie przyjmuje. */
const NAZWA = /^(?!__)[A-Za-z0-9._-]{1,100}$/

/** Karta projektu: opiekun, zastępca, data przeglądu. */
export async function PUT(req: NextRequest) {
  const { odmowa } = await tylkoWlasciciel(req, 'Zespół IT jest tylko dla właściciela')
  if (odmowa) return odmowa
  const body = (await req.json().catch(() => null)) as { repo?: unknown; karta?: unknown } | null
  const karta = naKarte(body?.karta)
  if (typeof body?.repo !== 'string' || !NAZWA.test(body.repo) || !karta) {
    return NextResponse.json({ error: 'Sprawdź datę przeglądu i linki (mają zaczynać się od https://)' }, { status: 400 })
  }
  await zapiszKarte(body.repo, karta)
  return NextResponse.json({ ok: true })
}
