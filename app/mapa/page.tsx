import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { Mapa, MapaZDanymi } from '@/components/mapa/Mapa'
import { NaglowekEkranu } from '@/components/ui/NaglowekEkranu'
import { ktoNaStronie } from '@/lib/auth/naStronie'
import { pobierzNaDzis } from '@/lib/nadzis/zrodla'

export default async function MapaPage() {
  const kto = await ktoNaStronie()
  if (!kto) redirect('/login')
  if (kto.rola !== 'owner') redirect('/')

  // Bez `await`: planety są od razu, księżyce dolatują z danymi.
  const pozycje = pobierzNaDzis(new Date()).catch((e) => {
    console.error('[mapa]', e)
    return null
  })
  return (
    <main className="mx-auto w-full max-w-[1360px] p-[clamp(16px,2.4vw,34px)]">
      <NaglowekEkranu tytul="Mapa Samorządu" opis="Każdy księżyc to otwarta sprawa. Im pilniejsza, tym bliżej planety i czerwieńsza." />
      <Suspense fallback={<Mapa pozycje={null} />}>
        <MapaZDanymi pozycje={pozycje} />
      </Suspense>
    </main>
  )
}
