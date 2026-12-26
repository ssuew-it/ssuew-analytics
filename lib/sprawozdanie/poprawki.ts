const MAKS_SEKCJI = 20
const MAKS_ZNAKOW = 20_000

/** Sekcje, które zawsze pisze człowiek: przed i po danych. */
export const WLASNE = [
  { id: 'wstep', tytul: 'Wstęp', podpowiedz: 'Opcjonalnie: kilka zdań od Ciebie. Puste się nie wydrukuje.' },
  { id: 'wnioski', tytul: 'Wnioski i plany', podpowiedz: 'Opcjonalnie: co zostaje następcom, co dalej. Puste się nie wydrukuje.' },
] as const

export function sprawdzPoprawki(x: unknown): { zakres: string; sekcje: Record<string, string> } | null {
  const { zakres, sekcje } = (x ?? {}) as { zakres?: unknown; sekcje?: unknown }
  if (typeof zakres !== 'string' || !/^20\d\d[ZL]?$/.test(zakres) || !sekcje || typeof sekcje !== 'object' || Array.isArray(sekcje)) return null
  const wpisy = Object.entries(sekcje)
  if (wpisy.length > MAKS_SEKCJI || !wpisy.every(([k, v]) => /^[a-z]{1,20}$/.test(k) && typeof v === 'string' && v.length <= MAKS_ZNAKOW)) return null
  return { zakres, sekcje: Object.fromEntries(wpisy) as Record<string, string> }
}
