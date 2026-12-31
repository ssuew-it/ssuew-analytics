'use client'
import { useCallback, useEffect, useState } from 'react'
import { fetchZSesja } from '@/lib/auth/odnow'
import { bladOdpowiedzi } from '@/lib/bladOdpowiedzi'
import type { Nabor } from '@/types'

export type NowyNabor = Pick<Nabor, 'funkcja' | 'projekt' | 'obszar' | 'rok' | 'terminy'>
export type ZmianaNaboru = Partial<Pick<Nabor, 'terminy' | 'status'>>

async function wyslij(metoda: 'POST' | 'PATCH', tresc: object): Promise<Nabor> {
  const res = await fetchZSesja('/api/nabory', { method: metoda, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(tresc) })
  if (!res.ok) throw await bladOdpowiedzi(res)
  return res.json()
}

export function useNabory() {
  const [nabory, setNabory] = useState<Nabor[]>([])
  const [loading, setLoading] = useState(true)
  const [blad, setBlad] = useState<string | null>(null)

  useEffect(() => {
    let aktywny = true
    fetchZSesja('/api/nabory')
      .then(async (res) => {
        if (!res.ok) throw await bladOdpowiedzi(res)
        const dane = await res.json()
        if (aktywny) setNabory(Array.isArray(dane) ? dane : [])
      })
      .catch((e) => { if (aktywny) setBlad(e instanceof Error ? e.message : 'Nie udało się pobrać naborów') })
      .finally(() => { if (aktywny) setLoading(false) })
    return () => { aktywny = false }
  }, [])

  // Zapisany wiersz wraca z arkusza, więc nie trzeba czytać całej zakładki od nowa.
  const dodaj = useCallback(async (n: NowyNabor) => {
    const wiersz = await wyslij('POST', n)
    setNabory((l) => [...l, wiersz])
  }, [])
  const zmien = useCallback(async (id: string, z: ZmianaNaboru) => {
    const wiersz = await wyslij('PATCH', { id, ...z })
    setNabory((l) => l.map((n) => (n.id === id ? wiersz : n)))
  }, [])

  return { nabory, loading, blad, dodaj, zmien }
}
