'use client'
import { useState } from 'react'
import { bezpiecznyHtml } from '@/lib/skrzynka/html'
import { ETYKIETY_KATEGORII } from '@/lib/skrzynka/widok'
import { KATEGORIE_SPRAW, TRESCI_ZWROTKI, type JezykZwrotki, type TrescZwrotki, type Kategoria, type UstawieniaZwrotki, type WariantZwrotki } from '@/lib/skrzynka/typy'
import type { ZmianaUstawien } from '@/lib/skrzynka/zmiana'
import { trescZwrotki } from '@/lib/skrzynka/zwrotka'

const WARIANTY: Record<WariantZwrotki, string> = {
  student: 'dla studenta', uczelnia: 'dla uczelni', promocja: 'prośba o promocję', ogolna: 'ogólna', brak: 'bez zwrotki',
}
const POLA = TRESCI_ZWROTKI.flatMap((w) => [
  { w, j: 'pl' as const, nazwa: `${WARIANTY[w]}, po polsku` },
  { w, j: 'en' as const, nazwa: `${WARIANTY[w]}, po angielsku` },
])
const JEZYKI: Record<JezykZwrotki, string> = { pl: 'polski', en: 'angielski', oba: 'oba języki' }

/**
 * Treść autozwrotki z podglądem maila. Zatwierdza się to, co jest zapisane:
 * każda późniejsza zmiana treści albo linku cofa zatwierdzenie i wyłącza wysyłkę.
 */
export function ZwrotkaSkrzynki({ z, stopka, stopkaHtml, zapisz, trwa }: {
  z: UstawieniaZwrotki
  stopka: string
  stopkaHtml: string
  zapisz: (u: ZmianaUstawien) => Promise<void>
  trwa: boolean
}) {
  const [tresci, setTresci] = useState(z.tresci)
  const [warianty, setWarianty] = useState(z.warianty)
  const [link, setLink] = useState(z.linkRodo)
  const [limit, setLimit] = useState(String(z.limitDzienny))
  const [podglad, setPodglad] = useState<{ wariant: TrescZwrotki; jezyk: JezykZwrotki }>({ wariant: 'student', jezyk: 'pl' })

  const zmienione =
    JSON.stringify([tresci, warianty, link.trim(), Number(limit)]) !== JSON.stringify([z.tresci, z.warianty, z.linkRodo, z.limitDzienny])
  const pole = 'deck-input rounded-md px-2 py-1'
  const przycisk = 'deck-button rounded-md px-3 py-1 text-[11.5px] disabled:opacity-50'

  return (
    <div className="space-y-3">
      <p className="text-deck-muted">
        Idzie raz, po pierwszej wiadomości od człowieka, w tym samym wątku. Nie dostają jej automaty, reklamy, listy mailingowe, maile do wielu osób albo z kontakt@ tylko w DW ani nikt, kto dostał ją w ostatnich 7 dniach. Sprawa dalej czeka na odpowiedź. Pusta linia zaczyna akapit, a **dwie gwiazdki** pogrubiają.
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {POLA.map(({ w, j, nazwa }) => (
          <label key={nazwa} className="space-y-1">
            <span className="text-[11.5px] text-deck-muted">{nazwa}</span>
            <textarea
              aria-label={`Zwrotka: ${nazwa}`}
              value={tresci[w][j]}
              onChange={(e) => setTresci((t) => ({ ...t, [w]: { ...t[w], [j]: e.target.value } }))}
              rows={10}
              className="deck-input w-full rounded-md px-2 py-1.5 [color-scheme:dark]"
            />
          </label>
        ))}
      </div>
      <fieldset className="flex flex-wrap gap-x-4 gap-y-2">
        <legend className="mb-1 text-[11.5px] text-deck-muted">Która zwrotka dla kategorii</legend>
        {KATEGORIE_SPRAW.map((k: Kategoria) => (
          <label key={k} className="flex items-center gap-1.5">
            <span>{ETYKIETY_KATEGORII[k]}</span>
            <select
              aria-label={`Zwrotka dla: ${ETYKIETY_KATEGORII[k]}`}
              value={warianty[k] ?? 'brak'}
              onChange={(e) => setWarianty((x) => ({ ...x, [k]: e.target.value as WariantZwrotki }))}
              className={pole}
            >
              {(Object.keys(WARIANTY) as WariantZwrotki[]).map((w) => (
                <option key={w} value={w}>
                  {WARIANTY[w]}
                </option>
              ))}
            </select>
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-3">
        <label className="min-w-0 flex-1 basis-[260px] space-y-1">
          <span className="text-[11.5px] text-deck-muted">Link do informacji o przetwarzaniu danych (RODO)</span>
          <input aria-label="Link RODO" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" className={`${pole} w-full`} />
        </label>
        <label className="space-y-1">
          <span className="block text-[11.5px] text-deck-muted">Najwięcej na dobę</span>
          <input aria-label="Dzienny limit zwrotek" type="number" min={1} max={500} value={limit} onChange={(e) => setLimit(e.target.value)} className={`${pole} w-24`} />
        </label>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-deck-muted">
          <span>Podgląd</span>
          <select aria-label="Podgląd: wersja" value={podglad.wariant} onChange={(e) => setPodglad((p) => ({ ...p, wariant: e.target.value as TrescZwrotki }))} className={pole}>
            {TRESCI_ZWROTKI.map((w) => (
              <option key={w} value={w}>
                {WARIANTY[w]}
              </option>
            ))}
          </select>
          <select aria-label="Podgląd: język" value={podglad.jezyk} onChange={(e) => setPodglad((p) => ({ ...p, jezyk: e.target.value as JezykZwrotki }))} className={pole}>
            {(Object.keys(JEZYKI) as JezykZwrotki[]).map((j) => (
              <option key={j} value={j}>
                {JEZYKI[j]}
              </option>
            ))}
          </select>
        </div>
        <iframe
          title="Podgląd autozwrotki"
          sandbox=""
          srcDoc={bezpiecznyHtml(
            trescZwrotki({ ...z, tresci, linkRodo: link.trim() }, { ...podglad, numer: `${z.prefiksNumeru}-2026-0142`, stopka, stopkaHtml }).html,
            { zSieci: true },
          )}
          className="h-[320px] w-full rounded-md border border-white/10 bg-white"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={trwa || !zmienione}
          onClick={() => void zapisz({ zwrotka: { tresci, warianty, linkRodo: link.trim(), limitDzienny: Number(limit) } })}
          className={przycisk}
        >
          Zapisz zwrotkę
        </button>
        {z.zatwierdzona ? (
          <span className="text-deck-text">Treść zatwierdzona. Zmiana treści albo linku cofnie zatwierdzenie.</span>
        ) : (
          <>
            <button type="button" disabled={trwa || zmienione || !z.linkRodo} onClick={() => void zapisz({ zwrotka: { zatwierdzona: true } })} className={przycisk}>
              Zatwierdzam treść
            </button>
            {(zmienione || !z.linkRodo) && <span className="text-deck-muted">{zmienione ? 'Najpierw zapisz zmiany.' : 'Brakuje linku RODO.'}</span>}
          </>
        )}
      </div>
    </div>
  )
}
