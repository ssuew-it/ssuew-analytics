import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { PorownanieOdpraw } from '@/components/deck/PorownanieOdpraw'
import { NaglowekEkranu } from '@/components/ui/NaglowekEkranu'
import { czytajWariant } from '@/lib/asystent/dane'
import { ktoNaStronie } from '@/lib/auth/naStronie'

export const metadata: Metadata = { title: 'Porównanie modeli' }

export default async function PorownaniePage() {
  const kto = await ktoNaStronie()
  if (!kto) redirect('/login')
  if (kto.rola !== 'owner') redirect('/')
  const wybrany = await czytajWariant().catch(() => 'szybki' as const)
  return (
    <main className="mx-auto w-full max-w-[1280px] p-[clamp(16px,2.4vw,34px)]">
      <NaglowekEkranu tytul="Który model ma układać odprawy?" opis="Oba dostają te same dane. Porównaj i wybierz - próba niczego nie zmienia w kokpicie." />
      <PorownanieOdpraw wybrany={wybrany} />
    </main>
  )
}
