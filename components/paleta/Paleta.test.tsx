import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { czytajSzkic } from '@/lib/paleta/szkic'

const push = vi.fn()
const auth = vi.hoisted(() => ({ rola: 'owner' as 'owner' | 'board' | null }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
vi.mock('@/lib/auth/useAuth', () => ({ useAuth: () => auth }))
import { Paleta, otworzPalete } from './Paleta'

const INDEKS = { wpisy: [{ tytul: 'Budżet na lato', opis: 'Dziennik Stratega', link: '/dziennik?dzial=cykl' }], zawiodly: [] as string[] }
const pole = () => screen.getByRole('combobox')
const wpisz = (t: string) => fireEvent.change(pole(), { target: { value: t } })
const otworz = () => act(async () => { fireEvent.keyDown(window, { key: 'k', ctrlKey: true }) })

beforeEach(() => {
  push.mockReset()
  auth.rola = 'owner'
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(INDEKS))))
})
afterEach(() => vi.unstubAllGlobals())

describe('Paleta', () => {
  it('Ctrl+K otwiera, Enter przenosi do znalezionej treści', async () => {
    render(<Paleta />)
    await otworz()
    expect(pole()).toHaveFocus()
    wpisz('budzet')
    fireEvent.keyDown(pole(), { key: 'Enter' })
    expect(push).toHaveBeenCalledWith('/dziennik?dzial=cykl')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('„dodaj ... 12 marca” otwiera formularz w Planerze, tytuł nie trafia do adresu', async () => {
    render(<Paleta />)
    await otworz()
    wpisz('dodaj Zebranie zarządu 12 marca 2027')
    fireEvent.keyDown(pole(), { key: 'Enter' })
    expect(push).toHaveBeenCalledWith(expect.stringMatching(/^\/planer\?semestr=2026L&miesiac=2027-03&nowe=12&raz=\d+$/))
    expect(czytajSzkic()).toBe('Zebranie zarządu')
  })

  it('strzałki wybierają, Esc zamyka', async () => {
    render(<Paleta />)
    await act(async () => otworzPalete())
    fireEvent.keyDown(pole(), { key: 'ArrowDown' })
    expect(screen.getAllByRole('option')[1]).toHaveAttribute('aria-selected', 'true')
    fireEvent.keyDown(pole(), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('bez logowania skrót nic nie robi', async () => {
    auth.rola = null
    render(<Paleta />)
    await otworz()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('mówi, którego modułu zabrakło', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ wpisy: [], zawiodly: ['Skrzynka'] }))))
    render(<Paleta />)
    await otworz()
    expect(screen.getByRole('status')).toHaveTextContent('Bez treści z: Skrzynka')
  })
})
