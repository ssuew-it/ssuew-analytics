import { Cloud, Code2, Database, FileSpreadsheet, FileText, Flame, GitBranch, Globe, HardDrive, Link2, Mail, PenTool, type LucideIcon } from 'lucide-react'
import { NAZWY_USLUG, type Narzedzie, type Usluga } from '@/lib/it/uslugi'

const WYGLAD: Record<Usluga, { Ikona: LucideIcon; kolor: string }> = {
  strona: { Ikona: Globe, kolor: '#2EE6A6' },
  github: { Ikona: GitBranch, kolor: '#E6EDF3' },
  vercel: { Ikona: Cloud, kolor: '#9FB4D0' },
  supabase: { Ikona: Database, kolor: '#4FD18B' },
  firebase: { Ikona: Flame, kolor: '#F2A65A' },
  dysk: { Ikona: HardDrive, kolor: '#7FB2FF' },
  arkusz: { Ikona: FileSpreadsheet, kolor: '#5CCB8A' },
  dokument: { Ikona: FileText, kolor: '#7FB2FF' },
  skrypt: { Ikona: Code2, kolor: '#8B9CF6' },
  resend: { Ikona: Mail, kolor: '#C7CFDA' },
  figma: { Ikona: PenTool, kolor: '#F08A7A' },
  link: { Ikona: Link2, kolor: '#94A3B8' },
}

/** Kafle do otwierania narzędzi projektu. `male` - same ikony, do karty projektu. */
export function Narzedzia({ repo, lista, male = false }: { repo: string; lista: Narzedzie[]; male?: boolean }) {
  return (
    <ul aria-label={`Narzędzia ${repo}`} className={male ? 'flex flex-wrap gap-1.5' : 'grid grid-cols-2 gap-2 sm:grid-cols-3'}>
      {lista.map((n) => {
        const { Ikona, kolor } = WYGLAD[n.usluga]
        // Własna nazwa linku nie mówi, dokąd prowadzi - usługa stoi pod nią.
        const pod = n.ogolne ? 'strona główna usługi' : n.nazwa === NAZWY_USLUG[n.usluga] ? null : NAZWY_USLUG[n.usluga]
        return (
          <li key={n.usluga + n.url} className="min-w-0">
            <a
              href={n.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={male ? `${n.nazwa}: ${repo}` : undefined}
              title={male ? n.nazwa : undefined}
              style={{ '--usluga': kolor } as React.CSSProperties}
              className={`it-narzedzie ${male ? 'h-10 w-10 justify-center' : 'min-h-14 gap-2.5 px-3 py-2'}`}
            >
              <Ikona size={male ? 17 : 20} aria-hidden="true" className="shrink-0" style={{ color: kolor }} />
              {!male && (
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium text-deck-text">{n.nazwa}</span>
                  {pod && <span className="block truncate text-[11.5px] text-deck-muted">{pod}</span>}
                </span>
              )}
            </a>
          </li>
        )
      })}
    </ul>
  )
}
