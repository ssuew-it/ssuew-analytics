import { redirect } from 'next/navigation'
import { Prezentacja } from '@/components/prezentacja/Prezentacja'
import { pobierzArkusz, pobierzPlaner } from '@/lib/asystent/dane'
import { ktoNaStronie } from '@/lib/auth/naStronie'
import { dzisWarszawa } from '@/lib/czas'
import { biezacySemestr } from '@/lib/planer/semestry'
import { sceny } from '@/lib/prezentacja/sceny'

/** Liczby z Analityki na rzutnik. Dostępna też zarządowi - pokazuje to samo, co Analityka i Planer. */
export default async function PrezentacjaPage() {
  const kto = await ktoNaStronie()
  if (!kto) redirect('/login')
  const teraz = new Date()
  const [arkusz, planer] = await Promise.all([pobierzArkusz(), pobierzPlaner(biezacySemestr(teraz).id, 'board')])
  // Projekty i Członkowie nie zasilają żadnej planszy.
  const zawiodly = [...arkusz.zawiodly.filter((n) => ['Rekrutacje', 'Retencja', 'KPI'].includes(n)), ...(planer.ok ? [] : ['Sesja Operacyjna'])]
  return <Prezentacja sceny={sceny(arkusz, planer, dzisWarszawa(teraz))} zawiodly={zawiodly} />
}
