import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { StatystykiSkrzynki } from './StatystykiSkrzynki'

const razem = { nowe: 4, odpowiedziane: 2, srednia: 1.5, mediana: 1.5, p90: 2, wTerminie: 67 }
const S = {
  razem, kategorie: [{ kategoria: 'studenci' as const, ...razem }],
  miesiace: [{ rok: 2026, miesiac: 12, nowe: 4, odpowiedziane: 2 }], obciazenie: [{ osoba: 'Anna', ile: 2 }, { osoba: null, ile: 1 }],
}

it('zarząd widzi liczby bez podziału na osoby, właściciel z podziałem', () => {
  const { rerender } = render(<StatystykiSkrzynki s={S} zOsobami={false} />)
  expect(screen.getAllByText('67%')).toHaveLength(2)
  expect(screen.getByRole('rowheader', { name: 'studenci' })).toBeInTheDocument()
  expect(screen.queryByText(/Anna/)).toBeNull()
  rerender(<StatystykiSkrzynki s={S} zOsobami />)
  expect(screen.getByText(/Anna/)).toBeInTheDocument()
  expect(screen.getByText(/nieprzypisane/)).toBeInTheDocument()
})

it('pusty okres', () => {
  render(<StatystykiSkrzynki s={{ ...S, razem: { ...razem, nowe: 0 } }} zOsobami />)
  expect(screen.getByText('W tym okresie nie ma zgłoszeń.')).toBeInTheDocument()
})
