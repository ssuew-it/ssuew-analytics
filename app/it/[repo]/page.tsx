import { notFound, redirect } from 'next/navigation'
import { StronaSystemu } from '@/components/it/StronaSystemu'
import { Powrot } from '@/components/ui/NaglowekEkranu'
import { ktoNaStronie } from '@/lib/auth/naStronie'
import { itPodlaczone } from '@/lib/it/dane'
import { czytajItZKartami } from '@/lib/it/karty'
import { czytajOpisy } from '@/lib/it/opisPrDane'
import { czytajZadania } from '@/lib/it/zespolDane'

/** Strona jednego systemu Zespołu IT. */
export default async function SystemPage({ params }: { params: Promise<{ repo: string }> }) {
  const kto = await ktoNaStronie()
  if (!kto) redirect('/login')
  if (kto.rola !== 'owner') redirect('/')
  if (!itPodlaczone()) redirect('/it')
  const nazwa = decodeURIComponent((await params).repo)
  const [repozytoria, zadania, opisy] = await Promise.all([
    czytajItZKartami().catch((e) => {
      console.error('[it] system:', e)
      return null
    }),
    czytajZadania().catch(() => []),
    czytajOpisy().catch(() => ({})),
  ])
  const repo = repozytoria?.find((r) => r.nazwa === nazwa)
  if (repozytoria && !repo) notFound()
  return (
    <main className="mx-auto w-full max-w-[1360px] p-[clamp(16px,2.4vw,34px)]">
      <Powrot href="/it" nazwa="Zespół IT" />
      {repozytoria && repo ? (
        <StronaSystemu repo={repo} repozytoria={repozytoria} zadania={zadania} opisy={opisy} teraz={new Date().getTime()} />
      ) : (
        <p role="alert" className="text-[12.5px] text-deck-danger">GitHub nie odpowiedział - odśwież za chwilę.</p>
      )}
    </main>
  )
}
