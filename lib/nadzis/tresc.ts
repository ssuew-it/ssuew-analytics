import { odmiana, type NajblizszeWydarzenie } from '@/lib/asystent/fakty'
import type { Odprawa } from '@/lib/asystent/odprawa'
import { escapujHtml } from '@/lib/dziennik/eksport'
import type { Data } from '@/lib/planer/trwanie'
import type { Pilnosc, PozycjaNaDzis } from './lista'

/** Stały początek tematu: po nim synchronizacja skrzynki poznaje własne maile i nie robi z nich spraw. */
export const PREFIKS_TEMATU = 'Na dziś w D.E.C.K.'
/** Poniedziałkowa odprawa Zespołu IT - z tego samego powodu. */
export const PREFIKS_TEMATU_IT = 'Zespół IT w D.E.C.K.'

export interface DanePoranne {
  dzis: Data
  /** Adres aplikacji bez ukośnika na końcu. */
  adres: string
  pozycje: PozycjaNaDzis[]
  /** Dzisiejsze wydarzenia z Planera. */
  wydarzenia: NajblizszeWydarzenie[]
  odprawa: Odprawa | null
}

const NAGLOWKI: Record<Pilnosc, string> = { pilne: 'Pilne', dzis: 'Dziś', wkrotce: 'Wkrótce' }
const PILNOSCI: Pilnosc[] = ['pilne', 'dzis', 'wkrotce']

const dwie = (n: number) => String(n).padStart(2, '0')
const sprawy = (n: number) => odmiana(n, ['sprawa', 'sprawy', 'spraw'])

export function tematMaila(d: DanePoranne): string {
  return `${PREFIKS_TEMATU}: ${sprawy(d.pozycje.length)} (${dwie(d.dzis.dzien)}.${dwie(d.dzis.miesiac)})`
}

const grupy = (d: DanePoranne) =>
  PILNOSCI.map((p) => ({ naglowek: NAGLOWKI[p], pozycje: d.pozycje.filter((x) => x.pilnosc === p) })).filter((g) => g.pozycje.length)

export function tekstMaila(d: DanePoranne): string {
  const czesci = grupy(d).map(
    (g) => `${g.naglowek.toUpperCase()}\n${g.pozycje.map((p) => `- ${p.tytul}${p.szczegol ? ` (${p.szczegol})` : ''}\n  ${d.adres}${p.link}`).join('\n')}`,
  )
  if (d.wydarzenia.length) czesci.push(`W KALENDARZU\n${d.wydarzenia.map((w) => `- ${w.kiedy} ${w.tytul}`).join('\n')}`)
  if (d.odprawa) czesci.push(`ODPRAWA\n${[d.odprawa.podsumowanie, ...d.odprawa.dzis.map((x) => `- ${x}`)].join('\n')}`)
  czesci.push(`Otwórz kokpit: ${d.adres}/\nUstawienia powiadomień: ${d.adres}/powiadomienia`)
  return czesci.join('\n\n')
}

const KOLORY: Record<Pilnosc, string> = { pilne: '#c0392b', dzis: '#0b8f63', wkrotce: '#6b7785' }

/** HTML na stylach w atrybutach - programy pocztowe wycinają arkusze stylów. */
export function htmlMaila(d: DanePoranne): string {
  const e = escapujHtml
  const naglowek = (t: string, kolor: string) =>
    `<p style="margin:22px 0 6px;font-size:12px;font-weight:bold;color:${kolor}">${e(t)}</p>`
  const lista = PILNOSCI.map((p) => {
    const pozycje = d.pozycje.filter((x) => x.pilnosc === p)
    if (!pozycje.length) return ''
    return naglowek(NAGLOWKI[p], KOLORY[p]) + pozycje.map((x) =>
      `<p style="margin:0 0 10px"><a href="${e(d.adres + x.link)}" style="color:#15202b;font-weight:bold;text-decoration:none">${e(x.tytul)}</a>` +
      `${x.szczegol ? `<br><span style="color:#5b6773;font-size:13px">${e(x.szczegol)}</span>` : ''}</p>`).join('')
  }).join('')
  const kalendarz = d.wydarzenia.length
    ? naglowek('W kalendarzu', KOLORY.wkrotce) + d.wydarzenia.map((w) => `<p style="margin:0 0 6px"><b>${e(w.kiedy)}</b> ${e(w.tytul)}</p>`).join('')
    : ''
  const odprawa = d.odprawa
    ? naglowek('Odprawa', KOLORY.wkrotce) + `<p style="margin:0 0 8px">${e(d.odprawa.podsumowanie)}</p>` +
      (d.odprawa.dzis.length ? `<ul style="margin:0;padding-left:18px">${d.odprawa.dzis.map((x) => `<li>${e(x)}</li>`).join('')}</ul>` : '')
    : ''
  return (
    '<!doctype html><html lang="pl"><head><meta charset="utf-8"></head><body style="margin:0;padding:0">' +
    '<div style="max-width:560px;margin:0 auto;padding:20px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.45;color:#15202b">' +
    `<h1 style="margin:0;font-size:20px">${e(sprawy(d.pozycje.length))} na dziś</h1>${lista}${kalendarz}${odprawa}` +
    `<p style="margin:26px 0 0"><a href="${e(d.adres)}/" style="display:inline-block;background:#0b8f63;color:#ffffff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold">Otwórz kokpit</a></p>` +
    `<p style="margin:18px 0 0;font-size:12px;color:#5b6773"><a href="${e(d.adres)}/powiadomienia" style="color:#5b6773">Ustawienia powiadomień</a></p>` +
    '</div></body></html>'
  )
}

export interface TrescPowiadomienia {
  tytul: string
  tresc: string
  link: string
  /** Liczba na ikonie aplikacji. */
  ile: number
  /** Powiadomienia z tym samym tagiem zastępują się na telefonie; bez niego - lista „Na dziś”. */
  tag?: string
}

const WIDOCZNE = 3

export function trescPowiadomienia(pozycje: PozycjaNaDzis[]): TrescPowiadomienia {
  const reszta = pozycje.length - WIDOCZNE
  const linie = pozycje.slice(0, WIDOCZNE).map((p) => p.tytul)
  if (reszta > 0) linie.push(`i jeszcze ${reszta}`)
  return { tytul: `${sprawy(pozycje.length)} na dziś`, tresc: linie.join('\n'), link: '/', ile: pozycje.length }
}
