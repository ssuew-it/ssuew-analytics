'use client'
import { json, wywolaj } from '@/lib/asystent/klient'
import type { KartaProjektu } from './model'

export const klientIt = {
  zapiszKarte: (repo: string, karta: KartaProjektu) => wywolaj<{ ok: true }>('/api/it', json('PUT', { repo, karta })),
}
