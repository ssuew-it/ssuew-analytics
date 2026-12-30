import { bezOgonkow } from '@/lib/tekst'

export type Okladka = 'gala' | 'koncert' | 'start' | 'sport' | 'wiedza' | 'pomoc'

/** Początki słów. Kolejność ma znaczenie: wygrywa pierwszy pasujący motyw. */
const MOTYWY: [Okladka, RegExp][] = [
  ['gala', /\b(gala|gali|gale|bal|balu|polmetk)/],
  ['pomoc', /\b(charytat|paczk|wosp|krwi|krwiodaw|zbiork|wolontar|pomoc|pomag|mikolajk)/],
  ['sport', /\b(sport|lig[aię]|turniej|bieg|mecz|pilk|siatk|zawody|rajd)/],
  ['koncert', /\b(juwenal|koncert|festiwal|imprez|kultur|muzy|otrzesin|karaoke)/],
  ['wiedza', /\b(targi|targow|prac[ay]|karier|konferenc|szkolen|warsztat|debat|nauk|edukac|akadem|case)/],
  ['start', /\b(adapcia|adaptac|integrac|oboz|rekrutac|pierwszak)/],
]

const pasujaca = (tekst: string): Okladka | null => MOTYWY.find(([, r]) => r.test(bezOgonkow(tekst)))?.[0] ?? null

/** Okładka tylko wtedy, gdy nazwa na coś wskazuje. */
export const znanaOkladka = (nazwa: string): Okladka | null => pasujaca(nazwa)

/** Każdy projekt ma okładkę: z nazwy, z obszaru, a na końcu ogólną. */
export const okladkaProjektu = (nazwa: string, obszar = ''): Okladka => pasujaca(nazwa) ?? pasujaca(obszar) ?? 'start'
