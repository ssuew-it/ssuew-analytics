'use client'
import { json, wywolaj } from '@/lib/asystent/klient'
import type { Akcja } from './decyzje'
import type { Subskrypcja, UstawieniaNaDzis } from './ustawienia'

export interface OpisUrzadzenia {
  id: string
  nazwa: string
  dodane: number
}

export const klientNaDzis = {
  decyzja: (id: string, akcja: Akcja, dni?: number) => wywolaj<{ ok: true }>('/api/nadzis', json('POST', { id, akcja, dni })),
  czysto: () => wywolaj<{ ile: number }>('/api/nadzis/czysto', { method: 'POST' }),
  ustawienia: (u: UstawieniaNaDzis) => wywolaj<UstawieniaNaDzis>('/api/nadzis/ustawienia', json('PUT', u)),
  dodajUrzadzenie: (nazwa: string, subskrypcja: Subskrypcja) =>
    wywolaj<OpisUrzadzenia>('/api/nadzis/urzadzenia', json('POST', { nazwa, subskrypcja })),
  usunUrzadzenie: (id: string) => wywolaj<{ ok: true }>('/api/nadzis/urzadzenia', json('DELETE', { id })),
  proba: (kanal: 'mail' | 'telefon') => wywolaj<{ ok: true }>('/api/nadzis/proba', json('POST', { kanal })),
}
