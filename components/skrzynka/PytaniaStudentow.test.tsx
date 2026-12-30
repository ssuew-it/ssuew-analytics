import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { PytaniaStudentow } from './PytaniaStudentow'

it('temat z mailami i z Google', () => {
  render(<PytaniaStudentow p={{ tematy: [{ temat: 'Akademiki', maile: 4, google: 50 }], maile: 9, pozaLista: 5 }} zGoogle />)
  expect(screen.getByRole('listitem')).toHaveTextContent('Akademiki4 maile, 50 razy w Google')
  expect(screen.getByText(/Poza listą: 5 maili/)).toBeInTheDocument()
})
it('bez powtarzających się tematów mówi to wprost', () => {
  render(<PytaniaStudentow p={{ tematy: [], maile: 0, pozaLista: 0 }} zGoogle={false} />)
  expect(screen.getByText(/Żaden temat nie wrócił/)).toBeInTheDocument()
  expect(screen.queryByText(/„W Google”/)).toBeNull()
})
