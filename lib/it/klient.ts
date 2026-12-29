'use client'
import { json, wywolaj } from '@/lib/asystent/klient'
import type { Dostep } from './dostepy'
import type { KartaProjektu } from './model'

export const klientIt = {
  zapiszKarte: (repo: string, karta: KartaProjektu) => wywolaj<{ ok: true }>('/api/it', json('PUT', { repo, karta })),
  zapiszDostep: (d: Omit<Dostep, 'id'> & { id?: string }) => wywolaj<{ ok: true }>('/api/it/dostepy', json('PUT', d)),
  usunDostep: (id: string) => wywolaj<{ ok: true }>(`/api/it/dostepy?id=${encodeURIComponent(id)}`, { method: 'DELETE' }),
  zamknijZgloszenie: (id: string) => wywolaj<{ ok: true }>(`/api/it/zgloszenia?id=${encodeURIComponent(id)}`, { method: 'DELETE' }),
  zapiszAdresy: (adresy: string[]) => wywolaj<{ ok: true }>('/api/it/odprawa', json('PUT', { adresy })),
}
