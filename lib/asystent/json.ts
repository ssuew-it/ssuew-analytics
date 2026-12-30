/** Po takim ciągu dalszym cudzysłów naprawdę zamyka tekst; inaczej to cudzysłów ze zdania. */
const KONIEC_TEKSTU = /^\s*(?:[:}\]]|$|,\s*(?:["{[}\]\d-]|true|false|null))/

/** Modele piszą po polsku „tak" i łamią wiersze w środku tekstu - w JSON-ie to błędy składni. */
function napraw(s: string): string {
  let wynik = ''
  let wTekscie = false
  for (let i = 0; i < s.length; i++) {
    const z = s[i]
    if (!wTekscie) {
      if (z === '"') wTekscie = true
      if (z === ',' && /^\s*[}\]]/.test(s.slice(i + 1))) continue
      wynik += z
    } else if (z === '\\') {
      wynik += z + (s[++i] ?? '')
    } else if (z === '"') {
      wTekscie = !KONIEC_TEKSTU.test(s.slice(i + 1))
      wynik += wTekscie ? '\\"' : z
    } else {
      wynik += z === '\n' ? '\\n' : z < ' ' ? ' ' : z
    }
  }
  return wynik
}

/** Wyłuskuje z odpowiedzi modelu sam obiekt JSON, a drobne błędy składni naprawia. */
export function samJson(tekst: string): string | null {
  const json = tekst.slice(tekst.indexOf('{'), tekst.lastIndexOf('}') + 1)
  for (const proba of [json, napraw(json)]) {
    try {
      JSON.parse(proba)
      return proba
    } catch {}
  }
  return null
}
