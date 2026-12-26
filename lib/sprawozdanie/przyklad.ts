import type { Wydarzenie } from '@/lib/planer/typy'
import type { ZrodlaBilansu } from './bilans'

/** Dane do testów sprawozdania i filmu. */
export const wydarzenie = (x: Partial<Wydarzenie>): Wydarzenie => ({
  id: Math.random().toString(36), tytul: 'Zebranie', kategoria: 'ZEBRANIA', rok: 2026, miesiac: 10, dzien: 5, dni: 1, calyDzien: false,
  godzina: null, godzinaDo: null, budynek: null, sala: null, osoby: [], dzienWolny: false, ...x,
})
export const projekt = (projekt: string, uczestnicy: number, edycja = '2026/2027') => ({
  id: projekt, projekt, edycja, obszar: 'Kultura', budzet_plan: 5000, budzet_wydany: 4200, przedluzenia: 0, aplikujacy: 0, uczestnicy, partnerzy_fin: 1, partnerzy_barter: 2, problemy: '', created_at: '',
})
export const rekrutacja = (sezon: 'jesien' | 'wiosna', rok: number, zgloszenia: number, przyjeci: number) => ({ id: `${sezon}${rok}`, edycja: '', sezon, rok, zgloszenia, przyjeci, created_at: '' })
export const kpi = (nazwa: string, okres: string, wartosc: number) => ({ id: nazwa + okres, kategoria: 'SKS', nazwa, okres, wartosc, created_at: '' })

export const puste = (): ZrodlaBilansu => ({
  arkusz: { rekrutacje: [], kohorty: [], punkty: [], projekty: [], czlonkowie: [], czasMs: 1, zawiodly: [] },
  wydarzenia: [], zadania: [], sprawy: [], strony: [], stronyBezDanych: [], ksiega: { otwartaKadencjaId: null, kadencje: [], wpisy: [] },
})
