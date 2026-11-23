import type { Kierunek, OsobaZespolu, Przekazanie, StanSprawy, WiadomoscMeta } from './typy'

export interface StanPrzekazania {
  przypisana: string | null
  przypisanaZrodlo: 'reczne' | 'auto' | null
  przekazanie: Przekazanie | null
}

/** Imię osoby z Zespołu, do której należy adres (własny albo alias); `null` - nikt z Zespołu. */
export function osobaAdresu(email: string, zespol: OsobaZespolu[]): string | null {
  const e = email.trim().toLowerCase()
  return zespol.find((o) => o.adresy.includes(e))?.imie ?? null
}

/**
 * Spec Skrzynki 4 §7.4. Przechodzi wiadomości od indeksu `od` w kolejności:
 * odpowiedź przekazanej osoby (z jej adresu albo jako delegat kontakt@)
 * kończy przekazanie, a nasza wiadomość z osobą z Zespołu w To/DW przekazuje
 * sprawę tej osobie. Przypisania ręcznego automat nie zmienia.
 * `zakonczone` - któreś przekazanie skończyło się odpowiedzią osoby.
 */
export function ocenPrzekazanie(
  ws: WiadomoscMeta[],
  kier: Kierunek[],
  pop: StanPrzekazania,
  zespol: OsobaZespolu[],
  nasz: string,
  od: number,
): StanPrzekazania & { zakonczone: boolean } {
  const n = nasz.toLowerCase()
  const s: StanPrzekazania = { ...pop }
  let zakonczone = false
  for (let j = Math.max(0, od); j < ws.length; j++) {
    const m = ws[j]
    const nadawca = [m.od, m.nadawcaDelegat].flatMap((x) => (x ? [osobaAdresu(x.email, zespol)] : [])).find(Boolean) ?? null
    if (s.przekazanie && nadawca === s.przekazanie.osoba) {
      s.przekazanie = null
      zakonczone = true
    }
    if (kier[j] !== 'my') continue
    for (const x of [...m.doTo, ...m.dw]) {
      if (x.email.toLowerCase() === n) continue
      const q = osobaAdresu(x.email, zespol)
      if (!q || q === nadawca) continue
      s.przekazanie = { osoba: q, od: m.kiedy }
      if (s.przypisanaZrodlo !== 'reczne') {
        s.przypisana = q
        s.przypisanaZrodlo = 'auto'
      }
      break
    }
  }
  const jest = (imie: string) => zespol.some((o) => o.imie === imie)
  if (s.przypisanaZrodlo === 'auto' && s.przypisana && !jest(s.przypisana)) {
    s.przypisana = null
    s.przypisanaZrodlo = null
  }
  if (s.przekazanie && !jest(s.przekazanie.osoba)) s.przekazanie = null
  return { ...s, zakonczone }
}

/**
 * Status z przekazaniem: trwające - `w-toku` (czekamy na osobę z DW, nie na
 * nadawcę); zakończone odpowiedzią osoby - status od nowa z całego wątku,
 * bo `w-toku` w automacie jest lepkie; inaczej ocena automatu bez zmian.
 */
export function stanZPrzekazaniem(
  ocena: StanSprawy,
  p: { przekazanie: Przekazanie | null; zakonczone: boolean },
  odNowa: () => StanSprawy,
): StanSprawy {
  if (p.przekazanie) return { status: 'w-toku', oczekujeOd: null, nowa: ocena.nowa }
  if (p.zakonczone) return odNowa()
  return ocena
}
