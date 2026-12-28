import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { RepoIt } from '@/lib/it/model'
import { PanelIt } from './PanelIt'

const TERAZ = Date.parse('2026-12-28T12:00:00Z')
const DZIEN = 86_400_000
const repo = (n: Partial<RepoIt>): RepoIt => ({ nazwa: 'admin-os', url: 'https://github.com/ssuew-it/admin-os', strona: null, glowna: 'master', zmiana: TERAZ, testy: 'ok', pr: [], galezie: [], uciete: false, ...n })

describe('PanelIt', () => {
  it('spokój mówi wprost i pokazuje dokumentację', () => {
    render(<PanelIt repozytoria={[repo({})]} teraz={TERAZ} />)
    expect(screen.getByText(/Nic nie zalega/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Mapa modułów' })).toHaveAttribute('href', 'https://github.com/ssuew-it/admin-os/blob/HEAD/docs/PROJECT_CONTEXT.md')
  })

  it('zaległy PR i gałęzie w każdym stanie', () => {
    const g = { url: 'u', autor: 'ola', ostatni: TERAZ - DZIEN, maPr: false }
    render(<PanelIt teraz={TERAZ} repozytoria={[repo({
      testy: null,
      pr: [{ nr: 2, tytul: 'Zmiana', url: 'https://x/2', autor: 'ola', od: TERAZ - 3 * DZIEN, stan: 'czeka', testy: 'blad' }],
      galezie: [{ ...g, nazwa: 'praca', wlasne: 3 }, { ...g, nazwa: 'stara', wlasne: 0 }, { ...g, nazwa: 'obca', wlasne: null }],
    })]} />)
    expect(screen.getByRole('link', { name: 'Sprawdź PR w admin-os: Zmiana' })).toHaveAttribute('href', 'https://x/2')
    expect(screen.getByText('kontrole nie przechodzą')).toBeInTheDocument()
    expect(screen.getByText('3 commity bez PR')).toBeInTheDocument()
    expect(screen.getByText('scalona, można usunąć')).toBeInTheDocument()
    expect(screen.getByText('nie da się porównać z główną')).toBeInTheDocument()
  })
})
