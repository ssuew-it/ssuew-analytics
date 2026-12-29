import { DOKUMENTACJA, ORGANIZACJA } from './dokumentacja'
import type { SprawaIt } from './model'

export const RODZAJE_ZGLOSZEN = { 'nie-dziala': 'Strona nie działa', blad: 'Coś działa źle', pomysl: 'Mam pomysł' } as const
export type RodzajZgloszenia = keyof typeof RODZAJE_ZGLOSZEN

/** Osoba zgłaszająca nie musi wiedzieć, jak nazywa się projekt. */
export const NIE_WIEM = 'nie-wiem'
export const PROJEKTY_ZGLOSZEN: { id: string; nazwa: string }[] = [
  ...Object.entries(DOKUMENTACJA).filter(([id]) => id !== '.github').map(([id, d]) => ({ id, nazwa: d.opis })),
  { id: NIE_WIEM, nazwa: 'Nie wiem albo coś innego' },
]
export const MIN_OPISU = 10
export const MAKS_OPISU = 1500

export interface Zgloszenie {
  id: string
  projekt: string
  rodzaj: RodzajZgloszenia
  opis: string
  /** Opcjonalny. Tylko dla Zespołu IT - nigdy nie trafia na GitHuba. */
  kontakt: string
  kiedy: number
}

export const nazwaProjektu = (id: string) => PROJEKTY_ZGLOSZEN.find((p) => p.id === id)?.nazwa ?? id

export function naZgloszenie(x: unknown): Omit<Zgloszenie, 'id' | 'kiedy'> | null {
  if (!x || typeof x !== 'object') return null
  const { projekt, rodzaj, opis, kontakt = '' } = x as Record<string, unknown>
  if (typeof projekt !== 'string' || !PROJEKTY_ZGLOSZEN.some((p) => p.id === projekt)) return null
  if (typeof rodzaj !== 'string' || !Object.hasOwn(RODZAJE_ZGLOSZEN, rodzaj)) return null
  if (typeof opis !== 'string' || opis.trim().length < MIN_OPISU || typeof kontakt !== 'string') return null
  return { projekt, rodzaj: rodzaj as RodzajZgloszenia, opis: opis.trim().slice(0, MAKS_OPISU), kontakt: kontakt.trim().slice(0, 120) }
}

/** Wypełniony formularz GitHuba. Publikuje człowiek, bo w opisie mogą być cudze dane. */
export function adresZgloszenia(z: Zgloszenie): string | null {
  if (z.projekt === NIE_WIEM) return null
  const p = new URLSearchParams({
    title: z.opis.split('\n', 1)[0].slice(0, 80),
    body: `${z.opis}\n\n(${RODZAJE_ZGLOSZEN[z.rodzaj]}, zgłoszone przez formularz)`,
    labels: z.rodzaj === 'pomysl' ? 'enhancement' : 'bug',
  })
  return `https://github.com/${ORGANIZACJA}/${z.projekt}/issues/new?${p}`
}

export const sprawyZgloszen = (lista: Zgloszenie[]): SprawaIt[] =>
  lista.map((z) => ({
    id: `zgloszenie:${z.id}`,
    pilnosc: z.rodzaj === 'nie-dziala' ? 'pilne' : 'dzis',
    tytul: `Zgłoszenie: ${z.opis.split('\n', 1)[0].slice(0, 80)}`,
    szczegol: `${nazwaProjektu(z.projekt)} · ${RODZAJE_ZGLOSZEN[z.rodzaj].toLowerCase()}`,
    url: '/it',
  }))
