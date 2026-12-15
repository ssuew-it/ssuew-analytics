'use client'
import { useState } from 'react'
import type { Kategoria, ListyKlasyfikacji } from '@/lib/skrzynka/typy'
import type { ZmianaUstawien } from '@/lib/skrzynka/zmiana'
import { ETYKIETY_KATEGORII } from '@/lib/skrzynka/widok'

type PoleListy = 'prefiksyFormularza' | 'slowaPromocji' | 'slowaOferty' | 'slowaKodow' | 'systemy-ci' | 'systemy-kody' | 'systemy-google'

const POLA: { pole: PoleListy; nazwa: string }[] = [
  { pole: 'prefiksyFormularza', nazwa: 'Prefiksy formularza' },
  { pole: 'slowaPromocji', nazwa: 'Słowa prośby o promocję' },
  { pole: 'slowaOferty', nazwa: 'Słowa oferty' },
  { pole: 'slowaKodow', nazwa: 'Słowa kodów weryfikacyjnych' },
  { pole: 'systemy-ci', nazwa: 'Nadawcy GitHub' },
  { pole: 'systemy-kody', nazwa: 'Nadawcy narzędzi i kodów' },
  { pole: 'systemy-google', nazwa: 'Nadawcy Google' },
]
const ETYKIETOWANE: Kategoria[] = ['uczelnia', 'promocja', 'oferta', 'studenci', 'systemy-ci', 'systemy-kody', 'systemy-google', 'newsletter']

const naTekst = (k: ListyKlasyfikacji, p: PoleListy) => (p.startsWith('systemy-') ? k.nadawcy[p as keyof ListyKlasyfikacji['nadawcy']] : k[p as Exclude<PoleListy, `systemy-${string}`>]).join('\n')
const naListe = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean)

/** Listy reguł kategorii (spec Skrzynki 4 §8.2): jeden wpis na linię. Logika i kolejność reguł są w kodzie. */
export function KlasyfikacjaSkrzynki({ k, zapisz, trwa }: { k: ListyKlasyfikacji; zapisz: (z: ZmianaUstawien) => Promise<void>; trwa: boolean }) {
  const [teksty, setTeksty] = useState<Record<PoleListy, string>>(() => Object.fromEntries(POLA.map(({ pole }) => [pole, naTekst(k, pole)])) as Record<PoleListy, string>)
  const [prog, setProg] = useState(String(k.progAdresatow))
  const [etykiety, setEtykiety] = useState<Partial<Record<Kategoria, string>>>(k.etykiety)

  function zapiszReguly() {
    const l = (p: PoleListy) => naListe(teksty[p])
    void zapisz({
      klasyfikacja: {
        prefiksyFormularza: l('prefiksyFormularza'),
        slowaPromocji: l('slowaPromocji'),
        slowaOferty: l('slowaOferty'),
        slowaKodow: l('slowaKodow'),
        nadawcy: { 'systemy-ci': l('systemy-ci'), 'systemy-kody': l('systemy-kody'), 'systemy-google': l('systemy-google') },
        progAdresatow: Number(prog),
        // Wszystkie pola, także puste - inaczej wyczyszczona nazwa wracałaby z zapisanych ustawień.
        etykiety: Object.fromEntries(ETYKIETOWANE.map((kat) => [kat, (etykiety[kat] ?? '').trim()])),
      },
    })
  }

  return (
    <div className="space-y-2">
      <p className="text-deck-muted">Jeden wpis na linię. Wielkość liter i polskie znaki nie mają znaczenia.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {POLA.map(({ pole, nazwa }) => (
          <label key={pole} className="space-y-1">
            <span className="text-[11.5px] text-deck-muted">{nazwa}</span>
            <textarea
              aria-label={nazwa}
              value={teksty[pole]}
              onChange={(e) => setTeksty((t) => ({ ...t, [pole]: e.target.value }))}
              rows={3}
              className="deck-input w-full rounded-md px-2 py-1.5 text-[11.5px]"
            />
          </label>
        ))}
      </div>
      <label className="flex items-center gap-2">
        <span className="text-[11.5px] text-deck-muted">Próg adresatów oferty</span>
        <input aria-label="Próg adresatów oferty" type="number" min={2} max={50} value={prog} onChange={(e) => setProg(e.target.value)} className="deck-input w-20 rounded-md px-2 py-1" />
      </label>
      <h4 className="pt-1 text-[12px] font-semibold text-deck-text">Nazwy etykiet w Gmailu</h4>
      <p className="text-[11.5px] text-deck-muted">Puste pole - ta kategoria nie dostaje etykiety.</p>
      <div className="grid gap-1.5 sm:grid-cols-2">
        {ETYKIETOWANE.map((kat) => (
          <label key={kat} className="flex items-center gap-2">
            <span className="w-24 flex-none text-[11.5px] text-deck-muted">{ETYKIETY_KATEGORII[kat]}</span>
            <input
              aria-label={`Etykieta: ${ETYKIETY_KATEGORII[kat]}`}
              value={etykiety[kat] ?? ''}
              onChange={(e) => setEtykiety((x) => ({ ...x, [kat]: e.target.value }))}
              className="deck-input min-w-0 flex-1 rounded-md px-2 py-1 text-[11.5px]"
            />
          </label>
        ))}
      </div>
      <button type="button" disabled={trwa} onClick={zapiszReguly} className="deck-button rounded-md px-3 py-1 text-[11.5px] disabled:opacity-50">
        Zapisz reguły
      </button>
    </div>
  )
}
