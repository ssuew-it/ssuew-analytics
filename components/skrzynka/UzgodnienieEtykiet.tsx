'use client'
import { useState } from 'react'
import { klientSkrzynki } from '@/lib/skrzynka/klient'
import { ETYKIETY_STATUSOW, linkGmail } from '@/lib/skrzynka/widok'
import type { PozycjaUzgodnienia } from '@/lib/skrzynka/typy'

const PARTIA = 20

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

  async function sprawdz() {
    setTrwa(true)
    setBlad(null)
    setStan(null)
    try {
      setRaport(await klientSkrzynki.raportUzgodnienia())
      setBez(new Set())
    } catch (e) {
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
      for (let i = 0; i < wybrane.length; i += PARTIA) {
        setStan(`Uzgadniam: ${i} z ${wybrane.length}`)
        await klientSkrzynki.uzgodnij(wybrane.slice(i, i + PARTIA).map((p) => p.id))
      }
      // Ponowny raport zamiast „gotowe”: pokazuje, czy naprawdę nic nie zostało.
      const po = await klientSkrzynki.raportUzgodnienia()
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
      <p className="text-deck-muted">Sprawdza Odebrane i otwarte sprawy i pokazuje, które etykiety by się zmieniły. Samo sprawdzenie niczego nie zmienia.</p>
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
