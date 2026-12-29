'use client'
import { useEffect, useState } from 'react'
import { fetchZSesja } from '@/lib/auth/odnow'
import { bladOdpowiedzi } from '@/lib/bladOdpowiedzi'
import type { StanKopii } from '@/lib/kopia/kopia'
import { pelnaData } from '@/lib/skrzynka/widok'

async function pytaj(init?: RequestInit): Promise<StanKopii> {
  const res = await fetchZSesja('/api/kopia', init)
  if (!res.ok) throw await bladOdpowiedzi(res)
  return res.json()
}

/** Cotygodniowa kopia D.E.C.K.: kiedy była ostatnia, zrobienie od ręki i pobranie pliku. */
export function KopiaCalosci({ przycisk }: { przycisk: string }) {
  const [stan, setStan] = useState<StanKopii | null>(null)
  const [blad, setBlad] = useState<string | null>(null)
  const [trwa, setTrwa] = useState(false)

  useEffect(() => {
    let aktywny = true
    pytaj().then((s) => aktywny && setStan(s), (e: Error) => aktywny && setBlad(e.message))
    return () => {
      aktywny = false
    }
  }, [])

  async function zrob() {
    setTrwa(true)
    setBlad(null)
    try {
      setStan(await pytaj({ method: 'POST' }))
    } catch (e) {
      setBlad((e as Error).message)
    } finally {
      setTrwa(false)
    }
  }

  const problem = blad ?? stan?.blad
  return (
    <div className="space-y-2">
      {stan && (
        <p className="text-deck-text">
          {stan.kiedy === null ? 'Kopii jeszcze nie było.' : <>Ostatnia kopia: {pelnaData(stan.kiedy)}{stan.link && <> - <a href={stan.link} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">otwórz na Dysku</a></>}</>}
        </p>
      )}
      {stan?.folder && (
        <p className="text-deck-muted">
          Kopie są w folderze <a href={stan.folder} target="_blank" rel="noopener noreferrer" className="text-deck-text underline underline-offset-2">DECK - kopie</a>. Możesz go przeciągnąć na Dysku, gdzie chcesz, na przykład obok arkusza projektu - następne kopie trafią tam same.
        </p>
      )}
      {problem && <p role="alert" className="text-deck-danger">{problem}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={zrob} disabled={trwa} className={przycisk}>{trwa ? 'Zapisuję…' : 'Zrób kopię teraz'}</button>
        <a href="/api/kopia?plik=1" className={`${przycisk} inline-flex`}>Pobierz plik</a>
      </div>
    </div>
  )
}
