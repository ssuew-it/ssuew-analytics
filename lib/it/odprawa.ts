import { dzisWarszawa } from '@/lib/czas'
import { escapujHtml } from '@/lib/dziennik/eksport'
import { PREFIKS_TEMATU_IT } from '@/lib/nadzis/tresc'
import type { Data } from '@/lib/planer/trwanie'
import { krotkaNazwa } from '@/lib/status/uslugi'
import { sprawyIt, type AwariaIt, type RepoIt, type SprawaIt } from './model'
import { dziennikWdrozen, type WpisWdrozenia } from './wdrozenia'

const TYDZIEN_MS = 7 * 86_400_000
const MAKS_WDROZEN = 25

export interface OdprawaIt {
  dzis: Data
  wdrozone: WpisWdrozenia[]
  awarie: AwariaIt[]
  sprawy: SprawaIt[]
}

export function trwanieAwarii(a: AwariaIt): string {
  if (a.do === null) return 'nadal nie działa'
  const min = Math.max(1, Math.round((a.do - a.od) / 60_000))
  return `nie działała ${min < 60 ? `${min} min` : min < 2880 ? `${Math.round(min / 60)} godz.` : `${Math.round(min / 1440)} dni`}`
}

/** Tydzień Zespołu IT: co weszło, co padło, co czeka. */
export function zlozOdprawe(repozytoria: RepoIt[], zespol: SprawaIt[], teraz: Date): OdprawaIt {
  const od = teraz.getTime() - TYDZIEN_MS
  return {
    dzis: dzisWarszawa(teraz),
    wdrozone: dziennikWdrozen(repozytoria, teraz.getTime()).flatMap((d) => d.wpisy).filter((w) => w.kiedy >= od).slice(0, MAKS_WDROZEN),
    awarie: repozytoria.flatMap((r) => r.awarie).filter((a) => (a.do ?? Infinity) >= od),
    sprawy: [...zespol, ...sprawyIt(repozytoria, teraz.getTime())],
  }
}

const dwie = (n: number) => String(n).padStart(2, '0')
export const tematOdprawy = (o: OdprawaIt) => `${PREFIKS_TEMATU_IT}: odprawa ${dwie(o.dzis.dzien)}.${dwie(o.dzis.miesiac)}`

const PUSTE = { sprawy: 'Nic nie zalega.', wdrozone: 'W tym tygodniu nic nowego.' }
const adresSprawy = (s: SprawaIt, deck: string) => (s.url.startsWith('/') ? deck + s.url : s.url)

export function tekstOdprawy(o: OdprawaIt, deck: string): string {
  const lista = (t: string, w: string[], puste?: string) => (w.length || puste ? `${t}\n${w.length ? w.map((x) => `- ${x}`).join('\n') : puste}` : '')
  return [
    lista('DO ZROBIENIA', o.sprawy.map((s) => `${s.tytul} (${s.szczegol})\n  ${adresSprawy(s, deck)}`), PUSTE.sprawy),
    lista('AWARIE', o.awarie.map((a) => `${krotkaNazwa(a.projekt)}: ${trwanieAwarii(a)}`)),
    lista('WDROŻONE', o.wdrozone.map((w) => `${krotkaNazwa(w.repo)}: ${w.tekst}`), PUSTE.wdrozone),
    'Kod i zadania: https://github.com/ssuew-it',
  ].filter(Boolean).join('\n\n')
}

/** Style w atrybutach - programy pocztowe wycinają arkusze stylów. */
export function htmlOdprawy(o: OdprawaIt, deck: string): string {
  const e = escapujHtml
  const sekcja = (t: string, kolor: string, w: string[], puste?: string) =>
    w.length || puste ? `<p style="margin:22px 0 6px;font-size:12px;font-weight:bold;color:${kolor}">${t}</p>${w.join('') || `<p style="margin:0;color:#5b6773">${puste}</p>`}` : ''
  const wiersz = (tytul: string, opis: string, url: string) =>
    `<p style="margin:0 0 10px"><a href="${e(url)}" style="color:#15202b;font-weight:bold;text-decoration:none">${e(tytul)}</a><br><span style="color:#5b6773;font-size:13px">${e(opis)}</span></p>`
  return (
    '<!doctype html><html lang="pl"><head><meta charset="utf-8"></head><body style="margin:0;padding:0;background:#ffffff">' +
    '<div style="max-width:560px;margin:0 auto;padding:20px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.45;color:#15202b">' +
    `<h1 style="margin:0;font-size:20px">Tydzień w Zespole IT</h1>` +
    sekcja('Do zrobienia', '#0b8f63', o.sprawy.map((s) => wiersz(s.tytul, s.szczegol, adresSprawy(s, deck))), PUSTE.sprawy) +
    sekcja('Awarie', '#c0392b', o.awarie.map((a) => wiersz(krotkaNazwa(a.projekt), trwanieAwarii(a), a.url))) +
    sekcja('Wdrożone', '#6b7785', o.wdrozone.map((w) => wiersz(w.tekst, `${krotkaNazwa(w.repo)} · ${w.autor}`, w.url)), PUSTE.wdrozone) +
    '<p style="margin:26px 0 0"><a href="https://github.com/ssuew-it" style="display:inline-block;background:#0b8f63;color:#ffffff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold">Otwórz GitHub</a></p>' +
    '</div></body></html>'
  )
}
