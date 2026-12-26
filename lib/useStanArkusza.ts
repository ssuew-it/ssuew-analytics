'use client'
import { useCallback, useMemo } from 'react'
import { json, wywolaj } from '@/lib/asystent/klient'
import type { StanArkusza } from '@/lib/import/plan'
import type { WierszImportu } from '@/lib/import/typy'
import type { WynikImportu } from '@/lib/import/zapis'
import { useAnalyticsData } from '@/lib/useAnalyticsData'
import { useCzlonkowie } from '@/lib/useCzlonkowie'
import { useProjekty } from '@/lib/useProjekty'

/**
 * Prawdziwa zawartość arkusza do porównań. Danych przykładowych tu nie ma:
 * na ich tle pusty arkusz wyglądałby na uzupełniony.
 */
export function useStanArkusza() {
  const a = useAnalyticsData()
  const p = useProjekty()
  const c = useCzlonkowie()
  const { rekrutacje, kohorty, kpiMetrics, zrodla } = a
  const { projekty } = p
  const { czlonkowie, usingDemo } = c

  const stan = useMemo<StanArkusza>(() => ({
    rekrutacje: zrodla.rekrutacje === 'live' ? rekrutacje : [],
    kohorty: zrodla.kohorty === 'live' ? kohorty : [],
    kpi: zrodla.kpi === 'live' ? kpiMetrics : [],
    projekty,
    czlonkowie: usingDemo ? [] : czlonkowie,
  }), [rekrutacje, kohorty, kpiMetrics, zrodla, projekty, czlonkowie, usingDemo])

  const [odswiezA, odswiezP, odswiezC] = [a.refresh, p.refresh, c.refresh]
  const zapisz = useCallback(async (wiersze: WierszImportu[]) => {
    const wynik = await wywolaj<WynikImportu>('/api/import', json('POST', { wiersze }))
    await Promise.all([odswiezA(), odswiezP(), odswiezC()])
    return wynik
  }, [odswiezA, odswiezP, odswiezC])

  return {
    stan,
    zapisz,
    laduje: a.loading || p.loading || c.loading,
    bledy: [...a.bledy, ...(p.blad ? [`Projekty: ${p.blad}`] : []), ...(c.blad ? [`Członkowie: ${c.blad}`] : [])],
  }
}
