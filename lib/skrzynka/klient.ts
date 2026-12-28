'use client'
import { json, wywolaj } from '@/lib/asystent/klient'
import type { TrybAsystenta } from './asystent'
import type { ZmianaUstawien } from './zmiana'
import type {
  KartaKontaktu, Kategoria, KartaOrganizacji, Organizacja, PozycjaUzgodnienia, Sprawa, Status, StronaDzialan, StronaKontaktow, StronaSpraw, SzczegolySprawy, TypOrganizacji,
  UstawieniaSkrzynki, WynikSynchronizacji, WynikSzkicu, ZmianaSprawy,
} from './typy'

export const klientSkrzynki = {
  importuj: (strona: string | null) =>
    wywolaj<{ nastepnaStrona: string | null; zrobione: number; razem: number }>('/api/skrzynka/import', json('POST', { strona })),
  synchronizuj: () => wywolaj<WynikSynchronizacji>('/api/skrzynka/synchronizuj', { method: 'POST' }),
  sprawy: (status: Status, po: string | null) =>
    wywolaj<StronaSpraw>(`/api/skrzynka/sprawy?${new URLSearchParams(po ? { status, po } : { status })}`),
  szukaj: (q: string) => wywolaj<StronaSpraw>(`/api/skrzynka/szukaj?${new URLSearchParams({ q })}`),
  sprawa: (id: string) => wywolaj<SzczegolySprawy>(`/api/skrzynka/sprawy/${encodeURIComponent(id)}`),
  zmien: (id: string, z: ZmianaSprawy) => wywolaj<Sprawa>(`/api/skrzynka/sprawy/${encodeURIComponent(id)}`, json('PATCH', z)),
  zmienWiele: (ids: string[], status: Status) => wywolaj<{ zmienione: number }>('/api/skrzynka/sprawy', json('POST', { ids, status })),
  odpowiedz: (id: string, tekst: string, pliki: File[]) => {
    const fd = new FormData()
    fd.append('tekst', tekst)
    for (const p of pliki) fd.append('pliki', p)
    return wywolaj<Sprawa>(`/api/skrzynka/sprawy/${encodeURIComponent(id)}/odpowiedz`, { method: 'POST', body: fd })
  },
  ustawienia: () => wywolaj<UstawieniaSkrzynki>('/api/skrzynka/ustawienia'),
  zapiszUstawienia: (z: ZmianaUstawien) => wywolaj<UstawieniaSkrzynki>('/api/skrzynka/ustawienia', json('PATCH', z)),
  dzialania: (tylkoProbne: boolean, po: string | null) => {
    const p = new URLSearchParams()
    if (tylkoProbne) p.set('probne', '1')
    if (po) p.set('po', po)
    return wywolaj<StronaDzialan>(`/api/skrzynka/dzialania${p.size ? `?${p}` : ''}`)
  },
  zgodnosc: () =>
    wywolaj<{ zgodne: number; razem: number; rozbieznosci: { id: string; temat: string; system: Kategoria; gmail: Kategoria[] }[] }>(
      '/api/skrzynka/zgodnosc',
    ),
  doUzgodnienia: () => wywolaj<{ ids: string[] }>('/api/skrzynka/uzgodnienie'),
  raportUzgodnienia: (ids: string[]) => wywolaj<{ pozycje: PozycjaUzgodnienia[] }>(`/api/skrzynka/uzgodnienie?${new URLSearchParams({ ids: ids.join(',') })}`),
  uzgodnij: (ids: string[]) => wywolaj<{ sprawdzone: number }>('/api/skrzynka/uzgodnienie', json('POST', { ids })),
  szkicWGmailu: (id: string) => wywolaj<WynikSzkicu>(`/api/skrzynka/sprawy/${encodeURIComponent(id)}/szkic`, { method: 'POST' }),
  rozlacz: (usunDane: boolean) => wywolaj<{ ok: true }>('/api/skrzynka/rozlacz', json('POST', { usunDane })),
  kontakty: (po: string | null) =>
    wywolaj<StronaKontaktow>(`/api/skrzynka/kontakty${po ? `?${new URLSearchParams({ po })}` : ''}`),
  kontakt: (email: string) => wywolaj<KartaKontaktu>(`/api/skrzynka/kontakty?${new URLSearchParams({ email })}`),
  organizacje: () => wywolaj<{ organizacje: Organizacja[] }>('/api/skrzynka/organizacje'),
  organizacja: (domena: string) => wywolaj<KartaOrganizacji>(`/api/skrzynka/organizacje?${new URLSearchParams({ domena })}`),
  zmienOrganizacje: (domena: string, z: { nazwa?: string; typ?: TypOrganizacji }) =>
    wywolaj<Organizacja>('/api/skrzynka/organizacje', json('PATCH', { domena, ...z })),
  asystent: (id: string, tryb: TrybAsystenta) =>
    wywolaj<{ tekst: string }>(`/api/skrzynka/sprawy/${encodeURIComponent(id)}/asystent`, json('POST', { tryb })),
}
