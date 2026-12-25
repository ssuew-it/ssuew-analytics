import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { ktoNaStronie } from '@/lib/auth/naStronie'
import { czytajUstawieniaNaDzis, kluczePowiadomien, urzadzenia } from '@/lib/nadzis/dane'
import { UstawieniaPowiadomien } from '@/components/powiadomienia/UstawieniaPowiadomien'

export default async function PowiadomieniaPage() {
  const kto = await ktoNaStronie()
  if (!kto) redirect('/login')
  if (kto.rola !== 'owner') redirect('/')

  const wLogi = (nazwa: string) => (e: unknown) => {
    console.error(`[na dziś] ${nazwa}:`, e)
    return null
  }
  const [ustawienia, lista, klucze] = await Promise.all([
    czytajUstawieniaNaDzis().catch(wLogi('ustawienia')),
    urzadzenia().catch(wLogi('urządzenia')),
    kluczePowiadomien().catch(wLogi('klucze')),
  ])

  return (
    <main className="mx-auto w-full max-w-[1360px] p-[clamp(16px,2.4vw,34px)]">
      <header className="mb-5">
        <Link
          href="/"
          className="mb-2 inline-flex min-h-9 items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-deck-muted transition hover:text-deck-text"
        >
          <ArrowLeft size={12} /> DECK
        </Link>
        <h1 className="text-lg font-semibold text-deck-text">Powiadomienia</h1>
      </header>
      {ustawienia ? (
        // Do przeglądarki idzie tylko klucz publiczny i nazwy urządzeń.
        <UstawieniaPowiadomien
          ustawienia={ustawienia}
          urzadzenia={(lista ?? []).map(({ id, nazwa, dodane }) => ({ id, nazwa, dodane }))}
          klucz={klucze?.publiczny ?? null}
        />
      ) : (
        // Pusty formularz zapisany przez pomyłkę skasowałby prawdziwy adres.
        <p className="text-[13px] text-deck-muted">Nie udało się wczytać ustawień - odśwież stronę za chwilę.</p>
      )}
    </main>
  )
}
