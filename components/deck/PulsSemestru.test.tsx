import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PulsSemestru } from './PulsSemestru'

const t = (od: string, doDnia: string, ile: number, kolizje = 0) => ({ od, do: doDnia, ile, kolizje })

describe('PulsSemestru', () => {
  it('mówi słowami, kiedy jest najgęściej i ile dni ma kolizję', () => {
    render(<PulsSemestru puls={[t('2027-01-04', '2027-01-10', 2), t('2027-01-11', '2027-01-17', 6, 1)]} />)
    expect(screen.getByRole('img', { name: /Najwięcej od 11\.01: 6 wydarzeń, dni z kolizją: 1/ })).toBeInTheDocument()
    expect(screen.getByText(/11\.01-17\.01 \(6\)/)).toBeInTheDocument()
  })
  it('pusty kalendarz nie rysuje płaskiej kreski', () => {
    expect(render(<PulsSemestru puls={[t('2027-01-04', '2027-01-10', 0)]} />).container).toBeEmptyDOMElement()
  })
})
