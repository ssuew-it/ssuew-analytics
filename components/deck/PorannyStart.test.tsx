import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nowaStrona } from '@/lib/deck/porannyStart'
import type { PozycjaNaDzis } from '@/lib/nadzis/lista'
import { PorannyStart } from './PorannyStart'

const P: PozycjaNaDzis[] = [
  { id: 'a', obszar: 'skrzynka', pilnosc: 'pilne', tytul: 'Odpisz', link: '/skrzynka' },
  { id: 'b', obszar: 'orbita', pilnosc: 'dzis', tytul: 'Koncepcja', link: '/orbita' },
]
const ruch = (ograniczony: boolean) => vi.stubGlobal('matchMedia', () => ({ matches: ograniczony }))
const start = () => screen.queryByTestId('poranny-start')

beforeEach(() => {
  window.localStorage.clear()
  nowaStrona()
  ruch(false)
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('PorannyStart', () => {
  it('gra raz dziennie i sam się kończy', () => {
    const { unmount } = render(<PorannyStart pozycje={P} />)
    expect(start()).toHaveTextContent('2 sprawy na dziś, w tym pilne: 1')
    act(() => void vi.advanceTimersByTime(4000))
    expect(start()).toBeNull()
    unmount()
    nowaStrona()
    render(<PorannyStart pozycje={P} />)
    expect(start()).toBeNull()
  })

  it('następnego dnia gra znowu', () => {
    window.localStorage.setItem('deck-poranny-start', '2020-01-01')
    render(<PorannyStart pozycje={P} />)
    expect(start()).not.toBeNull()
  })

  it('dotknięcie i klawisz pomijają', () => {
    const { unmount } = render(<PorannyStart pozycje={P} />)
    fireEvent.click(start()!)
    expect(start()).toBeNull()
    unmount()
    window.localStorage.clear()
    nowaStrona()
    render(<PorannyStart pozycje={P} />)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(start()).toBeNull()
  })

  it('przy ograniczonym ruchu nie gra', () => {
    ruch(true)
    render(<PorannyStart pozycje={P} />)
    expect(start()).toBeNull()
  })
})
