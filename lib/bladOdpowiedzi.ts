/**
 * Błąd z odpowiedzi trasy API. Trasy zwracają `{ error }`, a pokazanie treści
 * wprost dawało na ekranie surowy JSON.
 */
export async function bladOdpowiedzi(res: Response): Promise<Error> {
  const tresc = await res.json().catch(() => null)
  return new Error(typeof tresc?.error === 'string' ? tresc.error : `HTTP ${res.status}`)
}
