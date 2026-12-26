import { dniMiedzy, przesunDate, zIso } from '@/lib/planer/trwanie'

/** Ile dni roboczych z rzędu lista „Na dziś” była opróżniona. */
export interface Seria {
  /** „RRRR-MM-DD” ostatniego czystego dnia. */
  dzien: string
  ile: number
}

const weekend = (iso: string, oDni: number) => {
  const d = przesunDate(zIso(iso)!, oDni)
  return [0, 6].includes(new Date(Date.UTC(d.rok, d.miesiac - 1, d.dzien)).getUTCDay())
}

/** Sobota i niedziela nie przerywają serii - nikt nie musi wtedy zaglądać. */
export function kolejnaSeria(stara: Seria | null, dzis: string): Seria {
  const od = stara && zIso(stara.dzien)
  const teraz = zIso(dzis)!
  if (!stara || !od) return { dzien: dzis, ile: 1 }
  const minelo = dniMiedzy(od, teraz) - 1
  if (minelo <= 0) return stara
  for (let i = 1; i < minelo; i++) if (!weekend(stara.dzien, i)) return { dzien: dzis, ile: 1 }
  return { dzien: dzis, ile: stara.ile + 1 }
}
