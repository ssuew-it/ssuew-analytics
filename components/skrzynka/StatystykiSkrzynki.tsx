import { DNI_ALARMU } from '@/lib/skrzynka/statusy'
import type { StatystykiSkrzynki as Statystyki } from '@/lib/skrzynka/statystyki'
import { ETYKIETY_KATEGORII } from '@/lib/skrzynka/widok'

const MIESIACE = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru']
const liczba = (x: number | null, jednostka = '') => (x === null ? '-' : `${String(x).replace('.', ',')}${jednostka}`)

function Kafel({ wartosc, opis, ton = '' }: { wartosc: string; opis: string; ton?: string }) {
  return (
    <div className="deck-card raport-karta rounded-lg p-[18px]">
      <div className={`text-[clamp(26px,4vw,40px)] font-bold leading-none tabular-nums ${ton}`}>{wartosc}</div>
      <div className="mt-2 text-[12px] text-deck-muted">{opis}</div>
    </div>
  )
}

export function StatystykiSkrzynki({ s, zOsobami }: { s: Statystyki; zOsobami: boolean }) {
  if (!s.razem.nowe) return <p className="text-[12.5px] text-deck-muted">W tym okresie nie ma zgłoszeń.</p>
  const najwiecej = Math.max(1, ...s.miesiace.map((m) => m.nowe))
  const { wTerminie } = s.razem
  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kafel wartosc={String(s.razem.nowe)} opis="nowych zgłoszeń" />
        <Kafel
          wartosc={liczba(wTerminie, '%')}
          opis={`odpowiedzi w ${DNI_ALARMU} dni robocze`}
          ton={wTerminie === null ? '' : wTerminie >= 80 ? 'text-deck-accent' : 'text-deck-warn'}
        />
        <Kafel wartosc={liczba(s.razem.mediana)} opis="dni roboczych do odpowiedzi, zwykle (mediana)" />
        <Kafel wartosc={liczba(s.razem.p90)} opis="dni roboczych, w których mieści się 9 na 10 odpowiedzi" />
      </div>

      <section className="deck-card raport-karta rounded-lg p-[18px]">
        <h2 className="text-[15px] font-semibold">Zgłoszenia w miesiącach</h2>
        <ul className="mt-3 space-y-2">
          {s.miesiace.map((m) => (
            <li key={`${m.rok}-${m.miesiac}`} className="grid grid-cols-[64px_1fr_auto] items-center gap-3 text-[12.5px]">
              <span className="text-deck-muted">{MIESIACE[m.miesiac - 1]} {m.rok}</span>
              <span className="h-2.5 rounded-sm bg-white/5" aria-hidden="true">
                <span className="block h-full rounded-sm bg-deck-accent/70" style={{ width: `${(m.nowe / najwiecej) * 100}%` }} />
              </span>
              <span className="text-right tabular-nums">{m.nowe}<span className="text-deck-muted">, z odpowiedzią {m.odpowiedziane}</span></span>
            </li>
          ))}
        </ul>
      </section>

      <section className="deck-card raport-karta overflow-x-auto rounded-lg p-[18px]">
        <h2 className="text-[15px] font-semibold">Według kategorii</h2>
        <table className="mt-2 w-full min-w-[480px] text-left text-[12.5px] tabular-nums">
          <thead className="text-[11.5px] text-deck-muted">
            <tr>
              {['Kategoria', 'Nowe', 'Z odpowiedzią', 'Średnio dni', 'Mediana dni', 'W terminie'].map((n) => <th key={n} scope="col" className="py-1.5 pr-3 font-medium">{n}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/8">
            {s.kategorie.map((k) => (
              <tr key={k.kategoria}>
                <th scope="row" className="py-2 pr-3 font-medium">{ETYKIETY_KATEGORII[k.kategoria]}</th>
                <td className="pr-3">{k.nowe}</td>
                <td className="pr-3">{k.odpowiedziane}</td>
                <td className="pr-3">{liczba(k.srednia)}</td>
                <td className="pr-3">{liczba(k.mediana)}</td>
                <td>{liczba(k.wTerminie, '%')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {zOsobami && s.obciazenie.length > 0 && (
        <section className="deck-card raport-karta rounded-lg p-[18px] print:hidden">
          <h2 className="text-[15px] font-semibold">Otwarte sprawy na osobę</h2>
          <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[12.5px]">
            {s.obciazenie.map((o) => <li key={o.osoba ?? ''}>{o.osoba ?? 'nieprzypisane'} <b className="tabular-nums">{o.ile}</b></li>)}
          </ul>
        </section>
      )}

      <p className="text-[12px] leading-relaxed text-deck-muted">
        Czas liczymy w dniach roboczych, bez weekendów i świąt, od pierwszej wiadomości do pierwszej odpowiedzi człowieka. Autozwrotka się nie liczy. Procent w terminie obejmuje też sprawy, które wciąż czekają po terminie, a pomija zamknięte bez odpowiedzi.
      </p>
    </div>
  )
}
