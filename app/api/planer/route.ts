import { NextResponse, type NextRequest } from 'next/server'
import { ktoPyta } from '@/lib/auth/guard'
import { komentarzeSemestru, obrazPlanera, stanSesji } from '@/lib/planer/obraz'
import { dniWMiesiacu } from '@/lib/planer/daty'
import { naWydarzenie } from '@/lib/planer/mapowanie'
import type { Wydarzenie } from '@/lib/planer/typy'
import { sprawdzWydarzenie } from '@/lib/planer/walidacja'
import type { Pytajacy } from '@/lib/auth/guard'
import {
  komentarzeRef, obecnoscRef, propozycjeRef, wydarzeniaRef,
} from '@/lib/firebase/admin'

export const runtime = 'nodejs'

const MAX_KOMENTARZ = 2000

/** Oba trafiają do ścieżki Firestore - ukośnik w środku wskazałby inną kolekcję. */
const poprawnySemestr = (x: unknown): x is string => typeof x === 'string' && /^\d{4}[ZL]$/.test(x)
const poprawneId = (x: unknown): x is string => typeof x === 'string' && /^[^/]{1,200}$/.test(x) && !/^\.{1,2}$/.test(x)

const odmowa = (error: string, status: number) => NextResponse.json({ error }, { status })

/** Komunikat bazy zdradza nazwę projektu i nic nie mówi człowiekowi - zostaje w logach. */
function awaria(e: unknown) {
  console.error('[planer]', e)
  return odmowa('Planer chwilowo nie działa - spróbuj ponownie', 500)
}

async function znajdzWydarzenie(semestr: string, id: unknown): Promise<Wydarzenie | NextResponse> {
  if (!poprawneId(id)) return odmowa('Brak wydarzenia', 400)
  const dane = (await wydarzeniaRef(semestr).doc(id).get()).data()
  return dane ? naWydarzenie(id, dane) : odmowa('Tego wydarzenia już nie ma', 404)
}

function poprawnyDzien(w: Wydarzenie, dzien: unknown): dzien is number {
  return typeof dzien === 'number' && Number.isInteger(dzien) && dzien >= 1 && dzien <= dniWMiesiacu(w.rok, w.miesiac)
}

/**
 * Odczyt Planera dla osób wchodzących kodem: nie mają konta Firebase, więc
 * reguły Firestore ich nie wpuszczą. `zasob=sesja` to tani odczyt jednego
 * dokumentu - odpytujemy nim poza sesją, żeby zauważyć jej start.
 * `zasob=komentarze` to same rozmowy.
 */
export async function GET(req: NextRequest) {
  const kto = await ktoPyta(req)
  if (!kto) return NextResponse.json({ error: 'Wymagane logowanie' }, { status: 401 })

  const semestrId = req.nextUrl.searchParams.get('semestr')
  if (!poprawnySemestr(semestrId)) return odmowa('Brak semestru', 400)

  try {
    const zasob = req.nextUrl.searchParams.get('zasob')
    if (zasob === 'sesja') return NextResponse.json({ sesja: await stanSesji(semestrId) })
    if (zasob === 'komentarze') return NextResponse.json({ komentarze: await komentarzeSemestru(semestrId) })
    return NextResponse.json(await obrazPlanera(semestrId))
  } catch (e) {
    return awaria(e)
  }
}

/** Właściciel pisze zawsze; zarząd wyłącznie przy włączonej Sesji Operacyjnej. Rozstrzyga serwer. */
async function wolnoPisacWprost(kto: Pytajacy, semestrId: string): Promise<boolean> {
  return kto.rola === 'owner' || (await stanSesji(semestrId)).wlaczony
}

/**
 * Zapisy zarządu. Osoby na kodzie nie mają konta Firebase, a konto `board`
 * z hasłem celowo też pisze tędy - jedna ścieżka zapisu to jedno miejsce,
 * w którym weryfikuje się uprawnienia.
 */
export async function POST(req: NextRequest) {
  const kto = await ktoPyta(req)
  if (!kto) return NextResponse.json({ error: 'Wymagane logowanie' }, { status: 401 })

  const body = await req.json().catch(() => ({}))
  const { semestr, akcja } = body
  if (!poprawnySemestr(semestr) || typeof akcja !== 'string') {
    return NextResponse.json({ error: 'Brak semestru albo akcji' }, { status: 400 })
  }

  try {
    if (akcja === 'propozycja-przeniesienia') {
      const w = await znajdzWydarzenie(semestr, body.wydarzenieId)
      if (w instanceof NextResponse) return w
      if (!poprawnyDzien(w, body.naDzien)) return odmowa('Niepoprawny dzień miesiąca', 400)
      await propozycjeRef(semestr).add({
        rodzaj: 'przeniesienie',
        autor: kto.email,
        utworzone: Date.now(),
        wydarzenieId: w.id,
        zDnia: w.dzien,
        naDzien: body.naDzien,
        tytulWydarzenia: w.tytul,
      })
      return NextResponse.json({ ok: true }, { status: 201 })
    }

    if (akcja === 'propozycja-nowego') {
      const s = sprawdzWydarzenie(body.wydarzenie)
      if (!s.ok) return NextResponse.json({ error: s.blad }, { status: 400 })
      await propozycjeRef(semestr).add({
        rodzaj: 'nowe',
        autor: kto.email,
        utworzone: Date.now(),
        wydarzenie: s.wydarzenie,
      })
      return NextResponse.json({ ok: true }, { status: 201 })
    }

    if (akcja === 'dodaj' || akcja === 'zmien') {
      if (!(await wolnoPisacWprost(kto, semestr))) {
        return NextResponse.json({ error: 'Sesja Operacyjna nie jest włączona' }, { status: 403 })
      }
      const s = sprawdzWydarzenie(body.wydarzenie)
      if (!s.ok) return NextResponse.json({ error: s.blad }, { status: 400 })

      if (akcja === 'dodaj') {
        await wydarzeniaRef(semestr).add({ ...s.wydarzenie, zmienione: Date.now() })
        return NextResponse.json({ ok: true }, { status: 201 })
      }
      const w = await znajdzWydarzenie(semestr, body.wydarzenieId)
      if (w instanceof NextResponse) return w
      await wydarzeniaRef(semestr).doc(w.id).update({ ...s.wydarzenie, zmienione: Date.now() })
      return NextResponse.json({ ok: true })
    }

    if (akcja === 'przenies') {
      // Właściciel pisze zawsze; zarząd tylko przy włączonej Sesji Operacyjnej.
      const wolno = await wolnoPisacWprost(kto, semestr)
      if (!wolno) {
        return NextResponse.json({ error: 'Sesja Operacyjna nie jest włączona' }, { status: 403 })
      }
      const w = await znajdzWydarzenie(semestr, body.wydarzenieId)
      if (w instanceof NextResponse) return w
      if (!poprawnyDzien(w, body.naDzien)) return odmowa('Niepoprawny dzień miesiąca', 400)
      await wydarzeniaRef(semestr).doc(w.id).update({
        dzien: body.naDzien,
        zmienione: Date.now(),
      })
      return NextResponse.json({ ok: true })
    }

    if (akcja === 'komentarz') {
      const tresc = typeof body.tresc === 'string' ? body.tresc.trim() : ''
      if (!tresc) return odmowa('Pusty komentarz', 400)
      if (tresc.length > MAX_KOMENTARZ) return odmowa(`Komentarz jest za długi (do ${MAX_KOMENTARZ} znaków)`, 400)
      const w = await znajdzWydarzenie(semestr, body.wydarzenieId)
      if (w instanceof NextResponse) return w
      await komentarzeRef(semestr).add({
        wydarzenieId: w.id,
        tresc,
        autor: kto.email,
        utworzone: Date.now(),
      })
      return NextResponse.json({ ok: true }, { status: 201 })
    }

    if (akcja === 'obecnosc') {
      // `uid` i `kto` biorą się WYŁĄCZNIE z biletu. Wzięte z treści żądania
      // pozwoliłyby podszyć się pod dowolną osobę w pasku obecności.
      await obecnoscRef(semestr).doc(kto.uid).set({
        kto: kto.email,
        ostatniZnak: Date.now(),
        patrzyNa: typeof body.patrzyNa === 'string' ? body.patrzyNa : null,
      })
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ error: 'Nieznana akcja' }, { status: 400 })
  } catch (e) {
    return awaria(e)
  }
}
