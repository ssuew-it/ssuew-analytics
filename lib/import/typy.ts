export const ZBIORY = ['rekrutacje', 'kohorty', 'kpi', 'projekty', 'czlonkowie'] as const
export type ZbiorImportu = (typeof ZBIORY)[number]

export const NAZWY_ZBIOROW: Record<ZbiorImportu, string> = {
  rekrutacje: 'Rekrutacje', kohorty: 'Retencja', kpi: 'KPI', projekty: 'Projekty', czlonkowie: 'Członkowie',
}

export type Wartosc = string | number | boolean | number[]

/** Jeden wiersz do zapisania. Pole, którego nie ma, zostaje w arkuszu bez zmian. */
export interface WierszImportu {
  zbior: ZbiorImportu
  pola: Record<string, Wartosc>
  /** Co odczytaliśmy inaczej, niż było napisane - do pokazania przed zapisem. */
  uwaga?: string
  /** Wiersza nie da się zapisać i dlaczego. */
  blad?: string
}

/** Pola zbioru: tekstowe klucze rozpoznają wiersz, reszta to dane. */
export const POLA: Record<ZbiorImportu, { klucz: string[]; liczby: string[]; calkowite: string[]; teksty: string[]; wymagane: string[] }> = {
  rekrutacje: { klucz: ['edycja'], liczby: ['rok', 'zgloszenia', 'przyjeci'], calkowite: ['rok', 'zgloszenia', 'przyjeci'], teksty: ['edycja', 'sezon'], wymagane: ['zgloszenia', 'przyjeci'] },
  kohorty: {
    klucz: ['edycja'],
    liczby: ['rok', 'n_czlonkow', 'avg_retention_sem', 'max_retention_sem'],
    calkowite: ['rok', 'n_czlonkow', 'max_retention_sem'],
    teksty: ['edycja', 'sezon'],
    wymagane: ['n_czlonkow', 'avg_retention_sem', 'max_retention_sem'],
  },
  kpi: { klucz: ['kategoria', 'nazwa', 'okres'], liczby: ['wartosc'], calkowite: [], teksty: ['kategoria', 'nazwa', 'okres'], wymagane: ['wartosc'] },
  projekty: {
    klucz: ['projekt', 'edycja'],
    liczby: ['budzet_plan', 'budzet_wydany', 'przedluzenia', 'aplikujacy', 'uczestnicy', 'partnerzy_fin', 'partnerzy_barter'],
    calkowite: ['przedluzenia', 'aplikujacy', 'uczestnicy', 'partnerzy_fin', 'partnerzy_barter'],
    teksty: ['projekt', 'edycja', 'obszar', 'problemy'],
    wymagane: [],
  },
  czlonkowie: { klucz: ['kohorta_edycja', 'imie_nazwisko'], liczby: [], calkowite: [], teksty: ['kohorta_edycja', 'imie_nazwisko', 'status'], wymagane: [] },
}

export const NAZWY_POL: Record<string, string> = {
  zgloszenia: 'zgłoszenia', przyjeci: 'przyjęci', sezon: 'sezon', rok: 'rok',
  n_czlonkow: 'liczebność', avg_retention_sem: 'średnia retencja', max_retention_sem: 'najdłuższa retencja', in_progress: 'w toku',
  wartosc: 'wartość', obszar: 'obszar', budzet_plan: 'budżet przyznany', budzet_wydany: 'budżet wydany', przedluzenia: 'przedłużenia',
  aplikujacy: 'aplikujący', uczestnicy: 'uczestnicy', partnerzy_fin: 'partnerzy finansowi', partnerzy_barter: 'partnerzy barterowi', problemy: 'problemy',
  status: 'status', aktywnosc: 'aktywne semestry',
}

export const MAKS_WIERSZY = 400
