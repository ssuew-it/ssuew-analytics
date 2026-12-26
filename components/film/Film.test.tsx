import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({ push: vi.fn(), ruch: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => m }))
vi.mock('@/lib/deck/rozbicie', () => ({ ograniczonyRuch: m.ruch }))
import type { Ujecie } from '@/lib/film/ujecia'
import { Film } from './Film'

const ujecia: Ujecie[] = [
  { id: 'start', klip: 'start', nad: 'A', tytul: 'Nasz rok' },
  { id: 'ludzie', klip: 'ludzie', nad: 'B', tytul: 'Ludzie razem', liczba: { wartosc: 31, miejsca: 0, jednostka: 'osób' } },
]
const graj = vi.fn(() => Promise.resolve())
// jsdom nie zna AnimationEvent, więc React nasłuchuje tu nazwy z przedrostkiem.
const koniecPaska = () => fireEvent(screen.getByTestId('postep'), new Event('webkitAnimationEnd', { bubbles: true }))
const pokaz = () => render(<Film ujecia={ujecia} zawiodly={[]} zakresy={[]} zakres="2026" />)
beforeEach(() => {
  m.ruch.mockReturnValue(false)
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(graj)
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
})
afterEach(() => { cleanup(); vi.restoreAllMocks(); graj.mockClear(); m.push.mockReset() })

it('startuje z kliknięcia, idzie po końcu paska i kończy planszą', () => {
  pokaz()
  expect(graj).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: /Odtwórz/ }))
  expect(graj).toHaveBeenCalled()
  expect(screen.getByRole('heading').textContent).toContain('Nasz rok')
  koniecPaska()
  expect(screen.getByRole('heading').textContent).toContain('Ludzie razem')
  koniecPaska()
  expect(screen.getByRole('button', { name: /Jeszcze raz/ })).toBeTruthy()
})
it('klawisze: strzałki, spacja, Escape', () => {
  pokaz()
  fireEvent.click(screen.getByRole('button', { name: /Odtwórz/ }))
  fireEvent.keyDown(window, { key: 'ArrowRight' })
  expect(screen.getByRole('heading').textContent).toContain('Ludzie razem')
  fireEvent.keyDown(window, { key: ' ' })
  expect(screen.getByRole('button', { name: 'Wznów' })).toBeTruthy()
  fireEvent.keyDown(window, { key: 'Escape' })
  expect(m.push).toHaveBeenCalledWith('/')
})
it('przy ograniczonym ruchu ujęcia zmienia się ręcznie', () => {
  m.ruch.mockReturnValue(true)
  pokaz()
  fireEvent.click(screen.getByRole('button', { name: /Odtwórz/ }))
  expect(screen.queryByTestId('postep')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Pauza' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Następne ujęcie' }))
  expect(screen.getByRole('heading').textContent).toContain('Ludzie razem')
})
