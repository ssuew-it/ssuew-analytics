import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Centrum as Dane } from '@/lib/centrum/model'
import { Centrum } from './Centrum'

const w = (id: string, tekst: string) => ({ id, projekt: 'adapciak', nazwa: 'Adapciak', tekst, kiedy: 0 })
const dane = (n: Partial<Dane> = {}): Dane => ({ planety: [{ id: 'adapciak', nazwa: 'Adapciak', grupa: 'strony', stan: 'dziala', pr: 2, ms: 400 }], wdrozenia: [w('1', 'Stara zmiana')], wTygodniu: 1, github: true, sprawdzono: Date.now(), ogolny: 'dziala', ...n })
const odpowiedz = vi.fn<() => Promise<Response>>()
const ok = (d: Dane) => async () => new Response(JSON.stringify(d), { status: 200, headers: { 'Content-Type': 'application/json' } })
const minela = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })

beforeEach(() => { vi.useFakeTimers(); odpowiedz.mockReset(); vi.stubGlobal('fetch', odpowiedz) })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

describe('Centrum', () => {
  it('ogłasza dopiero nowe wdrożenie i po chwili je chowa', async () => {
    odpowiedz.mockImplementation(ok(dane()))
    render(<Centrum />)
    await minela(0)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Wszystkie systemy działają')
    expect(screen.queryByRole('status')).toBeNull()
    odpowiedz.mockImplementation(ok(dane({ wdrozenia: [w('2', 'Nowa mapa'), w('1', 'Stara zmiana')] })))
    await minela(60_000)
    expect(screen.getByRole('status')).toHaveTextContent('Adapciak · Nowa mapa')
    await minela(9_000)
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('zwalniająca strona trafia do nagłówka i bije wolniej', async () => {
    odpowiedz.mockImplementation(ok(dane({ planety: [{ id: 'adapciak', nazwa: 'Adapciak', grupa: 'strony', stan: 'wolno', pr: 0, ms: 3500 }] })))
    render(<Centrum />)
    await minela(0)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Zwalnia: Adapciak')
    expect(screen.getByText('zwalnia · 3,5 s')).toBeInTheDocument()
    expect(document.querySelector<HTMLElement>('.ce-puls')?.style.animationDuration).toBe('6s')
  })

  it('awaria nazywa zepsutą stronę', async () => {
    odpowiedz.mockImplementation(ok(dane({ ogolny: 'awaria', planety: [{ id: 'adapciak', nazwa: 'Adapciak', grupa: 'strony', stan: 'awaria', pr: 0, ms: null }] })))
    render(<Centrum />)
    await minela(0)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Nie działa: Adapciak')
  })

  it('po utracie połączenia nie udaje, że wszystko działa', async () => {
    odpowiedz.mockImplementation(ok(dane()))
    render(<Centrum />)
    await minela(0)
    odpowiedz.mockRejectedValue(new Error('sieć'))
    await minela(6 * 60_000)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Brak połączenia')
  })

  it('kliknięty wpis pokazuje się na mapie', async () => {
    odpowiedz.mockImplementation(ok(dane()))
    render(<Centrum />)
    await minela(0)
    fireEvent.click(screen.getByRole('button', { name: /Stara zmiana/ }))
    expect(screen.getByRole('status')).toHaveTextContent('Stara zmiana')
  })
})
