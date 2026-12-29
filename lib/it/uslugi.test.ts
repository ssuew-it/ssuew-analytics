import { describe, expect, it } from 'vitest'
import type { RepoIt } from './model'
import { bezpiecznyLink, narzedziaProjektu, rozpoznaj } from './uslugi'

const repo = (n: Partial<RepoIt>): RepoIt => ({ nazwa: 'admin-os', url: 'https://github.com/o/admin-os', strona: 'https://a.pl', vercel: null, glowna: 'main', zmiana: 0, testy: null, pr: [], galezie: [], uciete: false, naStart: [], zmiany: [], awarie: [], ...n })

describe('narzędzia projektu', () => {
  it('rozpoznaje usługę po adresie, nie po fragmencie nazwy', () => {
    expect(rozpoznaj('https://supabase.com/dashboard/project/x')).toBe('supabase')
    expect(rozpoznaj('https://drive.google.com/drive/folders/x')).toBe('dysk')
    expect(rozpoznaj('https://docs.google.com/spreadsheets/d/x/edit')).toBe('arkusz')
    expect(rozpoznaj('https://docs.google.com/document/d/x')).toBe('dokument')
    expect(rozpoznaj('https://console.firebase.google.com/project/x')).toBe('firebase')
    expect(rozpoznaj('https://supabase.com.zly.pl/')).toBe('link')
  })

  it('przyjmuje tylko https bez danych logowania', () => {
    expect(bezpiecznyLink(' https://a.pl/x ')).toBe('https://a.pl/x')
    for (const z of ['http://a.pl', 'javascript:alert(1)', 'https://u:h@a.pl', 'a.pl', '']) expect(bezpiecznyLink(z)).toBeNull()
  })

  it('strona, GitHub i Vercel same, potem wpisane linki; ogólny panel tylko, gdy brak dokładnego', () => {
    const nazwy = (r: RepoIt) => narzedziaProjektu(r).map((n) => n.nazwa)
    expect(nazwy(repo({ vercel: 'https://vercel.com/o/a' }))).toEqual(['Strona', 'GitHub', 'Vercel', 'Supabase'])
    const zLinkiem = repo({ karta: { opiekun: '', zastepca: '', przeglad: null, linki: [{ nazwa: 'Baza', url: 'https://supabase.com/dashboard/project/x' }] } })
    expect(narzedziaProjektu(zLinkiem)).toMatchObject([{ usluga: 'strona' }, { usluga: 'github' }, { nazwa: 'Baza', usluga: 'supabase' }])
  })
})
