export const CSP_MAILA = "default-src 'none'; img-src data: cid:; style-src 'unsafe-inline'; font-src data:"

export interface OpcjeRamki {
  /** Content-ID → adres obrazka wklejonego w treść (załącznik przez D.E.C.K. albo `data:`). */
  obrazki?: Record<string, string>
  /** Adres D.E.C.K. - stąd idą obrazki wklejone w treść; bez niego tylko `data:`. */
  zrodlo?: string
  /** „Pokaż obrazki”: także obrazki z internetu (zdradzają nadawcy, że mail został otwarty). */
  zSieci?: boolean
}

/** Obrazek albo tło z adresu http(s) - to on może być pikselem śledzącym. */
export function zewnetrzneObrazki(html: string): boolean {
  return (
    /<img\b[^>]*\bsrc\s*=\s*["']?\s*https?:/i.test(html) ||
    /url\(\s*["']?\s*https?:/i.test(html) ||
    /\bbackground\s*=\s*["']?\s*https?:/i.test(html)
  )
}

function polityka(o: OpcjeRamki): string {
  if (!o.zrodlo && !o.zSieci) return CSP_MAILA
  const obrazy = ['data:', 'cid:', o.zrodlo, o.zSieci ? 'https: http:' : null].filter(Boolean).join(' ')
  return `default-src 'none'; img-src ${obrazy}; style-src 'unsafe-inline'; font-src data:`
}

/** HTML bez skryptów, ramek, formularzy, obsługi zdarzeń i `javascript:` - do ramki maila i do stopki. */
export function czystyHtml(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<\/?(script|iframe|object|embed|form|link|meta|base)\b[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*("|')\s*javascript:[^"']*\2/gi, '$1=$2#$2')
}

const ENCJE: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

/** Wersja tekstowa HTML (stopki): nowe linie z `<br>` i bloków, bez znaczników, encje rozwinięte. */
export function htmlNaTekst(html: string): string {
  return czystyHtml(html)
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|li|h[1-6])\s*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#\d+|[a-z]+);/gi, (calosc, e: string) =>
      e.startsWith('#') ? String.fromCodePoint(Number(e.slice(1))) : (ENCJE[e.toLowerCase()] ?? calosc),
    )
    .split('\n')
    .map((l) => l.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/**
 * Stopka skopiowana z edytora kodu przychodzi jako pokolorowany tekst, a nie
 * jako HTML - adresat zobaczyłby znaczniki. Gdy po zdjęciu kolorów zostaje kod
 * strony, bierzemy ten kod, bez oprawy dokumentu.
 */
export function stopkaZKodu(html: string): string {
  if (!html.includes('&lt;')) return html
  const kod = htmlNaTekst(html)
  if (!/^<(!doctype|html|body|table|div|p)\b/i.test(kod)) return html
  return czystyHtml(kod.replace(/<title\b[^>]*>[\s\S]*?<\/title\s*>/gi, '').replace(/<!doctype[^>]*>|<\/?(html|head|body)\b[^>]*>/gi, '')).trim()
}

/** Tekst odpowiedzi do części HTML maila: znaki specjalne zabezpieczone, nowe linie jako `<br>`. */
export function tekstNaHtml(tekst: string): string {
  return tekst
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\r?\n/g, '<br>')
}

/**
 * HTML maila do `<iframe sandbox srcdoc>`. Sandbox bez `allow-scripts` i tak
 * nie wykona skryptu, a CSP blokuje zewnętrzne obrazki (piksele śledzące) i
 * czcionki - chyba że użytkownik kliknie „Pokaż obrazki”. Obrazki wklejone w
 * treść (`cid:`) dostają adres załącznika. Czyszczenie to druga warstwa - na
 * wypadek błędu w pierwszej.
 */
export function bezpiecznyHtml(html: string, o: OpcjeRamki = {}): string {
  const czysty = czystyHtml(html)
    .replace(/\bsrc\s*=\s*("|')cid:([^"']+)\1/gi, (calosc, q: string, cid: string) => {
      const adres = o.obrazki?.[cid]
      return adres ? `src=${q}${adres.replace(/["'<>]/g, '')}${q}` : calosc
    })
  return (
    '<!doctype html><html><head><meta charset="utf-8">' +
    `<meta http-equiv="Content-Security-Policy" content="${polityka(o)}">` +
    '<base target="_blank">' +
    // Klik w link z maila nie zdradza nadawcy adresu D.E.C.K.
    '<meta name="referrer" content="no-referrer">' +
    '<style>body{font:14px/1.5 system-ui,sans-serif;margin:12px;color:#111;background:#fff;overflow-wrap:anywhere}img{max-width:100%;height:auto}</style>' +
    `</head><body>${czysty}</body></html>`
  )
}
