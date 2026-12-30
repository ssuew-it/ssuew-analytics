'use client'
import { useEffect, useState, type FormEvent } from 'react'
import { klientNaDzis, type OpisUrzadzenia } from '@/lib/nadzis/klient'
import { mozliwosc, nazwaUrzadzenia, toUrzadzenie, wlaczPowiadomienia, wylaczPowiadomienia, type Mozliwosc } from '@/lib/nadzis/przegladarka'
import type { UstawieniaNaDzis } from '@/lib/nadzis/ustawienia'

type Props = {
  ustawienia: UstawieniaNaDzis
  urzadzenia: OpisUrzadzenia[]
  /** Klucz publiczny powiadomień; `null` - nie dało się go odczytać. */
  klucz: string | null
}

const PRZYCISK = 'deck-button min-h-10 rounded-lg px-4 text-[12.5px] font-semibold disabled:opacity-50'
const DRUGI = 'deck-chip min-h-10 rounded-lg px-4 text-[12.5px] text-deck-muted transition hover:text-deck-text disabled:opacity-50'

export function UstawieniaPowiadomien({ ustawienia, urzadzenia, klucz }: Props) {
  const [zapisane, setZapisane] = useState(ustawienia)
  const [mail, setMail] = useState(ustawienia.mail)
  const [adres, setAdres] = useState(ustawienia.adres)
  const [lista, setLista] = useState(urzadzenia)
  const [mozna, setMozna] = useState<Mozliwosc | null>(null)
  const [moje, setMoje] = useState<string | null>(null)
  const [trwa, setTrwa] = useState(false)
  const [info, setInfo] = useState<{ tekst: string; blad: boolean } | null>(null)

  useEffect(() => {
    let zywy = true
    async function sprawdz() {
      const m = mozliwosc()
      const id = m === 'tak' ? await toUrzadzenie().catch(() => null) : null
      if (!zywy) return
      setMozna(m)
      setMoje(id)
    }
    void sprawdz()
    return () => {
      zywy = false
    }
  }, [])

  async function wykonaj(akcja: () => Promise<string>) {
    setTrwa(true)
    setInfo(null)
    try {
      setInfo({ tekst: await akcja(), blad: false })
    } catch (e) {
      setInfo({ tekst: (e as Error).message, blad: true })
    } finally {
      setTrwa(false)
    }
  }

  function zapiszMail(e: FormEvent) {
    e.preventDefault()
    void wykonaj(async () => {
      const u = await klientNaDzis.ustawienia({ mail, adres, alarm: zapisane.alarm, pr: zapisane.pr })
      setZapisane(u)
      setAdres(u.adres)
      return u.mail ? `Zapisane. Mail będzie przychodził na ${u.adres}.` : 'Zapisane. Poranny mail jest wyłączony.'
    })
  }

  // Zapisuje od razu i bierze zapisany mail, a nie to, co ktoś zaczął wpisywać wyżej.
  const przelaczPr = (pr: boolean) => wykonaj(async () => {
    setZapisane(await klientNaDzis.ustawienia({ ...zapisane, pr }))
    return pr ? 'Powiadomienia o PR włączone.' : 'Powiadomienia o PR wyłączone.'
  })
  const przelaczAlarm = (alarm: boolean) => wykonaj(async () => {
    setZapisane(await klientNaDzis.ustawienia({ ...zapisane, alarm }))
    return alarm ? 'Alarm o awariach włączony.' : 'Alarm o awariach wyłączony.'
  })

  const wlacz = () => wykonaj(async () => {
    const s = await wlaczPowiadomienia(klucz!)
    const u = await klientNaDzis.dodajUrzadzenie(nazwaUrzadzenia(), s)
    setLista((l) => [...l.filter((x) => x.id !== u.id), u])
    setMoje(u.id)
    return 'Powiadomienia włączone na tym urządzeniu. Wyślij próbę, żeby sprawdzić.'
  })

  const usun = (u: OpisUrzadzenia) => wykonaj(async () => {
    await klientNaDzis.usunUrzadzenie(u.id)
    if (u.id === moje) {
      await wylaczPowiadomienia().catch(() => {})
      setMoje(null)
    }
    setLista((l) => l.filter((x) => x.id !== u.id))
    return `${u.nazwa}: powiadomienia wyłączone.`
  })

  const proba = (kanal: 'mail' | 'telefon') => wykonaj(async () => {
    await klientNaDzis.proba(kanal)
    return kanal === 'mail' ? `Próba wysłana na ${zapisane.adres}.` : 'Próba wysłana - powiadomienie powinno zaraz przyjść.'
  })

  const wlaczoneTu = moje !== null && lista.some((u) => u.id === moje)

  return (
    <div className="grid max-w-2xl gap-4">
      {info && (
        <p role={info.blad ? 'alert' : 'status'} className={`text-[12.5px] ${info.blad ? 'text-deck-danger' : 'text-deck-accent'}`}>
          {info.tekst}
        </p>
      )}

      <form onSubmit={zapiszMail} className="deck-card rounded-lg p-[18px]">
        <h2 className="text-[15px] font-semibold">Poranny mail</h2>
        <p className="mt-1 text-[12.5px] leading-relaxed text-deck-muted">
          Lista „Na dziś” z odprawą, wysyłana z kontakt@ między 6:00 a 7:00 zimą, a latem godzinę później. Gdy nic nie czeka, mail nie przychodzi.
        </p>
        <label className="mt-4 block text-[12px] text-deck-muted">
          Adres
          <input
            type="email"
            value={adres}
            onChange={(e) => setAdres(e.target.value)}
            autoComplete="email"
            className="deck-input mt-1 block min-h-10 w-full rounded-lg px-3 text-[16px] sm:text-[13px]"
          />
        </label>
        <label className="mt-3 flex min-h-10 items-center gap-2.5 text-[13px]">
          <input type="checkbox" checked={mail} onChange={(e) => setMail(e.target.checked)} className="h-4 w-4 accent-deck-accent" />
          Wysyłaj codziennie rano
        </label>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="submit" disabled={trwa} className={PRZYCISK}>Zapisz</button>
          <button type="button" disabled={trwa || !zapisane.adres} onClick={() => void proba('mail')} className={DRUGI}>Wyślij próbę</button>
        </div>
      </form>

      <section aria-labelledby="telefon-tytul" className="deck-card rounded-lg p-[18px]">
        <h2 id="telefon-tytul" className="text-[15px] font-semibold">Powiadomienia na telefon</h2>
        <p className="mt-1 text-[12.5px] leading-relaxed text-deck-muted">
          Lista „Na dziś” przychodzi o tej samej porze co mail. Włącza się ją osobno na każdym urządzeniu.
        </p>

        <label className="mt-3 flex min-h-10 items-center gap-2.5 text-[13px]">
          <input type="checkbox" checked={zapisane.alarm} disabled={trwa} onChange={(e) => void przelaczAlarm(e.target.checked)} className="h-4 w-4 accent-deck-accent" />
          Alarm, gdy strona Samorządu przestanie działać i gdy wróci
        </label>
        <p className="mt-1 text-[12.5px] leading-relaxed text-deck-muted">Strażnik sprawdza strony co 15 minut, także w nocy. O awarii samego D.E.C.K. alarm da znać dopiero, gdy D.E.C.K. wróci.</p>
        <label className="mt-3 flex min-h-10 items-center gap-2.5 text-[13px]">
          <input type="checkbox" checked={zapisane.pr} disabled={trwa} onChange={(e) => void przelaczPr(e.target.checked)} className="h-4 w-4 accent-deck-accent" />
          Nowy PR do sprawdzenia, z nazwą systemu
        </label>

        {mozna === 'dodaj-do-ekranu' && (
          <div className="mt-4 text-[13px] leading-relaxed">
            <p>Na iPhonie powiadomienia działają dopiero po dodaniu D.E.C.K. do ekranu głównego:</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-deck-muted">
              <li>Otwórz tę stronę w Safari i stuknij Udostępnij.</li>
              <li>Wybierz „Do ekranu początkowego” i potwierdź.</li>
              <li>Otwórz DECK z ikony, zaloguj się i wróć tutaj.</li>
            </ol>
          </div>
        )}
        {mozna === 'nie' && (
          <p className="mt-4 text-[13px] text-deck-muted">Ta przeglądarka nie obsługuje powiadomień. iPhone potrzebuje systemu iOS 16.4 albo nowszego.</p>
        )}
        {mozna === 'tak' && klucz === null && (
          <p className="mt-4 text-[13px] text-deck-danger">Nie udało się przygotować powiadomień - odśwież stronę za chwilę.</p>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          {mozna === 'tak' && klucz !== null && !wlaczoneTu && (
            <button type="button" disabled={trwa} onClick={() => void wlacz()} className={PRZYCISK}>Włącz na tym urządzeniu</button>
          )}
          {lista.length > 0 && (
            <button type="button" disabled={trwa} onClick={() => void proba('telefon')} className={DRUGI}>Wyślij próbę</button>
          )}
        </div>

        {lista.length > 0 && (
          <ul aria-label="Urządzenia z powiadomieniami" className="mt-4 divide-y divide-white/8">
            {lista.map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-3 py-2 text-[13px]">
                <span>
                  {u.nazwa}
                  {u.id === moje && <span className="text-deck-muted"> (to urządzenie)</span>}
                </span>
                <button type="button" disabled={trwa} onClick={() => void usun(u)} aria-label={`Wyłącz: ${u.nazwa}`} className={DRUGI}>Wyłącz</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
