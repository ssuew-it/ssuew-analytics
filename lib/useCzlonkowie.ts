'use client'
import { useState, useEffect, useCallback } from 'react'
import type { Czlonek } from '@/types'
import type { ZmianaOsoby } from '@/lib/retencja/nowySemestr'
import { fetchZSesja } from '@/lib/auth/odnow'
import { bladOdpowiedzi } from '@/lib/bladOdpowiedzi'

type Stan = { czlonkowie: Czlonek[]; usingDemo: boolean; loading: boolean; blad: string | null }

async function pobierzCzlonkow(): Promise<Omit<Stan, 'loading'>> {
  try {
    const res = await fetchZSesja('/api/czlonkowie')
    // Podłączony arkusz + pusta zakładka = pusta siatka (dodajesz prawdziwych
    // członków), a NIE zaślepione demo. Demo pokazujemy tylko wtedy, gdy arkusza
    // w ogóle nie ma - a to trasa mówi wprost, bo przeglądarka nie widzi GAS_URL.
    // Sam kod 503 nie wystarcza: tak samo odpowiada chwilowo zajęty arkusz.
    if (!res.ok) {
      const tresc = await res.clone().json().catch(() => null)
      if (tresc?.brakArkusza === true) return { czlonkowie: DEMO_CZLONKOWIE, usingDemo: true, blad: null }
      throw await bladOdpowiedzi(res)
    }
    const data = await res.json()
    return { czlonkowie: Array.isArray(data) ? data : [], usingDemo: false, blad: null }
  } catch (e) {
    return { czlonkowie: [], usingDemo: false, blad: e instanceof Error ? e.message : 'Nie udało się pobrać członków' }
  }
}

export function useCzlonkowie() {
  const [stan, setStan] = useState<Stan>({ czlonkowie: [], usingDemo: false, loading: true, blad: null })
  const { czlonkowie, usingDemo, loading, blad } = stan

  const fetchAll = useCallback(async () => {
    setStan({ ...(await pobierzCzlonkow()), loading: false })
  }, [])

  useEffect(() => {
    let aktywny = true
    pobierzCzlonkow().then((nowe) => {
      if (aktywny) setStan({ ...nowe, loading: false })
    })
    return () => { aktywny = false }
  }, [])

  const addCzlonek = async (payload: Omit<Czlonek, 'id' | 'created_at'>) => {
    const res = await fetchZSesja('/api/czlonkowie', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!res.ok) throw await bladOdpowiedzi(res)
    await fetchAll()
  }

  // Autosave pojedynczej zmiany (status/aktywność) - bez pełnego refetchu (płynność edycji).
  const updateCzlonek = async (id: string, patch: Partial<Pick<Czlonek, 'status' | 'aktywnosc' | 'imie_nazwisko'>>) => {
    const res = await fetchZSesja('/api/czlonkowie', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...patch }),
    })
    if (!res.ok) throw await bladOdpowiedzi(res)
  }

  /** Zmiany wielu osób naraz. Listę pobieramy także po błędzie - część mogła się już zapisać. */
  const updateCzlonkowie = async (zmiany: ZmianaOsoby[]) => {
    const res = await fetchZSesja('/api/czlonkowie', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(zmiany),
    })
    const problem = res.ok ? null : await bladOdpowiedzi(res)
    await fetchAll()
    if (problem) throw problem
  }

  return { czlonkowie, loading, usingDemo, blad, addCzlonek, updateCzlonek, updateCzlonkowie, refresh: fetchAll }
}

// Dane demo - ZAŚLEPIONE (bez prawdziwych nazwisk). Realne nazwiska tylko w Supabase.
// aktywnosc: stan per semestr (0=nieaktywny, 1=aktywny, 2=wspierający).
export const DEMO_CZLONKOWIE: Czlonek[] = [
  // Kohorta J'24 - semestry W'25, J'25, W'26, J'26, W'27
  { id: 'd1', kohorta_edycja: "J'24", imie_nazwisko: 'Członek A1', status: 'aktywny', aktywnosc: [1, 1, 1, 1, 0], created_at: '' },
  { id: 'd2', kohorta_edycja: "J'24", imie_nazwisko: 'Członek A2', status: 'wspierający', aktywnosc: [1, 1, 2, 0, 0], created_at: '' },
  { id: 'd3', kohorta_edycja: "J'24", imie_nazwisko: 'Członek A3', status: 'alumn', aktywnosc: [1, 1, 1, 2, 0], created_at: '' },
  { id: 'd4', kohorta_edycja: "J'24", imie_nazwisko: 'Członek A4', status: 'zawieszone', aktywnosc: [1, 1, 0, 0, 0], created_at: '' },
  { id: 'd5', kohorta_edycja: "J'24", imie_nazwisko: 'Członek A5', status: 'nieaktywny', aktywnosc: [0, 0, 0, 0, 0], created_at: '' },
  { id: 'd6', kohorta_edycja: "J'24", imie_nazwisko: 'Członek A6', status: 'aktywny', aktywnosc: [1, 1, 1, 1, 0], created_at: '' },
  // Kohorta W'25 - semestry J'25, W'26, J'26, W'27
  { id: 'd7', kohorta_edycja: "W'25", imie_nazwisko: 'Członek B1', status: 'aktywny', aktywnosc: [1, 1, 0, 0], created_at: '' },
  { id: 'd8', kohorta_edycja: "W'25", imie_nazwisko: 'Członek B2', status: 'nieaktywny', aktywnosc: [0, 0, 0, 0], created_at: '' },
  { id: 'd9', kohorta_edycja: "W'25", imie_nazwisko: 'Członek B3', status: 'wspierający', aktywnosc: [1, 2, 0, 0], created_at: '' },
]
