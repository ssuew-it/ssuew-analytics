import { NextResponse, type NextRequest } from 'next/server'
import { dodajUrzadzenie, usunUrzadzenie } from '@/lib/nadzis/dane'
import { blad, cialo, trasa } from '@/lib/nadzis/http'
import { sprawdzSubskrypcje } from '@/lib/nadzis/ustawienia'

export const runtime = 'nodejs'

/** Zapisuje urządzenie po zgodzie na powiadomienia. Ponowna zgoda nadpisuje ten sam wpis. */
export function POST(req: NextRequest) {
  return trasa(req, async () => {
    const d = (await cialo(req)) as { nazwa?: unknown; subskrypcja?: unknown } | null
    const s = sprawdzSubskrypcje(d?.subskrypcja)
    if (!s) return blad('Przeglądarka oddała nieprawidłową zgodę - spróbuj ponownie', 400)
    const nazwa = typeof d?.nazwa === 'string' && d.nazwa.trim() ? d.nazwa.trim().slice(0, 40) : 'Urządzenie'
    const teraz = Date.now()
    return NextResponse.json({ id: await dodajUrzadzenie(nazwa, s, teraz), nazwa, dodane: teraz }, { status: 201 })
  })
}

export function DELETE(req: NextRequest) {
  return trasa(req, async () => {
    const id = ((await cialo(req)) as { id?: unknown } | null)?.id
    if (typeof id !== 'string' || !/^[0-9a-f]{40}$/.test(id)) return blad('Nieznane urządzenie', 400)
    await usunUrzadzenie(id)
    return NextResponse.json({ ok: true })
  })
}
