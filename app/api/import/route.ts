import { NextResponse, type NextRequest } from 'next/server'
import { ktoPyta } from '@/lib/auth/guard'
import { GasError } from '@/lib/gas/client'
import { zZadania } from '@/lib/import/plan'
import { MAKS_WIERSZY } from '@/lib/import/typy'
import { BladImportu, zapiszImport } from '@/lib/import/zapis'

const blad = (error: string, status: number) => NextResponse.json({ error }, { status })

/** Hurtowy zapis danych Analityki: wklejona tabela albo uzupełnione braki. */
export async function POST(req: NextRequest) {
  const kto = await ktoPyta(req)
  if (!kto) return blad('Wymagane logowanie', 401)
  if (kto.rola !== 'owner') return blad('Brak uprawnień do zapisu', 403)

  const wiersze = zZadania((await req.json().catch(() => null))?.wiersze)
  if (!wiersze?.length) return blad('Brak danych do zapisania', 400)
  if (wiersze.length > MAKS_WIERSZY) return blad(`Za dużo naraz - najwyżej ${MAKS_WIERSZY} wierszy`, 400)
  try {
    return NextResponse.json(await zapiszImport(wiersze))
  } catch (e) {
    if (e instanceof BladImportu) return blad(e.message, 400)
    if (e instanceof GasError) return blad(`Nic nie zapisano. ${e.message}`, e.kod)
    console.error('[import]', e)
    return blad('Zapis chwilowo niedostępny - spróbuj ponownie', 500)
  }
}
