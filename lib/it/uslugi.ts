import { DOKUMENTACJA } from './dokumentacja'
import type { RepoIt } from './model'

export type Usluga = 'strona' | 'github' | 'vercel' | 'supabase' | 'firebase' | 'dysk' | 'arkusz' | 'dokument' | 'skrypt' | 'resend' | 'figma' | 'link'

export const NAZWY_USLUG: Record<Usluga, string> = {
  strona: 'Strona', github: 'GitHub', vercel: 'Vercel', supabase: 'Supabase', firebase: 'Firebase', dysk: 'Dysk Google', arkusz: 'Arkusz',
  dokument: 'Dokument', skrypt: 'Apps Script', resend: 'Resend', figma: 'Figma', link: 'Link',
}

const HOSTY: [host: string, usluga: Usluga][] = [
  ['github.com', 'github'], ['vercel.com', 'vercel'], ['supabase.com', 'supabase'], ['console.firebase.google.com', 'firebase'],
  ['drive.google.com', 'dysk'], ['script.google.com', 'skrypt'], ['resend.com', 'resend'], ['figma.com', 'figma'],
]

/** Tylko https i bez hasła w adresie - link wpisuje człowiek, a klika cały zespół. */
export function bezpiecznyLink(s: string): string | null {
  if (!URL.canParse(s.trim())) return null
  const u = new URL(s.trim())
  return u.protocol === 'https:' && !u.username && !u.password ? u.href : null
}

export function rozpoznaj(url: string): Usluga {
  const { hostname, pathname } = new URL(url)
  if (hostname === 'docs.google.com') return pathname.startsWith('/spreadsheets') ? 'arkusz' : 'dokument'
  return HOSTY.find(([h]) => hostname === h || hostname.endsWith(`.${h}`))?.[1] ?? 'link'
}

/** Panele, do których prowadzimy, dopóki nikt nie wpisał linku do konkretnego projektu. */
const PANELE: Partial<Record<Usluga, string>> = {
  supabase: 'https://supabase.com/dashboard/projects', firebase: 'https://console.firebase.google.com/', dysk: 'https://drive.google.com/', resend: 'https://resend.com/emails',
}

export interface Narzedzie {
  nazwa: string
  url: string
  usluga: Usluga
  /** Ogólny panel usługi, nie konkretny projekt. */
  ogolne?: boolean
}

/** Wszystko, co trzeba mieć pod ręką przy projekcie - w kolejności używania. */
export function narzedziaProjektu(r: RepoIt): Narzedzie[] {
  const wpisane = (r.karta?.linki ?? []).map((l): Narzedzie => ({ ...l, usluga: rozpoznaj(l.url) }))
  const strona = DOKUMENTACJA[r.nazwa]?.strona ?? r.strona
  const ogolne = (DOKUMENTACJA[r.nazwa]?.uslugi ?? []).flatMap((u): Narzedzie[] => {
    const url = PANELE[u]
    return url && !wpisane.some((w) => w.usluga === u) ? [{ nazwa: NAZWY_USLUG[u], url, usluga: u, ogolne: true }] : []
  })
  return [
    ...(strona ? [{ nazwa: 'Strona', url: strona, usluga: 'strona' as const }] : []),
    { nazwa: 'GitHub', url: r.url, usluga: 'github' },
    ...(r.vercel ? [{ nazwa: 'Vercel', url: r.vercel, usluga: 'vercel' as const }] : []),
    ...wpisane,
    ...ogolne,
  ]
}
