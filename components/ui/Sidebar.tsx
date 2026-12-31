'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Brain,
  CalendarClock,
  FolderKanban,
  GitBranch,
  LayoutDashboard,
  LineChart,
  Network,
  Plus,
  Sparkles,
  UserRound,
  Users,
} from 'lucide-react'
import { LogoMark } from './LogoMark'

export const NAV = [
  { href: '/analytics', label: 'Przegląd', icon: LayoutDashboard },
  { href: '/analytics/rekrutacje', label: 'Rekrutacje', icon: BarChart3 },
  { href: '/analytics/retencja', label: 'Retencja', icon: Activity },
  { href: '/analytics/czlonkowie', label: 'Członkowie', icon: Users },
  { href: '/analytics/kpi', label: 'KPI', icon: LineChart },
  { href: '/analytics/komisje', label: 'Komisje', icon: Network },
  { href: '/analytics/projekty', label: 'Projekty', icon: FolderKanban },
  { href: '/analytics/nabory', label: 'Nabory', icon: CalendarClock },
  { href: '/analytics/lejek', label: 'Lejek', icon: GitBranch },
  { href: '/analytics/korelacje', label: 'Korelacje', icon: Brain },
  { href: '/analytics/prognozy', label: 'Prognozy', icon: Sparkles },
  { href: '/analytics/alerty', label: 'Alerty', icon: AlertTriangle },
] as const

export function Sidebar() {
  const pathname = usePathname()
  return (
    <aside className="sticky top-0 hidden h-screen w-[224px] shrink-0 border-r border-white/10 bg-deck-bg-deep/70 p-3 flex-col gap-2 backdrop-blur-2xl md:flex">
      {/* Ten sam znak co w kokpicie - Analityka to moduł D.E.C.K., nie osobna aplikacja. */}
      <Link href="/" aria-label="Kokpit D.E.C.K." className="deck-card mb-2 rounded-lg p-3 transition hover:border-deck-accent/35">
        <div className="flex items-center gap-3">
          <LogoMark />
          <div>
            <div className="text-[15px] font-extrabold leading-none tracking-[0.22em] text-deck-text">D.E.C.K.</div>
            <div className="mt-1.5 font-mono text-[9.5px] uppercase tracking-[0.16em] text-deck-muted">moduł 01 · analityka</div>
          </div>
        </div>
      </Link>
      <Link
        href="/"
        className="deck-row mb-1 flex items-center gap-2 rounded-lg px-3 py-2 text-[11px] text-deck-muted transition hover:text-deck-text"
      >
        <ArrowLeft size={14} />
        Kokpit
      </Link>
      {NAV.map((item) => {
        const active = pathname === item.href
        const Icon = item.icon
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`group relative text-xs px-3 py-1.5 rounded-lg flex items-center gap-3 transition-all duration-200 ${
              active
                ? 'text-deck-accent bg-deck-accent/12 border border-deck-accent/35 shadow-[0_10px_26px_rgba(46,230,166,0.12)]'
                : 'text-deck-muted border border-transparent hover:text-deck-text hover:bg-white/[0.045]'
            }`}
          >
            <span className={`grid h-7 w-7 place-items-center rounded-md transition-colors ${active ? 'bg-deck-accent text-deck-bg-deep' : 'bg-white/[0.055] text-deck-muted group-hover:text-deck-text'}`}>
              <Icon size={15} strokeWidth={2.1} />
            </span>
            {item.label}
            {active && <span className="absolute right-2 h-1.5 w-1.5 rounded-full bg-deck-accent shadow-[0_0_18px_rgba(46,230,166,0.9)]" />}
          </Link>
        )
      })}
      <Link
        href="/analytics/wpis"
        className="deck-button mt-auto flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold"
      >
        <Plus size={15} />
        Wpisz dane
      </Link>
      <div className="flex items-center gap-2 px-2 pt-2 text-[10px] text-deck-muted">
        <UserRound size={12} />
        Dane wewnętrzne zarządu
      </div>
    </aside>
  )
}

/** Nazwa bieżącej zakładki do nagłówka - zamiast „Kokpit analityczny” na każdej. */
export function nazwaZakladki(pathname: string): string {
  if (pathname === '/analytics/wpis') return 'Wpisz dane'
  return NAV.find((n) => n.href === pathname)?.label ?? 'Analityka'
}

/** Zakładki na wąskim ekranie: boczny pasek (224 px) zjadał tam ponad pół ekranu. */
export function ZakladkiMobilne() {
  const pathname = usePathname()
  const pozycje = [{ href: '/', label: 'Kokpit' }, ...NAV, { href: '/analytics/wpis', label: 'Wpisz dane' }]
  return (
    <nav aria-label="Moduły analityki" className="-mx-4 flex basis-full gap-1 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:hidden [&::-webkit-scrollbar]:hidden">
      {pozycje.map((p) => {
        const active = pathname === p.href
        return (
          <Link
            key={p.href}
            href={p.href}
            aria-current={active ? 'page' : undefined}
            className={`flex shrink-0 items-center gap-1 rounded-lg border px-3 py-1.5 text-[11px] transition ${
              active
                ? 'border-deck-accent/35 bg-deck-accent/12 text-deck-accent'
                : 'border-white/10 text-deck-muted hover:text-deck-text'
            }`}
          >
            {p.href === '/' && <ArrowLeft size={12} />}
            {p.label}
          </Link>
        )
      })}
    </nav>
  )
}
