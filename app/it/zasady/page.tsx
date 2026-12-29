import { redirect } from 'next/navigation'
import { DrukujRaport } from '@/components/raport/DrukujRaport'
import { NaglowekEkranu } from '@/components/ui/NaglowekEkranu'
import { ktoNaStronie } from '@/lib/auth/naStronie'
import { PIERWSZY_DZIEN, ZASADY_IT } from '@/lib/it/zasady'

/** Do wydrukowania albo wysłania osobie, która dołącza do zespołu. */
export default async function ZasadyItPage() {
  const kto = await ktoNaStronie()
  if (!kto) redirect('/login')
  if (kto.rola !== 'owner') redirect('/')
  return (
    <main className="raport mx-auto w-full max-w-[820px] p-[clamp(16px,2.4vw,34px)]">
      <NaglowekEkranu tytul="Jak pracuje Zespół IT" opis="Zasady dla wszystkich projektów Samorządu, na jedną stronę">
        <DrukujRaport />
      </NaglowekEkranu>
      <section className="deck-card raport-karta mb-3 rounded-lg p-[18px]">
        <h2 className="text-[15px] font-semibold">Pierwszy dzień w zespole</h2>
        <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-[13.5px] leading-relaxed text-deck-muted">
          {PIERWSZY_DZIEN.map((p) => <li key={p}>{p}</li>)}
        </ol>
      </section>
      <ul className="grid gap-3">
        {ZASADY_IT.map((z) => (
          <li key={z.tytul} className="deck-card raport-karta rounded-lg p-[18px]">
            <h2 className="text-[15px] font-semibold">{z.tytul}</h2>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-deck-muted">{z.tekst}</p>
          </li>
        ))}
      </ul>
    </main>
  )
}
