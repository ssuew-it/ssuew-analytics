import Image from 'next/image'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Logotyp } from '@/components/ui/Logotyp'
import { odmiana } from '@/lib/asystent/fakty'
import { OPISY_STANU, type Planeta } from '@/lib/it/konstelacja'
import { krotkaNazwa } from '@/lib/status/uslugi'
import { Narzedzia } from './Narzedzia'

const miejsce = (i: number, ile: number) => {
  const kat = ((-90 + (i * 360) / ile) * Math.PI) / 180
  // Zaokrąglone, bo serwer i przeglądarka różnią się na ostatnich cyfrach.
  return { x: Number((50 + 38 * Math.cos(kat)).toFixed(2)), y: Number((46 + 37 * Math.sin(kat)).toFixed(2)) }
}
const spraw = (n: number) => odmiana(n, ['sprawa', 'sprawy', 'spraw'])

/** Systemy jako konstelacja i lista. Kliknięcie w obu miejscach otwiera stronę systemu. */
export function MapaIt({ planety }: { planety: Planeta[] }) {
  if (!planety.length) return null
  return (
    <section aria-labelledby="it-systemy" className="deck-card it-niebo grid rounded-lg lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      {/* Lista obok mówi to samo i więcej, więc czytnik ekranu nie musi przechodzić przez mapę. */}
      <div className="it-mapa" aria-hidden="true">
        <svg className="absolute inset-0 h-full w-full">
          <ellipse cx="50%" cy="46%" rx="38%" ry="37%" className="it-orbita" />
          {planety.map((x, i) => {
            const m = miejsce(i, planety.length)
            return <line key={x.nazwa} x1="50%" y1="46%" x2={`${m.x}%`} y2={`${m.y}%`} className="it-linia" data-stan={x.stan} data-czeka={x.sprawy > 0 || undefined} />
          })}
        </svg>
        <div className="it-slonce"><Image src="/logotypy/sygnet.svg" alt="" width={30} height={34} unoptimized /></div>
        {planety.map((x, i) => {
          const m = miejsce(i, planety.length)
          return (
            <Link key={x.nazwa} href={`/it/${x.nazwa}`} tabIndex={-1} className="it-planeta" data-stan={x.stan} style={{ left: `${m.x}%`, top: `${m.y}%` }}>
              <span className="it-tarcza"><Logotyp projekt={x.nazwa} className="logotyp-stan h-full w-full" />{x.sprawy > 0 && <span className="it-licznik">{x.sprawy}</span>}</span>
              <span className="it-nazwa">{krotkaNazwa(x.nazwa)}</span>
            </Link>
          )
        })}
      </div>
      <div className="border-t border-white/8 py-3 lg:border-l lg:border-t-0">
        <h2 id="it-systemy" className="px-[18px] pb-1.5 pt-1.5 text-[15px] font-semibold">Systemy</h2>
        <ul>
          {planety.map((x) => (
            <li key={x.nazwa} className="it-system" data-stan={x.stan}>
              <Link href={`/it/${x.nazwa}`} className="flex min-w-0 flex-1 items-center gap-3 py-2">
                <Logotyp projekt={x.nazwa} className="h-8 w-8" />
                <span className="min-w-0">
                  <span className="block truncate text-[13.5px] font-medium text-deck-text">{krotkaNazwa(x.nazwa)}</span>
                  <span className="block truncate text-[12px] text-deck-muted"><span className="it-stan">{OPISY_STANU[x.stan]}</span>{x.opiekun && ` · ${x.opiekun}`}</span>
                </span>
                {x.sprawy > 0 && <span className="ml-auto shrink-0 text-[12px] text-deck-warn">{spraw(x.sprawy)}</span>}
                <ChevronRight size={15} aria-hidden="true" className={`shrink-0 text-deck-muted ${x.sprawy > 0 ? '' : 'ml-auto'}`} />
              </Link>
              {/* Na telefonie zabierałyby miejsce nazwie; są na stronie systemu. */}
              <div className="hidden sm:block">
                <Narzedzia repo={krotkaNazwa(x.nazwa)} lista={x.narzedzia.filter((n) => n.usluga === 'strona' || n.usluga === 'github' || n.usluga === 'vercel')} male />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
