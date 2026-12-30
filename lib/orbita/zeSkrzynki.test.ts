import { expect, it } from 'vitest'
import { naZadanie } from './dane'
import { sprawdzZadanie } from './walidacja'
import { szkicZeSkrzynki } from './zeSkrzynki'

const szkic = () => { const s = szkicZeSkrzynki('t1'); return { ...s, tytul: 'Odpowiedź dla rektoratu', etapy: [{ ...s.etapy[0], nazwa: 'Pismo' }] } }

it('źródło ze Skrzynki przechodzi zapis i odczyt, bez tematu maila', () => {
  const s = sprawdzZadanie(szkic())
  expect(s.ok && s.pola.zrodlo).toEqual({ typ: 'skrzynka', sprawaId: 't1' })
  expect(naZadanie('z', szkic())?.zrodlo).toEqual({ typ: 'skrzynka', sprawaId: 't1' })
  expect(szkicZeSkrzynki('t1').tytul).toBe('')
})
it('źródło bez identyfikatora sprawy odpada', () => {
  expect(sprawdzZadanie({ ...szkic(), zrodlo: { typ: 'skrzynka' } })).toEqual({ ok: false, blad: 'Złe źródło zadania' })
})
