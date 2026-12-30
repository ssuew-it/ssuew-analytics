import Link from 'next/link'
import { Logotyp } from '@/components/ui/Logotyp'
import { dzisWarszawa } from '@/lib/czas'
import { naIso } from '@/lib/planer/trwanie'
import { odmiana } from '@/lib/asystent/fakty'
import { temu } from '@/lib/it/daty'
import { OPISY_STANU, konstelacja } from '@/lib/it/konstelacja'
import { bezPr, doUsuniecia, kolejkaIt, type GalazIt, type RepoIt } from '@/lib/it/model'
import { dziennikWdrozen } from '@/lib/it/wdrozenia'
import { KOLUMNY, przedawnione, type ZadanieIt } from '@/lib/it/zadania'
import { krotkaNazwa } from '@/lib/status/uslugi'
import { Awarie } from './Awarie'
import { KartaProjektu } from './KartaProjektu'
import { Kolejka, type OpisyKolejki } from './Kolejka'
import { Narzedzia } from './Narzedzia'
import { SkrotyDokumentacji } from './SkrotyDokumentacji'

const LINK = 'break-words underline-offset-2 hover:text-deck-accent hover:underline'
const KARTA = 'deck-card rounded-lg p-[18px]'
const MAKS_ZMIAN = 8

function opisGalezi(g: GalazIt): string {
  if (g.maPr) return 'ma PR'
  if (doUsuniecia(g)) return 'scalona, można usunąć'
  return g.wlasne === null ? 'nie da się porównać z główną' : `${odmiana(g.wlasne, ['commit', 'commity', 'commitów'])} bez PR`
}

/** Wszystko o jednym systemie w jednym miejscu: co czeka, narzędzia, zadania, zmiany, gałęzie i dokumentacja. */
export function StronaSystemu({ repo: r, repozytoria, zadania, opisy, teraz }: { repo: RepoIt; repozytoria: RepoIt[]; zadania: ZadanieIt[]; opisy: OpisyKolejki; teraz: number }) {
  const planeta = konstelacja(repozytoria, teraz).find((p) => p.nazwa === r.nazwa)!
  // Nazwa stoi już w nagłówku.
  const opis = planeta.opis.replace(`${krotkaNazwa(r.nazwa)} - `, '')
  // Awarie zapisuje strażnik w swoim repozytorium, więc szukamy ich wszędzie.
  const awarie = repozytoria.flatMap((x) => x.awarie).filter((a) => a.projekt === r.nazwa)
  const pozycje = kolejkaIt(repozytoria, teraz).filter((p) => p.projekt === r.nazwa)
  const zmiany = dziennikWdrozen([r], teraz).flatMap((d) => d.wpisy).slice(0, MAKS_ZMIAN)
  const jegoZadania = zadania.filter((z) => z.projekt === r.nazwa && !przedawnione(z, teraz))
  return (
    <div className="grid gap-3">
      <section className="deck-card it-niebo rounded-lg p-[clamp(18px,2vw,26px)]" aria-label="O systemie" data-stan={planeta.stan}>
        <div className="flex items-center gap-4">
          <Logotyp projekt={r.nazwa} className="logotyp-stan h-14 w-14" />
          <div className="min-w-0">
            <h1 className="break-words text-[24px] font-semibold leading-tight">{krotkaNazwa(r.nazwa)}</h1>
            {opis && <p className="mt-0.5 text-[13.5px] text-deck-muted">{opis}</p>}
          </div>
        </div>
        <p className="mt-4 text-[13px] text-deck-muted"><span className="it-stan">{OPISY_STANU[planeta.stan]}</span> · ostatnia zmiana {temu(r.zmiana, teraz)}</p>
        <KartaProjektu repo={r.nazwa} karta={r.karta} dzis={naIso(dzisWarszawa(new Date(teraz)))} />
        <div className="mt-4"><Narzedzia repo={krotkaNazwa(r.nazwa)} lista={planeta.narzedzia} /></div>
      </section>

      <Kolejka pozycje={pozycje} opisy={opisy} naTablicy={zadania.flatMap((z) => (z.link && z.stan !== 'gotowe' ? [z.link] : []))} teraz={teraz} jedenSystem />

      <div className="grid items-start gap-3 lg:grid-cols-2">
        <div className="grid gap-3">
          <section className={KARTA} aria-labelledby="sys-zmiany">
            <h2 id="sys-zmiany" className="text-[15px] font-semibold">Ostatnie zmiany</h2>
            {zmiany.length === 0 ? <p className="mt-1.5 text-[13px] text-deck-muted">Przez ostatnie 30 dni nic nowego dla użytkowników.</p> : (
              <ul className="mt-2 grid gap-2.5">
                {zmiany.map((z) => (
                  <li key={z.id}>
                    <a href={z.url} target="_blank" rel="noopener noreferrer" className={`text-[13.5px] ${LINK}`}>{z.tekst}</a>
                    <p className="text-[12px] text-deck-muted">{z.autor}, {temu(z.kiedy, teraz)}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className={KARTA} aria-labelledby="sys-dokumentacja">
            <h2 id="sys-dokumentacja" className="text-[15px] font-semibold">Dokumentacja</h2>
            <SkrotyDokumentacji nazwa={r.nazwa} />
          </section>
        </div>
        <div className="grid gap-3">
          <section className={KARTA} aria-labelledby="sys-zadania">
            <h2 id="sys-zadania" className="text-[15px] font-semibold">Na tablicy</h2>
            {jegoZadania.length === 0 ? <p className="mt-1.5 text-[13px] text-deck-muted">Brak zadań dla tego systemu.</p> : (
              <ul className="mt-2 grid gap-2">
                {jegoZadania.map((z) => <li key={z.id} className="text-[13.5px]">{z.tytul}<span className="block text-[12px] text-deck-muted">{KOLUMNY[z.stan]}{z.kto && ` · ${z.kto}`}</span></li>)}
              </ul>
            )}
            <Link href="/it#it-tablica" className="mt-2.5 inline-flex min-h-9 items-center text-[12.5px] text-deck-accent underline-offset-2 hover:underline">Otwórz tablicę</Link>
          </section>
          {r.galezie.length > 0 && (
            <section className={KARTA} aria-labelledby="sys-galezie">
              <h2 id="sys-galezie" className="text-[15px] font-semibold">Gałęzie</h2>
              <ul className="mt-2 grid gap-2">
                {r.galezie.map((g) => (
                  <li key={g.nazwa}>
                    <a href={g.url} target="_blank" rel="noopener noreferrer" className="break-all font-mono text-[12.5px] underline-offset-2 hover:text-deck-accent hover:underline">{g.nazwa}</a>
                    <p className="text-[12px] text-deck-muted"><span className={bezPr(g) ? 'text-deck-warn' : ''}>{opisGalezi(g)}</span> · {g.autor}, {temu(g.ostatni, teraz)}</p>
                  </li>
                ))}
              </ul>
              {r.uciete && <p className="mt-2 text-[12px] text-deck-warn">Pokazujemy 60 pierwszych gałęzi - resztę zobaczysz na GitHubie.</p>}
            </section>
          )}
          {awarie.length > 0 && <Awarie lista={awarie} />}
        </div>
      </div>
    </div>
  )
}
