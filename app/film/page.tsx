import { redirect } from 'next/navigation'
import { Film } from '@/components/film/Film'
import { ktoNaStronie } from '@/lib/auth/naStronie'
import { ujecia } from '@/lib/film/ujecia'
import { wybranyZakres, zakresyDoWyboru } from '@/lib/sprawozdanie/zakres'
import { pobierzBilans } from '@/lib/sprawozdanie/zrodla'

/** Podsumowanie okresu jako film. Tylko właściciel - liczby pochodzą też z Orbity i Skrzynki. */
export default async function FilmPage({ searchParams }: { searchParams: Promise<{ zakres?: string }> }) {
  const kto = await ktoNaStronie()
  if (!kto) redirect('/login')
  if (kto.rola !== 'owner') redirect('/')
  const teraz = new Date()
  const zakres = wybranyZakres((await searchParams).zakres, teraz)
  const bilans = await pobierzBilans(zakres, teraz)
  return <Film key={zakres.id} ujecia={ujecia(zakres, bilans)} zawiodly={bilans.zawiodly} zakresy={zakresyDoWyboru(teraz).map(({ id, nazwa }) => ({ id, nazwa }))} zakres={zakres.id} />
}
