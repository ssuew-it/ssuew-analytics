import { TriangleAlert } from 'lucide-react'

/** Ostrzeżenie pod odpowiedzią asystenta, gdy podał liczby, których nie było w danych. */
export function NiepewneLiczby({ liczby }: { liczby?: string[] }) {
  if (!liczby?.length) return null
  return (
    <p className="mt-2 flex items-start gap-1.5 text-[11.5px] leading-relaxed text-deck-warn">
      <TriangleAlert size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span>Tych liczb nie ma w danych: {liczby.join(', ')}. Sprawdź je, zanim użyjesz.</span>
    </p>
  )
}
