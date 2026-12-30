/** Małe litery bez polskich znaków - do szukania słów niezależnie od pisowni. */
export const bezOgonkow = (s: string): string => s.toLocaleLowerCase('pl').replaceAll('ł', 'l').normalize('NFD').replace(/\p{M}/gu, '')
