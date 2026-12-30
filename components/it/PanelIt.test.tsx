import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
const m = vi.hoisted(() => ({ zapisz: vi.fn(), refresh: vi.fn(), opisz: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: m.refresh }) }))
vi.mock('@/lib/it/klient', () => ({ klientIt: { zapiszKarte: m.zapisz, opiszPr: m.opisz } }))
import type { PrIt, RepoIt } from '@/lib/it/model'
import { DodatkiIt, PanelIt } from './PanelIt'
import { StronaSystemu } from './StronaSystemu'

const TERAZ = Date.parse('2026-12-28T12:00:00Z')
const DZIEN = 86_400_000
const repo = (n: Partial<RepoIt>): RepoIt => ({ nazwa: 'admin-os', url: 'https://github.com/ssuew-it/admin-os', strona: null, glowna: 'master', zmiana: TERAZ, testy: 'ok', pr: [], galezie: [], uciete: false, naStart: [], zmiany: [], vercel: null, awarie: [], ...n })
const pr = (n: Partial<PrIt>): PrIt => ({ nr: 6, tytul: 'Zakładka Taskowicze', url: 'https://x/6', autor: 'ola', od: TERAZ, stan: 'czeka', testy: 'ok', sha: 'a', ...n })
const dwa = [
  repo({ pr: [pr({})] }),
  repo({ nazwa: 'crmp-system', url: 'https://github.com/ssuew-it/crmp-system', pr: [pr({ nr: 7, tytul: 'Protokoły', url: 'https://x/7' })] }),
]
const klik = (n: string | RegExp) => act(async () => void fireEvent.click(screen.getByRole('button', { name: n })))
const kolejka = () => within(screen.getByRole('region', { name: /Czeka na Ciebie/ }))

beforeEach(() => {
  m.zapisz.mockReset().mockResolvedValue({ ok: true })
  m.opisz.mockReset()
  m.refresh.mockReset()
})

describe('PanelIt', () => {
  it('nowy PR od razu stoi w kolejce z nazwą systemu, a liczba zgadza się z listą', () => {
    render(<PanelIt repozytoria={dwa} teraz={TERAZ} />)
    const wiersze = kolejka().getAllByRole('listitem')
    expect(wiersze).toHaveLength(2)
    expect(screen.getByRole('heading', { name: /Czeka na Ciebie/ })).toHaveTextContent('2')
    const cra = wiersze.find((w) => w.textContent?.includes('Protokoły'))!
    expect(cra).toHaveTextContent('CRA · PR #7')
    expect(within(cra).getByRole('link', { name: 'Sprawdź: Protokoły, CRA' })).toHaveAttribute('href', 'https://x/7/files')
  })

  it('filtr zostawia jeden system', async () => {
    render(<PanelIt repozytoria={dwa} teraz={TERAZ} />)
    await klik(/^CRA/)
    expect(kolejka().getAllByRole('listitem')).toHaveLength(1)
    expect(kolejka().queryByText('Zakładka Taskowicze')).toBeNull()
  })

  it('PR z kartą na tablicy nie proponuje jej drugi raz', () => {
    render(<PanelIt repozytoria={dwa} teraz={TERAZ} naTablicy={['https://x/7']} />)
    expect(screen.getAllByRole('button', { name: /^Na tablicę/ })).toHaveLength(1)
  })

  it('opis asystenta widać tylko dla tej wersji zmian, inaczej można o niego poprosić', async () => {
    const opisy = { 'https://x/6': { zmiana: 'Dodaje zakładkę.', uwagi: ['Zmienia bazę'], sha: 'a' }, 'https://x/7': { zmiana: 'Stary opis.', uwagi: [], sha: 'dawny' } }
    render(<PanelIt repozytoria={dwa} teraz={TERAZ} opisy={opisy} />)
    expect(screen.getByText('Dodaje zakładkę.')).toBeInTheDocument()
    expect(screen.getByText('Zmienia bazę')).toBeInTheDocument()
    expect(screen.queryByText('Stary opis.')).toBeNull()
    m.opisz.mockRejectedValueOnce(new Error('Dzisiejszy limit się skończył'))
    await klik('Streść zmiany')
    expect(screen.getByRole('alert')).toHaveTextContent('Dzisiejszy limit')
    m.opisz.mockResolvedValueOnce({ zmiana: 'Nowy opis.', uwagi: [] })
    await klik('Streść zmiany')
    expect(m.opisz).toHaveBeenLastCalledWith('crmp-system', 7)
    expect(screen.getByText('Nowy opis.')).toBeInTheDocument()
  })

  it('spokój mówi wprost, a lista systemów prowadzi do ich stron', () => {
    render(<PanelIt repozytoria={[repo({})]} teraz={TERAZ} />)
    expect(screen.getByText(/Nic nie czeka/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /AdminOS.*działa/ })).toHaveAttribute('href', '/it/admin-os')
  })
})

describe('DodatkiIt', () => {
  it('zadania na start i zbędne gałęzie mówią, którego systemu dotyczą', () => {
    const g = { url: 'u', autor: 'ola', ostatni: TERAZ, maPr: false }
    render(<DodatkiIt repozytoria={[repo({ naStart: [{ nr: 7, tytul: 'Popraw stopkę', url: 'https://x/7' }], galezie: [{ ...g, nazwa: 'praca', wlasne: 3 }, { ...g, nazwa: 'stara', wlasne: 0 }] })]} />)
    expect(screen.getByRole('link', { name: 'Popraw stopkę' })).toHaveAttribute('href', 'https://x/7')
    expect(screen.getByRole('link', { name: 'AdminOS: otwórz listę gałęzi' })).toHaveAttribute('href', 'https://github.com/ssuew-it/admin-os/branches')
    expect(screen.getByText('stara')).toBeInTheDocument()
  })
  it('bez treści nie pokazuje pustych kratek', () => {
    expect(render(<DodatkiIt repozytoria={[repo({})]} />).container).toBeEmptyDOMElement()
  })
})

describe('StronaSystemu', () => {
  const strona = (r: RepoIt) => render(<StronaSystemu repo={r} repozytoria={[r, dwa[1]]} zadania={[]} opisy={{}} teraz={TERAZ} />)

  it('pokazuje tylko swoje sprawy, gałęzie w każdym stanie i dokumentację', () => {
    const g = { url: 'u', autor: 'ola', ostatni: TERAZ - DZIEN, maPr: false }
    strona(repo({ pr: [pr({ testy: 'blad' })], galezie: [{ ...g, nazwa: 'praca', wlasne: 3 }, { ...g, nazwa: 'stara', wlasne: 0 }, { ...g, nazwa: 'obca', wlasne: null }] }))
    expect(screen.queryByText('Protokoły')).toBeNull()
    expect(screen.getByText('kontrole nie przechodzą')).toBeInTheDocument()
    expect(screen.getByText('3 commity bez PR')).toBeInTheDocument()
    expect(screen.getByText('scalona, można usunąć')).toBeInTheDocument()
    expect(screen.getByText('nie da się porównać z główną')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Mapa modułów' })).toHaveAttribute('href', 'https://github.com/ssuew-it/admin-os/blob/HEAD/docs/PROJECT_CONTEXT.md')
  })

  it('karta projektu: wpisanie opiekuna i przegląd dzisiaj; błąd zostawia formularz', async () => {
    strona(repo({}))
    expect(screen.getByText('brak opiekuna')).toBeInTheDocument()
    await klik(/^Edytuj kartę/)
    fireEvent.change(screen.getByLabelText('Opiekun'), { target: { value: 'Ola' } })
    await klik('Dzisiaj')
    m.zapisz.mockRejectedValueOnce(new Error('Brak sieci'))
    await klik('Zapisz')
    expect(screen.getByRole('alert')).toHaveTextContent('Brak sieci')
    await klik('Zapisz')
    expect(m.zapisz).toHaveBeenLastCalledWith('admin-os', { opiekun: 'Ola', zastepca: '', przeglad: '2026-12-28', linki: [] })
    expect(m.refresh).toHaveBeenCalled()
    expect(screen.queryByLabelText('Opiekun')).toBeNull()
  })
})
