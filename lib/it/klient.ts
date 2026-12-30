'use client'
import { json, wywolaj } from '@/lib/asystent/klient'
import type { Dostep } from './dostepy'
import type { KartaProjektu } from './model'
import type { OpisPr } from './opisPr'
import type { TrescZadania } from './zadania'

export const klientIt = {
  zapiszKarte: (repo: string, karta: KartaProjektu) => wywolaj<{ ok: true }>('/api/it', json('PUT', { repo, karta })),
  zapiszDostep: (d: Omit<Dostep, 'id'> & { id?: string }) => wywolaj<{ ok: true }>('/api/it/dostepy', json('PUT', d)),
  usunDostep: (id: string) => wywolaj<{ ok: true }>(`/api/it/dostepy?id=${encodeURIComponent(id)}`, { method: 'DELETE' }),
  zapiszZadanie: (z: TrescZadania & { id?: string }) => wywolaj<{ ok: true }>('/api/it/zadania', json('PUT', z)),
  usunZadanie: (id: string) => wywolaj<{ ok: true }>(`/api/it/zadania?id=${encodeURIComponent(id)}`, { method: 'DELETE' }),
  zamknijZgloszenie: (id: string) => wywolaj<{ ok: true }>(`/api/it/zgloszenia?id=${encodeURIComponent(id)}`, { method: 'DELETE' }),
  opiszPr: (repo: string, nr: number) => wywolaj<OpisPr>('/api/it/opis-pr', json('POST', { repo, nr })),
  zapiszAdresy: (adresy: string[]) => wywolaj<{ ok: true }>('/api/it/odprawa', json('PUT', { adresy })),
}
