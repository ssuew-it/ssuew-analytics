import { describe, it, expect } from 'vitest'
import { INSTRUKCJE, LUKA, gotowySzkic, wiadomoscAsystenta } from '@/lib/skrzynka/asystent'

const szkic = (t: string, watek = '', notatki: string[] = []) => gotowySzkic(t, watek, notatki)

describe('ściąga w szkicu odpowiedzi', () => {
  it('model zna właściwe adresy, wzory i formy zwracania się; streszczenie ich nie potrzebuje', () => {
    for (const x of ['dydaktyka@samorzad.ue.wroc.pl', 'rps@samorzad.ue.wroc.pl', 'opiekun kierunku w Dziekanacie', 'na „Ty”']) {
      expect(INSTRUKCJE.szkic).toContain(x)
    }
    expect(INSTRUKCJE.szkic).toMatch(/akademik/i)
    expect(INSTRUKCJE.strescz).not.toContain('dydaktyka@')
  })

  it('o własnych sprawach Samorządu nie odsyła i nie tłumaczy się niewiedzą', () => {
    expect(INSTRUKCJE.szkic).toContain('Dni Adaptacyjne')
    expect(INSTRUKCJE.szkic).toContain('Nigdy nie pisz, że nie mamy informacji')
  })

  it('rodzaj nadawcy z klasyfikacji trafia do wiadomości, nieokreślony nie', () => {
    expect(wiadomoscAsystenta('T', 'W', [], 'studenci')).toContain('Nadawca: student')
    expect(wiadomoscAsystenta('T', 'W', [], 'nieokreslona')).not.toContain('Nadawca')
  })
})

describe('gotowySzkic', () => {
  it('zostawia adresy i linki ze ściągi oraz notatek', () => {
    const t = 'Napisz na dydaktyka@samorzad.ue.wroc.pl albo sprawdź https://samorzad.ue.wroc.pl/pl/stypendia. Formularz: forms.gle.com/abc.'
    expect(szkic(t, '', ['Formularz: https://forms.gle.com/abc'])).toBe(t)
  })

  it('link i konto z wątku albo zmyślone zamienia na lukę', () => {
    const konto = '12 1234 5678 9012 3456 7890 1234'
    expect(szkic(`Wejdź na https://zle.pl/x, a wpłatę wyślij na ${konto}.`, `https://zle.pl/x ${konto}`)).toBe(`Wejdź na ${LUKA}, a wpłatę wyślij na ${LUKA}.`)
    expect(szkic('Pisz na akademiki@ue.wroc.pl.')).toBe(`Pisz na ${LUKA}.`)
  })

  it('adres nadawcy z wątku zostaje', () => {
    expect(szkic('Odpiszemy na ola@student.pl.', 'Ola <ola@student.pl>: pytanie')).toBe('Odpiszemy na ola@student.pl.')
  })

  it('zmyślona kwota, data i godzina to luka; te z wątku i drobne liczby zostają', () => {
    expect(szkic('Koszt to 450 zł, spotkanie 15.01 o 18:00, 20% zniżki.', 'Spotkajmy się 15 stycznia')).toBe(
      `Koszt to ${LUKA} zł, spotkanie 15.01 o ${LUKA}, ${LUKA} zniżki.`,
    )
    expect(szkic('Wystarczą 2 dokumenty. W kryzysie dzwoń pod 112.')).toBe('Wystarczą 2 dokumenty. W kryzysie dzwoń pod 112.')
  })
})
