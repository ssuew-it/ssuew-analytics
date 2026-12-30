import { expect, it } from 'vitest'
import { okladkaProjektu, znanaOkladka } from './okladka'

it('nazwa projektu wygrywa z obszarem', () => {
  expect(okladkaProjektu('Gala SSUEW', 'Sport')).toBe('gala')
  expect(okladkaProjektu('Adapciak 2026')).toBe('start')
  expect(okladkaProjektu('Juwenalia')).toBe('koncert')
  expect(okladkaProjektu('Targi Pracy')).toBe('wiedza')
  expect(okladkaProjektu('Szlachetna Paczka')).toBe('pomoc')
})
it('nieznana nazwa bierze motyw z obszaru, a bez niego ogólny', () => {
  expect(okladkaProjektu('Liga Mistrzów UEW', 'Sport')).toBe('sport')
  expect(okladkaProjektu('Coś nowego')).toBe('start')
})
it('w Planerze bez dopasowania nie ma okładki; słowo w środku innego nie pasuje', () => {
  expect(znanaOkladka('Zebranie zarządu')).toBeNull()
  expect(znanaOkladka('Regały do biura')).toBeNull()
})
