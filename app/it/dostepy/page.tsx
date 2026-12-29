import { redirect } from 'next/navigation'
import { RejestrDostepow } from '@/components/it/RejestrDostepow'
import { NaglowekEkranu } from '@/components/ui/NaglowekEkranu'
import { ktoNaStronie } from '@/lib/auth/naStronie'
import { dzisWarszawa } from '@/lib/czas'
import { czytajDostepy } from '@/lib/it/zespolDane'
import { naIso } from '@/lib/planer/trwanie'

export default async function DostepyPage() {
  const kto = await ktoNaStronie()
  if (!kto) redirect('/login')
  if (kto.rola !== 'owner') redirect('/')
  const lista = await czytajDostepy().catch((e) => {
    console.error('[it] dostępy:', e)
    return null
  })
  return (
    <main className="mx-auto w-full max-w-[1080px] p-[clamp(16px,2.4vw,34px)]">
      <NaglowekEkranu tytul="Rejestr dostępów" opis="Kto ma dostęp do kont, domen i usług oraz co kiedy wygasa" />
      {lista
        ? <RejestrDostepow lista={lista} dzis={naIso(dzisWarszawa(new Date()))} />
        : <p role="alert" className="text-[12.5px] text-deck-danger">Nie udało się odczytać rejestru - odśwież za chwilę.</p>}
    </main>
  )
}
