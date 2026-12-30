import { redirect } from 'next/navigation'
import { DrukujRaport } from '@/components/raport/DrukujRaport'
import { Raport } from '@/components/raport/Raport'
import { NaglowekEkranu } from '@/components/ui/NaglowekEkranu'
import { pobierzPlaner } from '@/lib/asystent/dane'
import { ktoNaStronie } from '@/lib/auth/naStronie'
import { dzisWarszawa } from '@/lib/czas'
import { czytajDecyzje } from '@/lib/nadzis/dane'
import { pobierzNaDzis, zapytajModuly } from '@/lib/nadzis/zrodla'
import { semestrMiesiaca } from '@/lib/planer/semestry'
import { przesunDate } from '@/lib/planer/trwanie'
import { DNI_TYGODNIA, krotka, raportTygodnia } from '@/lib/raport/tydzien'

export default async function RaportPage() {
  const kto = await ktoNaStronie()
  if (!kto) redirect('/login')
  if (kto.rola !== 'owner') redirect('/')

  const teraz = new Date()
  const dzis = dzisWarszawa(teraz)
  const od = przesunDate(dzis, 1 - DNI_TYGODNIA)
  const moduly = zapytajModuly(teraz)
  // Na początku semestru miniony tydzień leży jeszcze w poprzednim, a
  // `pobierzPlaner` zawsze dokłada następny.
  const semestr = semestrMiesiaca({ m: od.miesiac, y: od.rok })
  const zmiana = semestr.id !== semestrMiesiaca({ m: dzis.miesiac, y: dzis.rok }).id
  const [zadania, planer, liczniki, strony, naDzis, decyzje] = await Promise.all([
    moduly.zadania,
    zmiana ? pobierzPlaner(semestr.id, 'owner') : moduly.planer,
    moduly.liczniki,
    moduly.strony,
    pobierzNaDzis(teraz, moduly).catch((e) => {
      console.error('[raport] na dziś:', e)
      return null
    }),
    czytajDecyzje().catch((e) => {
      console.error('[raport] decyzje:', e)
      return null
    }),
  ])
  const r = raportTygodnia({ dzis, zadania, planer, liczniki, strony, naDzis, decyzje })
  return (
    <main className="raport mx-auto w-full max-w-[1100px] p-[clamp(16px,2.4vw,34px)]">
      <NaglowekEkranu tytul="Raport tygodnia" opis={`${krotka(r.od)}-${krotka(r.do)}.${r.do.rok}, Samorząd Studentów UEW`}>
        <DrukujRaport />
      </NaglowekEkranu>
      <Raport r={r} />
    </main>
  )
}
