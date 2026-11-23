import type { WiadomoscMeta } from './typy'

/**
 * Zgłoszenie z formularza na stronie (brief §4.1): przychodzi z adresu domeny
 * samorządu (zwykle kontakt@ do kontakt@), a temat zaczyna się od prefiksu
 * formularza. Prawdziwy nadawca jest w Reply-To. Odpowiedź „Re: [Formularz…”
 * nie jest formularzem - zaczyna się od „Re:”.
 */
export function czyFormularz(m: WiadomoscMeta, prefiksy: string[], nasz: string): boolean {
  const domena = `@${nasz.toLowerCase().split('@')[1]}`
  const od = m.od?.email.toLowerCase() ?? ''
  if (!od.endsWith(domena)) return false
  const temat = m.temat.trim().toLowerCase()
  return prefiksy.some((p) => p.trim() !== '' && temat.startsWith(p.trim().toLowerCase()))
}
