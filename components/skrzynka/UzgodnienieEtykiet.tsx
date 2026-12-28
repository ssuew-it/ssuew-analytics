'use client'
import { useEffect, useRef, useState } from 'react'
import { PRZERWA_LIMITU_MS } from './ImportSkrzynki'
import { klientSkrzynki } from '@/lib/skrzynka/klient'
import { ETYKIETY_STATUSOW, linkGmail } from '@/lib/skrzynka/widok'
import type { PozycjaUzgodnienia } from '@/lib/skrzynka/typy'

const PARTIA = 20
/** Wątek to 40 jednostek Gmaila (50 ze zmianą etykiet); 20 co 12 s daje do 5000 na minutę przy limicie 6000. */
export const ODSTEP_PARTII_MS = 12_000
/** Tyle razy z rzędu czekamy na limit, zanim powiemy, że się nie udało. */
const MAKS_PRZERW = 3
const czekaj = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Raport przed włączeniem etykiet: co zmieni się w Gmailu, wątek po wątku.
 * Zastosować można dopiero po włączeniu zapisu, a odznaczone wątki zostają,
 * jak są, do następnej wiadomości.
 */
export function UzgodnienieEtykiet({ email, wlaczone }: { email: string; wlaczone: boolean }) {
  const [raport, setRaport] = useState<{ pozycje: PozycjaUzgodnienia[]; sprawdzone: number } | null>(null)
  const [bez, setBez] = useState<Set<string>>(new Set())
  const [stan, setStan] = useState<string | null>(null)
  const [blad, setBlad] = useState<string | null>(null)
  const [trwa, setTrwa] = useState(false)

  const zamkniete = useRef(false)
  useEffect(() => {
    zamkniete.current = false
    return () => {
      zamkniete.current = true
    }
  }, [])

  /** Partia po partii w tempie, które Gmail przyjmuje. Limit wstrzymuje, a nie przerywa; zamknięcie panelu kończy. */
  async function partiami(ids: string[], opis: string, f: (partia: string[]) => Promise<void>) {
    for (let i = 0; i < ids.length && !zamkniete.current; i += PARTIA) {
      const poczatek = Date.now()
      const partia = ids.slice(i, i + PARTIA)
      for (let przerwy = 0; ; przerwy++) {
        try {
          await f(partia)
          break
        } catch (e) {
          if ((e as { status?: number }).status !== 429 || przerwy >= MAKS_PRZERW) throw e
          setStan(`${opis}: ${i} z ${ids.length}. Gmail ogranicza tempo - wznowię za minutę, nie zamykaj tego okna.`)
          await czekaj(PRZERWA_LIMITU_MS)
          if (zamkniete.current) return
        }
      }
      setStan(`${opis}: ${Math.min(i + PARTIA, ids.length)} z ${ids.length}`)
      if (i + PARTIA < ids.length) await czekaj(Math.max(0, ODSTEP_PARTII_MS - (Date.now() - poczatek)))
    }
  }

  async function zbierzRaport() {
    const { ids } = await klientSkrzynki.doUzgodnienia()
    const pozycje: PozycjaUzgodnienia[] = []
    await partiami(ids, 'Sprawdzone wątki', async (p) => {
      pozycje.push(...(await klientSkrzynki.raportUzgodnienia(p)).pozycje)
    })
    return { pozycje, sprawdzone: ids.length }
  }

  async function sprawdz() {
    setTrwa(true)
    setBlad(null)
    setStan(null)
    try {
      setRaport(await zbierzRaport())
      setBez(new Set())
      setStan(null)
    } catch (e) {
      setStan(null)
      setBlad((e as Error).message)
    } finally {
      setTrwa(false)
    }
  }

  const wybrane = raport?.pozycje.filter((p) => !bez.has(p.id)) ?? []

  async function zastosuj() {
    if (!window.confirm(`Zmienić etykiety w Gmailu w ${wybrane.length} wątkach?`)) return
    setTrwa(true)
    setBlad(null)
    try {
      await partiami(wybrane.map((p) => p.id), 'Uzgodnione wątki', async (p) => {
        await klientSkrzynki.uzgodnij(p)
      })
      // Ponowny raport zamiast „gotowe”: pokazuje, czy naprawdę nic nie zostało.
      const po = await zbierzRaport()
      setRaport(po)
      setStan(po.pozycje.length ? `Zostało do uzgodnienia: ${po.pozycje.length}. Powody są w Dzienniku działań.` : null)
    } catch (e) {
      setStan(null)
      setBlad((e as Error).message)
    } finally {
      setTrwa(false)
    }
  }

  const przycisk = 'deck-button rounded-md px-3 py-1 text-[11.5px] disabled:opacity-50'
  return (
    <div className="space-y-2">
      <p className="text-deck-muted">Sprawdza Odebrane i otwarte sprawy i pokazuje, które etykiety by się zmieniły. Samo sprawdzenie niczego nie zmienia. Przy dużej skrzynce trwa 2-3 minuty, bo Gmail ogranicza tempo.</p>
      <button type="button" disabled={trwa} onClick={() => void sprawdz()} className={przycisk}>
        {trwa ? 'Pracuję…' : raport ? 'Sprawdź jeszcze raz' : 'Pokaż raport'}
      </button>
      {blad && <p role="alert" className="text-deck-danger">{blad}</p>}
      {stan && <p role="status" className="text-deck-muted">{stan}</p>}
      {raport && (
        <>
          <p className="text-deck-text">
            {raport.pozycje.length ? `Do zmiany: ${raport.pozycje.length} z ${raport.sprawdzone} wątków` : `Wszystko się zgadza (${raport.sprawdzone} wątków).`}
          </p>
          {raport.pozycje.length > 0 && (
            <>
              <ul aria-label="Raport uzgodnienia" className="max-h-[420px] space-y-1.5 overflow-y-auto text-[11.5px]">
                {raport.pozycje.map((p) => (
                  <li key={p.id} className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      aria-label={`Zmień: ${p.temat}`}
                      className="mt-0.5"
                      checked={!bez.has(p.id)}
                      disabled={trwa}
                      onChange={() =>
                        setBez((b) => {
                          const n = new Set(b)
                          if (!n.delete(p.id)) n.add(p.id)
                          return n
                        })
                      }
                    />
                    <span className="min-w-0 break-words text-deck-muted">
                      <a href={linkGmail(email, p.id)} target="_blank" rel="noopener noreferrer" className="text-deck-text underline">
                        {p.temat}
                      </a>{' '}
                      · {ETYKIETY_STATUSOW[p.status]} · {p.zmiany}
                    </span>
                  </li>
                ))}
              </ul>
              <button type="button" disabled={trwa || !wlaczone || !wybrane.length} onClick={() => void zastosuj()} className={przycisk}>
                Zastosuj w Gmailu ({wybrane.length})
              </button>
              {!wlaczone && <p className="text-deck-muted">Zastosować można po włączeniu „Etykiet w Gmailu” i wyłączeniu trybu próbnego.</p>}
            </>
          )}
        </>
      )}
    </div>
  )
}
