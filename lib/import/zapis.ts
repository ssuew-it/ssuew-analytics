import { gasListSwieza, gasWrite, odswiezAnalytics, type Operacja } from '@/lib/gas/client'
import type { Tabela } from '@/lib/gas/schema'
import { zaplanuj, type PozycjaPlanu, type StanArkusza } from './plan'
import { NAZWY_ZBIOROW, ZBIORY, type WierszImportu, type ZbiorImportu } from './typy'

const TABELA: Record<ZbiorImportu, Tabela> = { rekrutacje: 'rekrutacje', kohorty: 'kohorty', kpi: 'kpi_punkty', projekty: 'projekty', czlonkowie: 'czlonkowie' }
/** Poprawki idą komórka po komórce, a skrypt ma 8 sekund na odpowiedź. */
const PARTIA = { insert: 100, update: 20 }

export interface WynikImportu {
  dodane: number
  poprawione: number
  bezZmian: number
  /** Zapis przerwany w połowie: co zawiodło. To, co przed nim, jest już w arkuszu. */
  przerwano: string | null
}

export class BladImportu extends Error {}

/** Zapisuje całość albo - przy błędzie w którymkolwiek wierszu - nic. */
export async function zapiszImport(wiersze: WierszImportu[]): Promise<WynikImportu> {
  const zbiory = ZBIORY.filter((z) => wiersze.some((w) => w.zbior === z))
  // Świeży odczyt, nie pamięć sprzed 5 minut: od niego zależy, co jest nowe.
  const odczyt = await Promise.all(zbiory.map((z) => gasListSwieza(TABELA[z])))
  const stan: StanArkusza = { rekrutacje: [], kohorty: [], kpi: [], projekty: [], czlonkowie: [], ...Object.fromEntries(zbiory.map((z, i) => [z, odczyt[i]])) }
  const plan = zaplanuj(wiersze, stan)
  const zle = plan.filter((p) => p.stan === 'blad')
  if (zle.length) throw new BladImportu(`Nic nie zapisano. ${zle.slice(0, 3).map((p) => p.blad).join('; ')}`)

  const wynik: WynikImportu = { dodane: 0, poprawione: 0, bezZmian: plan.filter((p) => p.stan === 'bez-zmian').length, przerwano: null }
  const partie = async (z: ZbiorImportu, op: Operacja & keyof typeof PARTIA, pozycje: PozycjaPlanu[]) => {
    for (let i = 0; i < pozycje.length; i += PARTIA[op]) {
      const partia = pozycje.slice(i, i + PARTIA[op])
      await gasWrite(TABELA[z], op, partia.map((p) => (op === 'insert' ? { ...domyslne(z), ...p.wiersz.pola } : { id: p.id, ...Object.fromEntries(p.zmiany.map((x) => [x.pole, x.na])) })))
      wynik[op === 'insert' ? 'dodane' : 'poprawione'] += partia.length
    }
  }
  try {
    for (const z of zbiory) {
      const moje = plan.filter((p) => p.wiersz.zbior === z)
      try {
        await partie(z, 'insert', moje.filter((p) => p.stan === 'nowy'))
        await partie(z, 'update', moje.filter((p) => p.stan === 'zmiana'))
      } catch (e) {
        console.error('[import]', z, e)
        wynik.przerwano = `${NAZWY_ZBIOROW[z]}: ${(e as Error).message}`
        break
      }
    }
  } finally {
    odswiezAnalytics()
  }
  return wynik
}

const domyslne = (z: ZbiorImportu) => (z === 'czlonkowie' ? { status: 'aktywny' } : {})
