import { redirect } from 'next/navigation'
import { AdresyOdprawy } from '@/components/it/AdresyOdprawy'
import { NaglowekEkranu } from '@/components/ui/NaglowekEkranu'
import { ktoNaStronie } from '@/lib/auth/naStronie'
import { itPodlaczone } from '@/lib/it/dane'
import { czytajItZKartami } from '@/lib/it/karty'
import { htmlOdprawy, tematOdprawy, zlozOdprawe } from '@/lib/it/odprawa'
import { czytajAdresyOdprawy, sprawyZespolu } from '@/lib/it/zespolDane'

/** Podgląd dokładnie tego maila, który wyjdzie w poniedziałek, i lista odbiorców. */
export default async function OdprawaPage() {
  const kto = await ktoNaStronie()
  if (!kto) redirect('/login')
  if (kto.rola !== 'owner') redirect('/')
  const teraz = new Date()
  const dane = itPodlaczone()
    ? await Promise.all([czytajAdresyOdprawy(), czytajItZKartami(), sprawyZespolu(teraz)]).catch((e) => {
        console.error('[it] odprawa:', e)
        return null
      })
    : undefined
  const odprawa = dane ? zlozOdprawe(dane[1], dane[2], teraz) : null
  return (
    <main className="mx-auto w-full max-w-[820px] p-[clamp(16px,2.4vw,34px)]">
      <NaglowekEkranu tytul="Poniedziałkowa odprawa IT" opis="Krótki mail do zespołu: co wdrożono, co padło i co czeka" />
      {dane === undefined && <p className="text-[13px] text-deck-muted">Najpierw podłącz GitHub na ekranie Zespół IT.</p>}
      {dane === null && <p role="alert" className="text-[12.5px] text-deck-danger">Nie udało się zebrać danych - odśwież za chwilę.</p>}
      {dane && odprawa && (
        <>
          <AdresyOdprawy adresy={dane[0]} />
          <h2 className="mb-2 mt-5 text-[13.5px] font-medium">Podgląd: {tematOdprawy(odprawa)}</h2>
          <iframe title="Podgląd odprawy" sandbox="allow-popups" srcDoc={htmlOdprawy(odprawa, (process.env.SKRZYNKA_ADRES ?? '').replace(/\/+$/, '')).replace('<head>', '<head><base target="_blank">')} className="h-[640px] w-full rounded-lg border border-white/10 bg-white" />
        </>
      )}
    </main>
  )
}
