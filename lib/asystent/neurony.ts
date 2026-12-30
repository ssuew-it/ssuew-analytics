import type { Wariant } from './gemini'

/** Darmowy przydział Cloudflare na dobę i cennik modeli w neuronach za milion tokenów (30.12.2026). */
const NA_DOBE = 10_000
const CENNIK: Record<Wariant, { wejscie: number; wyjscie: number }> = {
  szybki: { wejscie: 9_091, wyjscie: 27_273 },
  mocny: { wejscie: 31_818, wyjscie: 68_182 },
}

/** Ile takich odpowiedzi mieści się w darmowej dobie, gdyby nic innego nie zużywało limitu. */
export function naDobe(w: Wariant, t: { wejscie: number; wyjscie: number }): number {
  const koszt = (t.wejscie * CENNIK[w].wejscie + t.wyjscie * CENNIK[w].wyjscie) / 1_000_000
  return koszt > 0 ? Math.floor(NA_DOBE / koszt) : 0
}
