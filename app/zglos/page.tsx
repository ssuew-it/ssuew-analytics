import type { Metadata } from 'next'
import Link from 'next/link'
import { FormularzZgloszenia } from '@/components/it/FormularzZgloszenia'

export const metadata: Metadata = {
  title: 'Zgłoś problem ze stroną - Samorząd Studentów UEW',
  description: 'Coś nie działa na stronie Samorządu? Napisz, zajmie się tym Zespół IT.',
}

/** Bez logowania - dla działaczy i studentów. */
export default function ZglosPage() {
  return (
    <main className="mx-auto w-full max-w-[680px] px-4 py-10 sm:py-14">
      <p className="text-[13px] text-deck-accent">Zespół IT Samorządu Studentów UEW</p>
      <h1 className="mt-2 text-3xl font-semibold leading-tight sm:text-4xl">Coś nie działa? Napisz nam</h1>
      <p className="mb-7 mt-3 text-[15px] leading-relaxed text-deck-muted">Wystarczy minuta, bez zakładania konta.</p>
      <FormularzZgloszenia />
      <p className="mt-5 text-[13.5px] text-deck-muted">Chcesz sprawdzić, czy to większa awaria? Zobacz <Link href="/status" className="text-deck-text underline underline-offset-2 hover:text-deck-accent">stan stron Samorządu</Link>.</p>
    </main>
  )
}
