import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Scena } from '@/lib/prezentacja/sceny'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
vi.mock('@/components/deck/TloLogowania', () => ({ TloLogowania: () => null }))
import { Prezentacja } from './Prezentacja'

const S: Scena[] = [
  { id: 'start', nad: 'SSUEW', tytul: 'Stan organizacji' },
  { id: 'z', nad: 'Rekrutacja', tytul: 'Zgłoszenia', liczba: { wartosc: 100, miejsca: 0, jednostka: 'zgłoszeń' } },
]
const klawisz = (key: string) => fireEvent.keyDown(window, { key })

describe('Prezentacja', () => {
  it('strzałki przełączają plansze i zatrzymują się na końcach', () => {
    render(<Prezentacja sceny={S} zawiodly={[]} />)
    klawisz('ArrowLeft')
    expect(screen.getByRole('heading')).toHaveTextContent('Stan organizacji')
    klawisz('ArrowRight')
    klawisz('ArrowRight')
    expect(screen.getByRole('heading')).toHaveTextContent('Zgłoszenia')
    expect(screen.getByText('2 / 2')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Następna plansza' })).toBeDisabled()
  })
  it('prawdziwa wartość jest dla czytnika od razu, mimo liczenia od zera', () => {
    render(<Prezentacja sceny={S.slice(1)} zawiodly={[]} />)
    expect(screen.getByText('100')).toBeInTheDocument()
  })
  it('Esc wraca do kokpitu, brakujące dane są nazwane', () => {
    render(<Prezentacja sceny={S} zawiodly={['KPI']} />)
    expect(screen.getByRole('alert')).toHaveTextContent('KPI')
    klawisz('Escape')
    expect(push).toHaveBeenCalledWith('/')
  })
})
