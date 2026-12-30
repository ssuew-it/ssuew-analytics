import { naIso, przesunDate, zIso } from '@/lib/planer/trwanie'

/** Odrzuca też 31 lutego: po przejściu przez kalendarz data musi zostać ta sama. */
export const dobraData = (s: string) => {
  const d = zIso(s)
  return d !== null && naIso(przesunDate(d, 0)) === s
}

/** „3 godz. temu”, „2 dni temu” - bez „wczoraj”, bo o północy myliłoby się z „dzisiaj”. */
export function temu(od: number, teraz: number): string {
  const godziny = Math.max(0, Math.floor((teraz - od) / 3_600_000))
  if (godziny < 1) return 'przed chwilą'
  if (godziny < 24) return `${godziny} godz. temu`
  const dni = Math.floor(godziny / 24)
  return dni === 1 ? '1 dzień temu' : `${dni} dni temu`
}
