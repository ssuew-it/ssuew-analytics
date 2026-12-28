import Link from 'next/link'
import { redirect } from 'next/navigation'
import { DziennikWdrozen } from '@/components/it/DziennikWdrozen'
import { DrukujRaport } from '@/components/raport/DrukujRaport'
import { NaglowekEkranu } from '@/components/ui/NaglowekEkranu'
import { ktoNaStronie } from '@/lib/auth/naStronie'
import { czytajRepozytoria, itPodlaczone } from '@/lib/it/dane'
import { dziennikWdrozen } from '@/lib/it/wdrozenia'

/** Co zmieniło się na stronach - do pokazania zarządowi bez tłumaczenia z GitHuba. */
export default async function WdrozeniaPage() {
  const kto = await ktoNaStronie()
  if (!kto) redirect('/login')
  if (kto.rola !== 'owner') redirect('/')
  const repozytoria = itPodlaczone()
    ? await czytajRepozytoria().catch((e) => {
        console.error('[it] wdrożenia:', e)
        return null
      })
    : undefined
  return (
    <main className="raport mx-auto w-full max-w-[820px] p-[clamp(16px,2.4vw,34px)]">
      <NaglowekEkranu tytul="Dziennik wdrożeń" opis="Co trafiło na strony i do narzędzi Samorządu przez ostatnie 30 dni">
        <DrukujRaport />
      </NaglowekEkranu>
      {repozytoria === undefined ? (
        <p className="text-[13px] text-deck-muted">Najpierw podłącz GitHub na ekranie <Link href="/it" className="text-deck-accent underline underline-offset-2">Zespół IT</Link>.</p>
      ) : repozytoria === null ? (
        <p role="alert" className="text-[12.5px] text-deck-danger">GitHub nie odpowiedział - odśwież za chwilę.</p>
      ) : (
        <DziennikWdrozen dni={dziennikWdrozen(repozytoria, new Date().getTime())} />
      )}
    </main>
  )
}
