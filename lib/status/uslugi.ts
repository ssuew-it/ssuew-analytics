export type GrupaUslug = 'strony' | 'narzedzia'
export const NAZWY_GRUP: Record<GrupaUslug, string> = { strony: 'Strony dla studentów', narzedzia: 'Narzędzia Samorządu' }

/** Te same klucze co w `straznik/strony.json` w `ssuew-it/.github` - po nich łączymy awarie. */
export const USLUGI: { id: string; nazwa: string; adres: string; grupa: GrupaUslug }[] = [
  { id: 'samorzad-uew', nazwa: 'Strona Samorządu', adres: 'https://samorzad.ue.wroc.pl', grupa: 'strony' },
  { id: 'dni-adaptacyjne2026', nazwa: 'Dni Adaptacyjne', adres: 'https://dni-adaptacyjne.uew.pl', grupa: 'strony' },
  { id: 'adapciak', nazwa: 'Adapciak', adres: 'https://adapciak.vercel.app', grupa: 'strony' },
  { id: 'crmp-system', nazwa: 'Rezerwacje stoisk i sal', adres: 'https://cra-system.vercel.app', grupa: 'narzedzia' },
  { id: 'admin-os', nazwa: 'Panel administracyjny', adres: 'https://admin-os-lake.vercel.app', grupa: 'narzedzia' },
  { id: 'ssuacademy', nazwa: 'Matryca Kompetencji', adres: 'https://ssuew-academy.vercel.app', grupa: 'narzedzia' },
  { id: 'baza-kz', nazwa: 'Baza kontaktów', adres: 'https://baza-kz.vercel.app', grupa: 'narzedzia' },
  { id: 'ssuew-analytics', nazwa: 'D.E.C.K.', adres: 'https://ssuew-analytics.vercel.app', grupa: 'narzedzia' },
]
