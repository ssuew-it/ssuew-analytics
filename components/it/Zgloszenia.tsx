'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { klientIt } from '@/lib/it/klient'
import { RODZAJE_ZGLOSZEN, adresZgloszenia, nazwaProjektu, type Zgloszenie } from '@/lib/it/zgloszenia'

const PRZYCISK = 'inline-flex min-h-9 items-center rounded-md border border-white/10 px-2.5 text-[12px] text-deck-muted transition hover:border-deck-accent/40 hover:text-deck-text disabled:opacity-50'

/** Zgłoszenia z publicznego formularza `/zglos`. */
export function Zgloszenia({ lista }: { lista: Zgloszenie[] }) {
  const router = useRouter()
  const [pytam, setPytam] = useState<string | null>(null)
  const [trwa, setTrwa] = useState(false)
  const [blad, setBlad] = useState<string | null>(null)

  async function zamknij(id: string) {
    setTrwa(true)
    setBlad(null)
    try {
      await klientIt.zamknijZgloszenie(id)
      setPytam(null)
      router.refresh()
    } catch (e) {
      setBlad((e as Error).message)
    } finally {
      setTrwa(false)
    }
  }

  return (
    <section className="deck-card rounded-lg p-[18px]" aria-labelledby="it-zgloszenia">
      <h2 id="it-zgloszenia" className="text-[15px] font-semibold">Zgłoszenia od ludzi</h2>
      {lista.length === 0 ? (
        <p className="mt-1.5 text-[13px] text-deck-muted">Nic nie czeka. Formularz działa bez logowania pod adresem <a href="/zglos" className="text-deck-accent underline underline-offset-2">/zglos</a> - możesz go podlinkować w stopkach stron.</p>
      ) : (
        <ul className="mt-1 divide-y divide-white/8">
          {lista.map((z) => {
            const github = adresZgloszenia(z)
            return (
              <li key={z.id} className="py-3">
                <p className="text-[12px] text-deck-muted">
                  <span className={z.rodzaj === 'nie-dziala' ? 'text-deck-danger' : 'text-deck-text'}>{RODZAJE_ZGLOSZEN[z.rodzaj]}</span> · {nazwaProjektu(z.projekt)} · {new Date(z.kiedy).toLocaleString('pl-PL', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Warsaw' })}
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words text-[13.5px]">{z.opis}</p>
                {z.kontakt && <p className="mt-1 break-words text-[12.5px] text-deck-muted">Kontakt: {z.kontakt}</p>}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {pytam === z.id ? (
                    <>
                      <span className="text-[12.5px]">Usunąć zgłoszenie razem z kontaktem?</span>
                      <button type="button" disabled={trwa} onClick={() => zamknij(z.id)} className={`${PRZYCISK} text-deck-danger`}>{trwa ? 'Usuwam…' : 'Usuń'}</button>
                      <button type="button" onClick={() => setPytam(null)} className={PRZYCISK}>Zostaw</button>
                    </>
                  ) : (
                    <>
                      {github && <a href={github} target="_blank" rel="noopener noreferrer" className={PRZYCISK}>Przenieś na GitHuba</a>}
                      <button type="button" onClick={() => setPytam(z.id)} className={PRZYCISK}>Załatwione</button>
                    </>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {lista.length > 0 && <p className="mt-2 text-[12px] text-deck-muted">GitHub jest publiczny. Przed wysłaniem sprawdź, czy w opisie nie ma nazwisk ani adresów. Kontaktu nie przenosimy.</p>}
      {blad && <p role="alert" className="mt-2 text-[12.5px] text-deck-danger">{blad}</p>}
    </section>
  )
}
