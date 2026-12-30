import { OBSZARY } from '@/lib/nadzis/obszary'
import { krotka, type RaportTygodnia, type WierszRaportu } from '@/lib/raport/tydzien'

function Sekcja({ tytul, wiersze, pusto, ton = '' }: { tytul: string; wiersze: WierszRaportu[]; pusto: string; ton?: string }) {
  return (
    <section className="deck-card raport-karta rounded-lg p-[18px]">
      <h2 className={`text-[15px] font-semibold ${ton}`}>
        {tytul} <span className="ml-1 font-mono text-[13px]">{wiersze.length}</span>
      </h2>
      {wiersze.length ? (
        <ul className="mt-2 divide-y divide-white/8">
          {wiersze.map((w, i) => (
            <li key={i} className="py-2">
              <b className="block text-[13.5px] font-semibold">{w.tytul}</b>
              <span className="text-[12px] text-deck-muted">{w.szczegol}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[12.5px] text-deck-muted">{pusto}</p>
      )}
    </section>
  )
}

function Liczba({ wartosc, opis, zmiana }: { wartosc: number | null; opis: string; zmiana?: number }) {
  return (
    <div className="deck-card raport-karta rounded-lg p-[18px]">
      <div className="text-[clamp(28px,4vw,42px)] font-bold leading-none tabular-nums">{wartosc ?? 'brak'}</div>
      <div className="mt-2 text-[12px] text-deck-muted">{opis}</div>
      {zmiana !== undefined && (
        <div className={`mt-1 text-[12.5px] font-semibold ${zmiana > 0 ? 'text-deck-accent' : zmiana < 0 ? 'text-deck-danger' : 'text-deck-muted'}`}>
          {zmiana > 0 ? `+${zmiana}` : zmiana} wobec poprzednich 7 dni
        </div>
      )}
    </div>
  )
}

export function Raport({ r }: { r: RaportTygodnia }) {
  const brak = (nazwa: string, pusto: string) => (r.zawiodly.includes(nazwa) ? 'Nie udało się odczytać danych.' : pusto)
  return (
    <div className="grid gap-3">
      {r.zawiodly.length > 0 && <p role="alert" className="text-[12.5px] text-deck-danger">Raport niepełny. Nie udało się odczytać: {r.zawiodly.join(', ')}.</p>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Liczba wartosc={r.zawiodly.includes('Orbita') ? null : r.zamkniete.length} opis="zadań ruszonych do przodu" />
        <Liczba wartosc={r.skrzynka?.doOdpowiedzi ?? null} opis="maili do odpowiedzi teraz" />
        <Liczba wartosc={r.skrzynka?.poTerminie ?? null} opis="maili po terminie teraz" />
        <Liczba wartosc={r.strony?.teraz ?? null} opis="kliknięć z Google, 7 dni" zmiana={r.strony ? r.strony.teraz - r.strony.przedtem : undefined} />
      </div>
      {r.odhaczone.length > 0 && (
        <section className="deck-card raport-karta rounded-lg p-[18px]" aria-label="Odhaczone sprawy">
          <h2 className="text-[15px] font-semibold">Domknięte na liście „Na dziś” <span className="ml-1 font-mono text-[13px]">{r.odhaczone.reduce((s, o) => s + o.ile, 0)}</span></h2>
          <p className="mt-1.5 text-[13px] text-deck-muted">{r.odhaczone.map((o) => `${OBSZARY[o.obszar]} ${o.ile}`).join(', ')}</p>
        </section>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        <Sekcja tytul="Zamknięte w Orbicie" ton="text-deck-accent" wiersze={r.zamkniete} pusto={brak('Orbita', 'W tym tygodniu nic nie zamknięto.')} />
        <Sekcja tytul="Ślizga się" ton="text-deck-danger" wiersze={r.slizgaSie} pusto={brak('Orbita', 'Nic nie jest spóźnione.')} />
        <Sekcja tytul={`Kalendarz ${krotka(r.od)}-${krotka(r.do)}`} wiersze={r.byloWKalendarzu} pusto={brak('Sesja Operacyjna', 'Bez wydarzeń.')} />
        <Sekcja tytul="Najbliższe 7 dni" wiersze={r.przedNami} pusto={brak('Sesja Operacyjna', 'Bez wydarzeń.')} />
      </div>
      {r.czeka.length > 0 && (
        <p className="text-[12.5px] text-deck-muted">Czeka też na liście „Na dziś”: {r.czeka.map((c) => `${OBSZARY[c.obszar]} ${c.ile}`).join(', ')}.</p>
      )}
    </div>
  )
}
