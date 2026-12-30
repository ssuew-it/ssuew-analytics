import { Suspense } from 'react'
import { after } from 'next/server'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { DodatkiIt, PanelIt, SzkieletIt } from '@/components/it/PanelIt'
import { Zgloszenia } from '@/components/it/Zgloszenia'
import { PodlaczGithub } from '@/components/it/PodlaczGithub'
import { TablicaIt } from '@/components/it/TablicaIt'
import { NaglowekEkranu } from '@/components/ui/NaglowekEkranu'
import { ktoNaStronie } from '@/lib/auth/naStronie'
import { dzisWarszawa } from '@/lib/czas'
import { naIso } from '@/lib/planer/trwanie'
import { itPodlaczone } from '@/lib/it/dane'
import { czytajItZKartami } from '@/lib/it/karty'
import type { ZadanieIt } from '@/lib/it/zadania'
import { czytajOpisy } from '@/lib/it/opisPrDane'
import { dopilnujPr } from '@/lib/it/prDane'
import { czytajZadania, czytajZgloszenia } from '@/lib/it/zespolDane'

const CHIP = 'inline-flex min-h-9 items-center rounded-md border border-white/10 px-3 text-[12px] text-deck-muted transition hover:border-deck-accent/40 hover:text-deck-text'

export default async function ItPage() {
  const kto = await ktoNaStronie()
  if (!kto) redirect('/login')
  if (kto.rola !== 'owner') redirect('/')
  return (
    <main className="mx-auto w-full max-w-[1360px] p-[clamp(16px,2.4vw,34px)]">
      <NaglowekEkranu tytul="Zespół IT" opis="Co czeka na decyzję, w którym systemie i kto nad czym pracuje.">
        <div className="flex flex-wrap gap-2">
          <Link href="/centrum" className={CHIP}>Ekran na telewizor</Link>
          <Link href="/status" className={CHIP}>Status stron</Link>
          <Link href="/it/dostepy" className={CHIP}>Dostępy</Link>
          <Link href="/it/odprawa" className={CHIP}>Odprawa</Link>
          <Link href="/it/wdrozenia" className={CHIP}>Dziennik wdrożeń</Link>
          <Link href="/it/zasady" className={CHIP}>Jak pracujemy</Link>
        </div>
      </NaglowekEkranu>
      {itPodlaczone() ? (
        <Suspense fallback={<SzkieletIt />}>
          <Dane />
        </Suspense>
      ) : (
        <PodlaczGithub />
      )}
      <div className="mt-3 grid gap-3">
        <Suspense fallback={null}><OdLudzi /></Suspense>
        <Suspense fallback={<div className="deck-card h-40 animate-pulse rounded-lg" role="status" aria-label="Wczytuję tablicę" />}>
          <Tablica />
        </Suspense>
        {itPodlaczone() && <Suspense fallback={null}><Dodatki /></Suspense>}
      </div>
    </main>
  )
}

async function Tablica() {
  const lista = await czytajZadania().catch((e) => {
    console.error('[it] tablica:', e)
    return null
  })
  if (!lista) return <p role="alert" className="text-[12.5px] text-deck-danger">Nie udało się odczytać tablicy zadań - odśwież za chwilę.</p>
  const teraz = new Date()
  return <TablicaIt lista={lista} dzis={naIso(dzisWarszawa(teraz))} teraz={teraz.getTime()} />
}

async function OdLudzi() {
  const lista = await czytajZgloszenia().catch((e) => {
    console.error('[it] zgłoszenia:', e)
    return null
  })
  return lista ? <Zgloszenia lista={lista} /> : <p role="alert" className="text-[12.5px] text-deck-danger">Nie udało się odczytać zgłoszeń - odśwież za chwilę.</p>
}

async function Dane() {
  const [repozytoria, zadania, opisy] = await Promise.all([
    czytajItZKartami().catch((e) => {
      console.error('[it] ekran:', e)
      return null
    }),
    czytajZadania().catch(() => []),
    czytajOpisy().catch(() => ({})),
  ])
  if (!repozytoria) return <p role="alert" className="text-[12.5px] text-deck-danger">GitHub nie odpowiedział - odśwież za chwilę. Jeśli to się powtarza, token GITHUB_ODCZYT mógł wygasnąć.</p>
  const teraz = new Date().getTime()
  // Budzik robi to co kwadrans; tu tylko po to, żeby scalony przed chwilą PR nie czekał na niego.
  after(() => dopilnujPr(repozytoria, teraz).catch((e) => console.error('[it] PR na tablicy:', e)))
  return <PanelIt repozytoria={repozytoria} teraz={teraz} naTablicy={linki(zadania)} opisy={opisy} />
}

const linki = (zadania: ZadanieIt[]) => zadania.flatMap((z) => (z.link && z.stan !== 'gotowe' ? [z.link] : []))

async function Dodatki() {
  const [repozytoria, zadania] = await Promise.all([czytajItZKartami().catch(() => null), czytajZadania().catch(() => [])])
  return repozytoria && <DodatkiIt repozytoria={repozytoria} naTablicy={linki(zadania)} />
}
