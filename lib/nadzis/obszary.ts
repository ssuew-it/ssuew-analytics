import type { ObszarNaDzis } from './lista'

/** Nazwy modułów na ekranie - te same na liście, mapie i w raporcie. */
export const OBSZARY: Record<ObszarNaDzis, string> = {
  system: 'System', skrzynka: 'Skrzynka', orbita: 'Orbita', dziennik: 'Dziennik', planer: 'Sesja Operacyjna', analityka: 'Analityka', strony: 'Strony', it: 'Zespół IT',
}
