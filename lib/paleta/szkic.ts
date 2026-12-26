/**
 * Tytuł nowego wydarzenia przekazany z Ctrl+K do Planera. Przez pamięć strony,
 * nie przez adres: tytuł trafiłby do historii przeglądarki i logów serwera.
 */
let szkic = ''

export const zapiszSzkic = (tytul: string) => void (szkic = tytul)
export const czytajSzkic = () => szkic
