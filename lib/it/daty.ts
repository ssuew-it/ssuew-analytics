import { naIso, przesunDate, zIso } from '@/lib/planer/trwanie'

/** Odrzuca też 31 lutego: po przejściu przez kalendarz data musi zostać ta sama. */
export const dobraData = (s: string) => {
  const d = zIso(s)
  return d !== null && naIso(przesunDate(d, 0)) === s
}
