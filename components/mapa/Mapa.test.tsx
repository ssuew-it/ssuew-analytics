import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Pilnosc, PozycjaNaDzis } from '@/lib/nadzis/lista'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
import { Mapa, MapaZDanymi } from './Mapa'

const p = (id: string, pilnosc: Pilnosc): PozycjaNaDzis => ({ id, obszar: 'skrzynka', pilnosc, tytul: id, link: '/skrzynka' })

beforeEach(() => { push.mockReset(); vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('Mapa', () => {
  it('księżyc na każdą sprawę, planeta mówi ile ich jest', () => {
    render(<Mapa pozycje={[p('a', 'pilne'), p('b', 'dzis'), p('c', 'dzis')]} />)
    expect(screen.getAllByTestId('ksiezyc')).toHaveLength(3)
    expect(screen.getByRole('link', { name: 'Skrzynka: 3 sprawy, w tym pilne: 1' })).toHaveAttribute('href', '/skrzynka')
    expect(screen.getByRole('link', { name: 'Orbita: czysto' })).toBeInTheDocument()
  })
  it('kliknięcie najpierw wlatuje, potem otwiera moduł', () => {
    render(<Mapa pozycje={[]} />)
    fireEvent.click(screen.getByRole('link', { name: /Skrzynka/ }))
    expect(push).not.toHaveBeenCalled()
    vi.advanceTimersByTime(700)
    expect(push).toHaveBeenCalledWith('/skrzynka')
  })
  it('awaria źródeł to nie „czysto”', async () => {
    await act(async () => { render(<MapaZDanymi pozycje={Promise.resolve(null)} />) })
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /czysto/ })).toBeNull()
  })
})
