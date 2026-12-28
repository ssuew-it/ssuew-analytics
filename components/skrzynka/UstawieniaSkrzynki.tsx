'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { X } from 'lucide-react'
import { bezpiecznyHtml } from '@/lib/skrzynka/html'
import { klientSkrzynki } from '@/lib/skrzynka/klient'
import type { UstawieniaSkrzynki as Ustawienia } from '@/lib/skrzynka/typy'
import type { ZmianaUstawien } from '@/lib/skrzynka/zmiana'
import { KopiaCalosci } from './KopiaCalosci'
import { DziennikDzialan } from './DziennikDzialan'
import { KlasyfikacjaSkrzynki } from './KlasyfikacjaSkrzynki'
import { PrzelacznikiSkrzynki } from './PrzelacznikiSkrzynki'
import { ZespolSkrzynki } from './ZespolSkrzynki'
import { UzgodnienieEtykiet } from './UzgodnienieEtykiet'
import { ZgodnoscEtykiet } from './ZgodnoscEtykiet'
import { ZwrotkaSkrzynki } from './ZwrotkaSkrzynki'
import { czyGotowa } from '@/lib/skrzynka/zwrotka'

/** Ze schowka: sam wycinek między znacznikami Fragment (Windows, Chrome), bez `<html>` i `<body>`. */
function wycinekSchowka(html: string): string {
  const fragment = /<!--StartFragment-->([\s\S]*?)<!--EndFragment-->/i.exec(html)?.[1]
  const tresc = fragment ?? /<body[^>]*>([\s\S]*?)<\/body>/i.exec(html)?.[1] ?? html
  return tresc.trim()
}

/**
 * Stopka odpowiedzi, listy „zawsze pomijaj” i „Rozłącz”. Każda zmiana listy
 * zapisuje się od razu - serwer sprawdza adresy i nie przyjmie domeny gmail.com.
 */
export function UstawieniaSkrzynki({ kalendarz = false, dysk = false, zmiany = false, sklad = [], email = '' }: {
  kalendarz?: boolean
  dysk?: boolean
  /** Google pozwolił na zmiany w Gmailu. */
  zmiany?: boolean
  /** Skład zarządu z Planera - do wyboru osób w Zespole. */
  sklad?: string[]
  /** Adres kontakt@ - linki do wątków w Gmailu. */
  email?: string
}) {
  const router = useRouter()
  const [u, setU] = useState<Ustawienia | null>(null)
  const [stopka, setStopka] = useState('')
  const [stopkaHtml, setStopkaHtml] = useState('')
  const [adres, setAdres] = useState('')
  const [domena, setDomena] = useState('')
  const [usunDane, setUsunDane] = useState(false)
  const [blad, setBlad] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [trwa, setTrwa] = useState(false)

  useEffect(() => {
    let aktywny = true
    klientSkrzynki
      .ustawienia()
      .then((x) => {
        if (!aktywny) return
        setU(x)
        setStopka(x.stopka)
        setStopkaHtml(x.stopkaHtml ?? '')
      })
      .catch((e: Error) => {
        if (aktywny) setBlad(e.message)
      })
    return () => {
      aktywny = false
    }
  }, [])

  async function zapisz(z: ZmianaUstawien, potem?: () => void) {
    setTrwa(true)
    setBlad(null)
    setInfo(null)
    try {
      const n = await klientSkrzynki.zapiszUstawienia(z)
      setU(n)
      setStopka(n.stopka)
      setStopkaHtml(n.stopkaHtml ?? '')
      setInfo('Zapisano.')
      potem?.()
    } catch (e) {
      setBlad((e as Error).message)
    } finally {
      setTrwa(false)
    }
  }

  async function rozlacz() {
    const pytanie = usunDane
      ? 'Rozłączyć skrzynkę i usunąć z D.E.C.K. wszystkie sprawy, kontakty i organizacje? Tego nie da się cofnąć.'
      : 'Rozłączyć skrzynkę? Sprawy zostaną w D.E.C.K., a po ponownym połączeniu import ruszy od nowa.'
    if (!window.confirm(pytanie)) return
    setTrwa(true)
    setBlad(null)
    try {
      await klientSkrzynki.rozlacz(usunDane)
      router.refresh()
    } catch (e) {
      setBlad((e as Error).message)
      setTrwa(false)
    }
  }

  if (!u) {
    return blad ? <p role="alert" className="text-[12.5px] text-deck-danger">{blad}</p> : <p className="font-mono text-[11px] text-deck-muted">Wczytuję ustawienia…</p>
  }

  const naglowek = 'font-mono text-[10px] uppercase tracking-[0.16em] text-deck-muted'
  const przycisk = 'deck-button rounded-md px-3 py-1 text-[11.5px] disabled:opacity-50'

  const lista = (nazwa: string, pole: 'pomijaneAdresy' | 'pomijaneDomeny', wartosci: string[], pusto: string) => {
    if (!wartosci.length) return <p className="text-deck-muted">{pusto}</p>
    return (
      <ul aria-label={nazwa} className="flex flex-wrap gap-1.5">
        {wartosci.map((w) => (
          <li key={w} className="deck-chip inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11.5px]">
            {w}
            <button type="button" aria-label={`Usuń ${w}`} disabled={trwa} onClick={() => zapisz({ [pole]: wartosci.filter((x) => x !== w) })}>
              <X size={11} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <section aria-label="Ustawienia skrzynki" className="deck-card max-w-[720px] space-y-5 rounded-lg p-5 text-[12.5px]">
      {blad && <p role="alert" className="text-deck-danger">{blad}</p>}
      {info && <p role="status" className="text-deck-muted">{info}</p>}

      <div className="space-y-2">
        <h3 className={naglowek}>Stopka odpowiedzi</h3>
        <textarea aria-label="Stopka" value={stopka} onChange={(e) => setStopka(e.target.value)} rows={4} maxLength={1000} className="deck-input w-full rounded-md px-2.5 py-2" />
        <button type="button" disabled={trwa || stopka === u.stopka} onClick={() => zapisz({ stopka })} className={przycisk}>
          Zapisz stopkę
        </button>
      </div>

      <div className="space-y-2">
        <h3 className={naglowek}>Stopka HTML (z obrazkami)</h3>
        <p className="text-deck-muted">
          Skopiuj gotową stopkę (np. z podpisu w Gmailu albo z generatora stopek) i wklej tutaj - D.E.C.K. zachowa formatowanie i obrazki. Albo wpisz HTML ręcznie. Gdy jest ustawiona, odpowiedzi idą jako HTML, a tekstowa stopka wyżej trafia do wersji tekstowej.
        </p>
        <textarea
          aria-label="Stopka HTML"
          value={stopkaHtml}
          onChange={(e) => setStopkaHtml(e.target.value)}
          onPaste={(e) => {
            const html = e.clipboardData.getData('text/html')
            if (!html) return
            e.preventDefault()
            setStopkaHtml(wycinekSchowka(html))
          }}
          rows={5}
          spellCheck={false}
          className="deck-input w-full rounded-md px-2.5 py-2 font-mono text-[11.5px]"
        />
        {/data:image\//i.test(stopkaHtml) && (
          <p className="text-deck-warn">Obrazki wklejone jako dane mogą się u odbiorcy nie wyświetlić (Gmail i Outlook je blokują) - lepiej obrazek z adresu https, np. logo ze strony samorządu.</p>
        )}
        {stopkaHtml.trim() && (
          <iframe
            title="Podgląd stopki HTML"
            sandbox=""
            srcDoc={bezpiecznyHtml(stopkaHtml, { zSieci: true })}
            className="h-[160px] w-full rounded-md border border-white/10 bg-white"
          />
        )}
        <div className="flex flex-wrap gap-1.5">
          <button type="button" disabled={trwa || stopkaHtml === (u.stopkaHtml ?? '')} onClick={() => zapisz({ stopkaHtml })} className={przycisk}>
            Zapisz stopkę HTML
          </button>
          {(u.stopkaHtml ?? '') !== '' && (
            <button type="button" disabled={trwa} onClick={() => zapisz({ stopkaHtml: '' })} className={przycisk}>
              Usuń stopkę HTML
            </button>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <h3 className={naglowek}>Zawsze pomijaj</h3>
        <p className="text-deck-muted">Nowe wątki od tych nadawców trafiają od razu do Pominiętych. Usunięcie z listy nie przywraca spraw już pominiętych.</p>
        <h4 className="pt-1 text-[12px] font-semibold text-deck-text">Adresy</h4>
        {lista('Pomijane adresy', 'pomijaneAdresy', u.pomijaneAdresy, 'Brak pomijanych adresów.')}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void zapisz({ pomijaneAdresy: [...u.pomijaneAdresy, adres] }, () => setAdres(''))
          }}
          className="flex gap-1.5"
        >
          <input aria-label="Adres do pomijania" value={adres} onChange={(e) => setAdres(e.target.value)} placeholder="np. newsletter@sklep.pl" className="deck-input min-w-0 flex-1 rounded-md px-2 py-1" />
          <button type="submit" disabled={trwa || !adres.trim()} className={przycisk}>
            Dodaj adres
          </button>
        </form>
        <h4 className="pt-2 text-[12px] font-semibold text-deck-text">Domeny</h4>
        {lista('Pomijane domeny', 'pomijaneDomeny', u.pomijaneDomeny, 'Brak pomijanych domen.')}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void zapisz({ pomijaneDomeny: [...u.pomijaneDomeny, domena] }, () => setDomena(''))
          }}
          className="flex gap-1.5"
        >
          <input aria-label="Domena do pomijania" value={domena} onChange={(e) => setDomena(e.target.value)} placeholder="np. reklama.pl" className="deck-input min-w-0 flex-1 rounded-md px-2 py-1" />
          <button type="submit" disabled={trwa || !domena.trim()} className={przycisk}>
            Dodaj domenę
          </button>
        </form>
      </div>

      <section aria-label="Przełączniki" className="space-y-2">
        <h3 className={naglowek}>Przełączniki</h3>
        <PrzelacznikiSkrzynki p={u.przelaczniki} zapisz={(z) => zapisz(z)} trwa={trwa} zgodaZmian={zmiany} zwrotkaGotowa={czyGotowa(u.zwrotka)} />
      </section>

      <section aria-label="Autozwrotka" className="space-y-2">
        <h3 className={naglowek}>Autozwrotka</h3>
        <ZwrotkaSkrzynki key={JSON.stringify(u.zwrotka)} z={u.zwrotka} stopka={u.stopka} stopkaHtml={u.stopkaHtml ?? ''} zapisz={(z) => zapisz(z)} trwa={trwa} />
      </section>

      <section aria-label="Zespół i obszary" className="space-y-2">
        <h3 className={naglowek}>Zespół i obszary</h3>
        <ZespolSkrzynki zespol={u.zespol} sklad={sklad} zapisz={zapisz} trwa={trwa} />
      </section>

      <section aria-label="Reguły kategorii" className="space-y-2">
        <h3 className={naglowek}>Reguły kategorii</h3>
        <KlasyfikacjaSkrzynki k={u.klasyfikacja} zapisz={(z) => zapisz(z)} trwa={trwa} />
      </section>

      <section aria-label="Zgodność z etykietami" className="space-y-2">
        <h3 className={naglowek}>Zgodność z etykietami</h3>
        <ZgodnoscEtykiet email={email} />
      </section>

      <section aria-label="Uzgodnienie etykiet" className="space-y-2">
        <h3 className={naglowek}>Uzgodnienie etykiet</h3>
        <UzgodnienieEtykiet email={email} wlaczone={zmiany && u.przelaczniki.etykiety && !u.przelaczniki.trybProbny} />
      </section>

      <section aria-label="Dziennik działań" className="space-y-2">
        <h3 className={naglowek}>Dziennik działań</h3>
        <DziennikDzialan />
      </section>

      <section aria-label="Kalendarz Samorządowicza" className="space-y-2">
        <h3 className={naglowek}>Kalendarz Samorządowicza</h3>
        <p className="text-deck-muted">
          Planer wysyła do głównego kalendarza kontakt@ wydarzenia z kategorii Komisje, SSUEW, Projekty i Wydarzenia UE. Zebrania, Aplikacje i Inne zostają tylko w Planerze. Ręczne wpisy z tym samym tytułem i dniem D.E.C.K. przejmuje zamiast dublować.
        </p>
        {kalendarz ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-deck-text">Połączony - wysyłkę uruchamia przycisk w Planerze.</p>
            <a href="/api/skrzynka/kalendarz" className={`${przycisk} inline-flex`}>Połącz ponownie</a>
          </div>
        ) : (
          <a href="/api/skrzynka/kalendarz" className={`${przycisk} inline-flex`}>Połącz kalendarz</a>
        )}
      </section>

      <section aria-label="Dysk" className="space-y-2">
        <h3 className={naglowek}>Dysk (kopie Dziennika Stratega)</h3>
        <p className="text-deck-muted">
          Dziennik zapisuje kopię całej księgi jako dokument Google na Dysku kontakt@ - przy przekazaniu kadencji i na żądanie. D.E.C.K. widzi tylko pliki, które sam utworzył.
        </p>
        {dysk ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-deck-text">Połączony - kopię zapisuje przycisk w Dzienniku.</p>
            <a href="/api/skrzynka/dysk" className={`${przycisk} inline-flex`}>Połącz ponownie</a>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-deck-muted">Najpierw włącz Google Drive API i dodaj zakres drive.file na ekranie zgody w projekcie deck-samorzad.</p>
            <a href="/api/skrzynka/dysk" className={`${przycisk} inline-flex`}>Połącz Dysk</a>
          </div>
        )}
      </section>

      <section aria-label="Kopia zapasowa" className="space-y-2">
        <h3 className={naglowek}>Kopia zapasowa D.E.C.K.</h3>
        <p className="text-deck-muted">
          Raz w tygodniu D.E.C.K. zapisuje na Dysku kontakt@ jeden plik z Planerem, Orbitą, Dziennikiem, danymi Analityki i ustawieniami. Bez haseł, kodów dostępu i maili. Są w nim nazwiska członków, więc nie udostępniaj go dalej.
        </p>
        <KopiaCalosci przycisk={przycisk} />
      </section>

      <div className="space-y-2">
        <h3 className={naglowek}>Rozłączenie</h3>
        <p className="text-deck-muted">Odwołuje dostęp D.E.C.K. do skrzynki kontakt@ w Google. Na koniec kadencji zaznacz też usunięcie danych.</p>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={usunDane} onChange={(e) => setUsunDane(e.target.checked)} />
          Usuń też sprawy, kontakty i organizacje z D.E.C.K.
        </label>
        <button type="button" disabled={trwa} onClick={rozlacz} className="rounded-md border border-deck-danger-border bg-deck-danger-bg px-3 py-1 text-[11.5px] text-deck-danger disabled:opacity-50">
          Rozłącz skrzynkę
        </button>
      </div>
    </section>
  )
}
