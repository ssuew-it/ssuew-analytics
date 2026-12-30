import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { zakonczStart } from '@/lib/deck/porannyStart'
import type { PozycjaNaDzis } from '@/lib/nadzis/lista'
import { PanelNaDzis } from './PanelNaDzis'

const pobierz = vi.fn()
const p = (id: string): PozycjaNaDzis => ({ id, obszar: 'skrzynka', pilnosc: 'pilne', tytul: `Sprawa ${id}`, link: '/skrzynka' })
const pokaz = (pozycje: PozycjaNaDzis[] | null) => act(async () => { render(<PanelNaDzis pozycje={Promise.resolve(pozycje)} />) })
const klik = (nazwa: string) => act(async () => { fireEvent.click(screen.getByRole('button', { name: nazwa })) })
const wyslane = () => pobierz.mock.calls.filter(([u]) => u === '/api/nadzis').map(([, o]) => JSON.parse(o.body))

beforeEach(() => {
  // Animacja startu ma własny test; tu zasłaniałaby panel.
  zakonczStart()
  pobierz.mockReset().mockImplementation(async () => new Response('{"ok":true}'))
  vi.stubGlobal('fetch', pobierz)
})
afterEach(() => vi.unstubAllGlobals())

describe('PanelNaDzis', () => {
  it('„Zrobione” zdejmuje sprawę, „Cofnij” ją przywraca', async () => {
    await pokaz([p('a'), p('b')])
    await klik('Zrobione: Sprawa a')
    expect(screen.queryByRole('link', { name: /Sprawa a/ })).toBeNull()
    await klik('Cofnij')
    expect(screen.getByRole('link', { name: /Sprawa a/ })).toBeInTheDocument()
    expect(wyslane()).toEqual([{ id: 'a', akcja: 'zrobione' }, { id: 'a', akcja: 'cofnij' }])
  })

  it('„Odłóż” pyta, na jak długo', async () => {
    await pokaz([p('a')])
    await klik('Odłóż: Sprawa a')
    await klik('na 3 dni')
    expect(wyslane()).toEqual([{ id: 'a', akcja: 'odloz', dni: 3 }])
    expect(screen.getByRole('status')).toHaveTextContent('Odłożone na 3 dni: Sprawa a')
    expect(screen.getByText('Nic nie czeka na Twoją reakcję.')).toBeInTheDocument()
  })

  it('nieudany zapis przywraca sprawę i mówi dlaczego', async () => {
    pobierz.mockImplementation(async () => new Response('{"error":"Powiadomienia chwilowo niedostępne"}', { status: 500 }))
    await pokaz([p('a')])
    await klik('Zrobione: Sprawa a')
    expect(screen.getByRole('alert')).toHaveTextContent('Powiadomienia chwilowo niedostępne')
    expect(screen.getByRole('link', { name: /Sprawa a/ })).toBeInTheDocument()
  })

  it('długa lista skrócona do pięciu, resztę widać po kliknięciu', async () => {
    await pokaz(['1', '2', '3', '4', '5', '6', '7'].map(p))
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(5)
    await klik('Pokaż wszystkie (7)')
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(7)
  })

  it('odhaczenie ostatniej sprawy liczy serię, wejście na niepustą listę nie', async () => {
    pobierz.mockImplementation(async (u: string) => new Response(u.endsWith('/czysto') ? '{"ile":4}' : '{"ok":true}'))
    await pokaz([p('a')])
    expect(pobierz).not.toHaveBeenCalled()
    await klik('Zrobione: Sprawa a')
    expect(screen.getByText('Czysty pokład - 4. dzień roboczy z rzędu')).toBeInTheDocument()
  })

  it('czysta lista otwiera widok z mostka, od piątego dnia ze świtem', async () => {
    pobierz.mockImplementation(async () => new Response('{"ile":5}'))
    await pokaz([])
    expect(screen.getByTestId('mostek').style.backgroundImage).toContain('swit')
  })
  it('przy sprawach na liście i przy awarii mostka nie ma', async () => {
    await pokaz([p('a')])
    await pokaz(null)
    expect(screen.queryByTestId('mostek')).toBeNull()
  })

  it('nieudany zapis serii nie psuje pustej listy', async () => {
    pobierz.mockImplementation(async () => new Response('{}', { status: 500 }))
    await pokaz([])
    expect(screen.getByText('Nic nie czeka na Twoją reakcję.')).toBeInTheDocument()
    expect(screen.queryByText(/Czysty pokład/)).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('nieudane zebranie listy to nie „nic nie czeka”', async () => {
    await pokaz(null)
    expect(screen.queryByText('Nic nie czeka na Twoją reakcję.')).toBeNull()
    expect(screen.getByText(/Nie udało się zebrać listy/)).toBeInTheDocument()
  })
})
