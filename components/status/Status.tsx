import Link from 'next/link'
import { Logotyp } from '@/components/ui/Logotyp'
import { odmiana } from '@/lib/asystent/fakty'
import { godzinaWarszawa } from '@/lib/czas'
import { trwanieAwarii } from '@/lib/it/odprawa'
import { procent, type StanUslugi, type Status as Dane, type UslugaStatusu } from '@/lib/status/model'
import { czasOdpowiedzi } from '@/lib/status/puls'
import { NAZWY_GRUP, USLUGI, type GrupaUslug } from '@/lib/status/uslugi'

const NAGLOWKI: Record<StanUslugi, string> = { dziala: 'Wszystkie systemy działają', awaria: 'Część systemów nie działa', nieznany: 'Nie mamy świeżych pomiarów' }
const STANY: Record<StanUslugi, string> = { dziala: 'Działa', awaria: 'Nie działa', nieznany: 'Brak danych' }
const LINK = 'underline-offset-4 hover:text-deck-accent hover:underline'
const data = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long' })
const chwila = (ms: number) => new Date(ms).toLocaleString('pl-PL', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Warsaw' })

function podNaglowkiem(s: Dane | null): string {
  if (!s) return 'Nie udało się pobrać pomiarów. Odśwież stronę za kilka minut.'
  const o = s.sprawdzono ? godzinaWarszawa(new Date(s.sprawdzono)) : null
  if (s.ogolny === 'awaria') return 'Zespół IT ma już tę awarię w swoim dzienniku, nie trzeba jej zgłaszać.'
  return s.ogolny === 'dziala' ? `Ostatnie sprawdzenie o ${o}.` : 'Automat sprawdzający strony chwilowo milczy. Same strony mogą działać normalnie.'
}

/** `null` - nie udało się pobrać pomiarów. Zostają same adresy, bez żadnych twierdzeń. */
export function Status({ status }: { status: Dane | null }) {
  const stan = status?.ogolny ?? 'nieznany'
  return (
    <main className="mx-auto w-full max-w-[860px] px-4 py-10 sm:py-14">
      <p className="text-[13px] text-deck-muted">Samorząd Studentów UEW</p>
      <section className="st-hero mt-3 rounded-xl p-6 sm:p-8" data-stan={stan}>
        <div className="flex items-center gap-5">
          <span className="st-kropka" aria-hidden="true" />
          <h1 className="text-[26px] font-semibold leading-tight sm:text-4xl">{NAGLOWKI[stan]}</h1>
        </div>
        <p className="mt-3 text-[15px] leading-relaxed text-deck-muted">{podNaglowkiem(status)}</p>
      </section>

      {(Object.keys(NAZWY_GRUP) as GrupaUslug[]).map((g) => (
        <section key={g} className="mt-9" aria-labelledby={`st-${g}`}>
          <h2 id={`st-${g}`} className="text-[17px] font-semibold">{NAZWY_GRUP[g]}</h2>
          <ul className="mt-1 divide-y divide-white/8">
            {status
              ? status.uslugi.filter((u) => u.grupa === g).map((u) => <Usluga key={u.id} u={u} />)
              : USLUGI.filter((u) => u.grupa === g).map((u) => <li key={u.id} className="py-3"><a href={u.adres} className={`flex items-center gap-3 text-[15px] font-medium ${LINK}`}><Logotyp projekt={u.id} className="h-9 w-9" />{u.nazwa}</a></li>)}
          </ul>
        </section>
      ))}
      {status && <p className="mt-2 text-[12.5px] text-deck-muted">Jeden pasek to jeden dzień. Szare dni są sprzed 29 grudnia 2026, gdy zaczęliśmy mierzyć.</p>}

      {status && (
        <section className="mt-10" aria-labelledby="st-historia">
          <h2 id="st-historia" className="text-[17px] font-semibold">Ostatnie awarie</h2>
          {status.historia.length ? (
            <ul className="mt-3 grid gap-3">
              {status.historia.map((a) => (
                <li key={a.nr}>
                  <p className="text-[15px] font-medium">{a.nazwa}: <span className={a.do === null ? 'text-deck-danger' : 'font-normal'}>{trwanieAwarii(a)}</span></p>
                  <p className="text-[13px] text-deck-muted">od {chwila(a.od)}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[14px] text-deck-muted">Od początku pomiarów nie było żadnej.</p>
          )}
        </section>
      )}
      <p className="mt-10 text-[14px] text-deck-muted">Coś nie działa, a tu tego nie widać? <Link href="/zglos" className="text-deck-text underline underline-offset-4 hover:text-deck-accent">Napisz do Zespołu IT</Link>.</p>
    </main>
  )
}

function Usluga({ u }: { u: UslugaStatusu }) {
  const wolno = u.stan === 'dziala' && u.puls?.zwalnia
  const zAwaria = u.dni.filter((d) => d.stan === 'awaria').length
  return (
    <li className="py-4" data-stan={wolno ? 'wolno' : u.stan}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <a href={u.adres} className={`flex items-center gap-3 text-[15px] font-medium ${LINK}`}><Logotyp projekt={u.id} className="h-9 w-9" />{u.nazwa}</a>
        <p className="text-[13px] text-deck-muted"><span className="it-stan">{wolno ? 'Działa wolniej niż zwykle' : STANY[u.stan]}</span>{u.puls && ` · odpowiada w ${czasOdpowiedzi(u.puls.ms)}`} · dostępność {procent(u.dostepnosc)}</p>
      </div>
      <div className="st-dni" role="img" aria-label={zAwaria ? `Ostatnie 60 dni: ${odmiana(zAwaria, ['dzień', 'dni', 'dni'])} z awarią` : 'Ostatnie 60 dni bez zapisanej awarii'}>
        {u.dni.map((d) => <span key={d.dzien} data-stan={d.stan} title={`${data(d.dzien)}: ${d.stan === 'brak' ? 'jeszcze bez pomiarów' : d.stan === 'awaria' ? `nie działało ${Math.max(1, d.minuty)} min` : 'bez awarii'}`} />)}
      </div>
    </li>
  )
}
