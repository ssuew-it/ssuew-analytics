import { redirect } from 'next/navigation'
import { Sprawozdanie } from '@/components/sprawozdanie/Sprawozdanie'
import { ktoNaStronie } from '@/lib/auth/naStronie'
import { szkic } from '@/lib/sprawozdanie/szkic'
import { wybranyZakres, zakresyDoWyboru } from '@/lib/sprawozdanie/zakres'
import { czytajPoprawki, pobierzBilans } from '@/lib/sprawozdanie/zrodla'

/** Szkic sprawozdania za semestr albo rok, do poprawienia i druku. Tylko właściciel. */
export default async function SprawozdaniePage({ searchParams }: { searchParams: Promise<{ zakres?: string }> }) {
  const kto = await ktoNaStronie()
  if (!kto) redirect('/login')
  if (kto.rola !== 'owner') redirect('/')
  const teraz = new Date()
  const zakres = wybranyZakres((await searchParams).zakres, teraz)
  const [bilans, poprawki] = await Promise.all([
    pobierzBilans(zakres, teraz),
    czytajPoprawki(zakres.id).catch((e) => {
      console.error('[sprawozdanie] poprawki:', e)
      return null
    }),
  ])
  return (
    <Sprawozdanie
      key={zakres.id} zakres={{ id: zakres.id, nazwa: zakres.nazwa, trwa: zakres.trwa }} zakresy={zakresyDoWyboru(teraz).map(({ id, nazwa }) => ({ id, nazwa }))}
      szkic={szkic(zakres, bilans)} poprawki={poprawki} zawiodly={bilans.zawiodly}
    />
  )
}
