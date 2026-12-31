import { BentoCard } from '@/components/ui/BentoCard'
import { procentAktywnych, retencjaPoRoku, sumaEtapu } from '@/lib/retencja/utrzymanie'
import type { Kohorta, Utrzymani } from '@/types'

function Komorki({ u }: { u?: Utrzymani | null }) {
  if (!u) return <td colSpan={2} className="p-1 text-right text-deck-muted">jeszcze nie minął</td>
  return (
    <>
      <td className="p-1 text-right tabular">
        <b className="font-semibold text-deck-accent">{procentAktywnych(u)}%</b> <span className="text-deck-muted">({u.aktywni} z {u.przyjeci})</span>
      </td>
      <td className="p-1 text-right tabular">{u.wspierajacy}</td>
    </>
  )
}

/** Retencja liczona tak jak w Strategiach - od wszystkich przyjętych, aktywni i wspierający osobno. */
export function TabelaUtrzymania({ kohorty }: { kohorty: Kohorta[] }) {
  const wiersze = kohorty
    .filter((k) => k.poRoku)
    .sort((a, b) => a.rok - b.rok || (a.sezon === 'wiosna' ? -1 : 1))
  if (!wiersze.length) return null
  const wczesniej = retencjaPoRoku(kohorty)?.wczesniej
  return (
    <BentoCard title="Retencja od wszystkich przyjętych" sub="tak samo liczą ją Strategie: razem z osobami, które odpadły od razu" span={4}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[440px] border-collapse text-[11px]">
          <thead>
            <tr className="text-left text-deck-muted">
              <th className="p-1 font-medium">Nabór</th>
              <th className="p-1 text-right font-medium">Aktywni po roku</th>
              <th className="p-1 text-right font-medium">Wspierający</th>
              <th className="p-1 text-right font-medium" title="licząc od semestru naboru">Aktywni w 5. semestrze</th>
              <th className="p-1 text-right font-medium">Wspierający</th>
            </tr>
          </thead>
          <tbody className="text-deck-text">
            {wiersze.map((k) => (
              <tr key={k.id} className="border-t border-deck-border">
                <td className="p-1">{k.edycja}</td>
                <Komorki u={k.poRoku} />
                <Komorki u={k.piatySemestr} />
              </tr>
            ))}
          </tbody>
          <tfoot className="text-deck-text">
            {wczesniej && wczesniej.od !== wczesniej.do && (
              <tr className="border-t-2 border-deck-border">
                <td className="p-1">Jesienne {wczesniej.od} - {wczesniej.do}</td>
                <Komorki u={wczesniej} />
                <td colSpan={2} />
              </tr>
            )}
            {wiersze.length > 1 && (
              <tr className="border-t border-deck-border">
                <td className="p-1">Wszystkie w tabeli</td>
                <Komorki u={sumaEtapu(wiersze, 'poRoku')} />
                <Komorki u={sumaEtapu(wiersze, 'piatySemestr')} />
              </tr>
            )}
          </tfoot>
        </table>
      </div>
      <p className="mt-3 text-[11px] text-deck-muted">
        „Po roku” to 12 miesięcy od naboru. Tabela niżej liczy inaczej: tylko osoby, które przeszły okres próbny, dlatego jej wyniki są wyższe.
      </p>
    </BentoCard>
  )
}
