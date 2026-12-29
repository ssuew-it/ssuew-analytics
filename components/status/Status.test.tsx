import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { zlozStatus } from '@/lib/status/model'
import { Status } from './Status'

const T = Date.parse('2026-12-31T12:00:00Z')

describe('Status', () => {
  it('trwająca awaria jest w nagłówku, przy usłudze i w historii', () => {
    render(<Status status={zlozStatus([{ projekt: 'crmp-system', nr: 1, url: 'u', od: T - 3_600_000, do: null }], T, T)} />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Część systemów nie działa')
    expect(screen.getByText('Nie działa')).toBeInTheDocument()
    expect(screen.getByText('nadal nie działa')).toBeInTheDocument()
  })
  it('bez pomiarów niczego nie obiecuje, ale daje adresy', () => {
    render(<Status status={null} />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Nie mamy świeżych pomiarów')
    expect(screen.queryByText(/dostępność|bez zapisanej/)).toBeNull()
    expect(screen.getByRole('link', { name: 'Adapciak' })).toHaveAttribute('href', 'https://adapciak.vercel.app')
  })
})
