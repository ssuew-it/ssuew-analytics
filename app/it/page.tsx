import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { PanelIt, SzkieletIt } from '@/components/it/PanelIt'
import { Zgloszenia } from '@/components/it/Zgloszenia'
import { PodlaczGithub } from '@/components/it/PodlaczGithub'
import { TablicaIt } from '@/components/it/TablicaIt'
import { NaglowekEkranu } from '@/components/ui/NaglowekEkranu'
import { ktoNaStronie } from '@/lib/auth/naStronie'
import { dzisWarszawa } from '@/lib/czas'
import { naIso } from '@/lib/planer/trwanie'
import { itPodlaczone } from '@/lib/it/dane'
import { czytajItZKartami } from '@/lib/it/karty'
import { czytajZadania, czytajZgloszenia } from '@/lib/it/zespolDane'

const CHIP = 'inline-flex min-h-9 items-center rounded-md border border-white/10 px-3 text-[12px] text-deck-muted transition hover:border-deck-accent/40 hover:text-deck-text'

export default async function ItPage() {
  const kto = await ktoNaStronie()
  if (!kto) redirect('/login')
  if (kto.rola !== 'owner') redirect('/')
  return (
    <main className="mx-auto w-full max-w-[1360px] p-[clamp(16px,2.4vw,34px)]">
      <NaglowekEkranu tytul="Zespół IT" opis="Wybierz projekt, żeby otworzyć jego stronę, kod, wdrożenia i pliki.">
        <div className="flex flex-wrap gap-2">
          <Link href="/centrum" className={CHIP}>Ekran na telewizor</Link>
          <Link href="/status" className={CHIP}>Status stron</Link>
          <Link href="/it/dostepy" className={CHIP}>Dostępy</Link>
          <Link href="/it/odprawa" className={CHIP}>Odprawa</Link>
          <Link href="/it/wdrozenia" className={CHIP}>Dziennik wdrożeń</Link>
          <Link href="/it/zasady" className={CHIP}>Jak pracujemy</Link>
        </div>
      </NaglowekEkranu>
      <Suspense fallback={<div className="deck-card mb-3 h-40 animate-pulse rounded-lg" role="status" aria-label="Wczytuję tablicę" />}>
        <Tablica />
      </Suspense>
      {itPodlaczone() ? (
        <Suspense fallback={<SzkieletIt />}>
          <Dane />
        </Suspense>
      ) : (
        <PodlaczGithub />
      )}
      <div className="mt-3">
        <Suspense fallback={null}>
          <OdLudzi />
        </Suspense>
      </div>
    </main>
  )
}

async function Tablica() {
  const lista = await czytajZadania().catch((e) => {
    console.error('[it] tablica:', e)
    return null
  })
  if (!lista) return <p role="alert" className="mb-3 text-[12.5px] text-deck-danger">Nie udało się odczytać tablicy zadań - odśwież za chwilę.</p>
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
  const [repozytoria, zadania] = await Promise.all([
    czytajItZKartami().catch((e) => {
      console.error('[it] ekran:', e)
      return null
    }),
    czytajZadania().catch(() => []),
  ])
  if (!repozytoria) return <p role="alert" className="text-[12.5px] text-deck-danger">GitHub nie odpowiedział - odśwież za chwilę. Jeśli to się powtarza, token GITHUB_ODCZYT mógł wygasnąć.</p>
  return <PanelIt repozytoria={repozytoria} teraz={new Date().getTime()} naTablicy={zadania.flatMap((z) => (z.link && z.stan !== 'gotowe' ? [z.link] : []))} />
}
