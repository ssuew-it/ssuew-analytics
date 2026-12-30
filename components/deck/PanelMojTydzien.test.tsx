import { act, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { MojTydzien } from '@/lib/kokpit/mojTydzien'
import { PanelMojTydzien } from './PanelMojTydzien'

const pokaz = (t: MojTydzien | null) => act(async () => { render(<PanelMojTydzien tydzien={Promise.resolve(t)} />) })

it('wydarzenia z miejscem i dopiskiem „cały zarząd”', async () => {
  await pokaz({ osoba: 'Jula', podpis: 'Jula', pozycje: [{ id: 'a', kiedy: 'jutro 18:00', tytul: 'Zebranie', miejsce: 'Z 1', wspolne: true }] })
  expect(screen.getByRole('link')).toHaveTextContent('jutro 18:00ZebranieZ 1 · cały zarząd')
  expect(screen.queryByText(/nie pasuje/)).toBeNull()
})
it('nierozpoznany podpis mówi, co poprawić; awaria to nie pusty tydzień', async () => {
  await pokaz({ osoba: null, podpis: 'Zarząd', pozycje: [] })
  expect(screen.getByText(/Podpis „Zarząd” nie pasuje/)).toBeInTheDocument()
  await pokaz(null)
  expect(screen.getByText(/Nie udało się odczytać kalendarza/)).toBeInTheDocument()
})
