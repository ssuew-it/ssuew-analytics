import { cert, getApps, initializeApp, type App } from 'firebase-admin/app'
import { getFirestore, type Firestore } from 'firebase-admin/firestore'

/**
 * Admin SDK omija reguły Firestore. Każde miejsce, które z niego korzysta, MUSI
 * samo sprawdzić, kto pyta - inaczej byłoby otwartym oknem do bazy.
 *
 * Inicjalizacja jest idempotentna, bo Next trzyma jeden proces dla wielu tras,
 * a dwa wywołania `initializeApp` rzucają błędem o powtórzonej aplikacji.
 */
function aplikacja(): App {
  if (getApps().length) return getApps()[0]
  const klucz = process.env.FIREBASE_SERVICE_ACCOUNT
  if (!klucz) throw new Error('Brak FIREBASE_SERVICE_ACCOUNT')
  return initializeApp({ credential: cert(JSON.parse(klucz)) })
}

export function bazaAdmin(): Firestore {
  return getFirestore(aplikacja())
}

export function wydarzeniaRef(semestrId: string) {
  return bazaAdmin().collection('semestry').doc(semestrId).collection('wydarzenia')
}

export function propozycjeRef(semestrId: string) {
  return bazaAdmin().collection('semestry').doc(semestrId).collection('propozycje')
}

export function semestrRef(semestrId: string) {
  return bazaAdmin().collection('semestry').doc(semestrId)
}

export function komentarzeRef(semestrId: string) {
  return bazaAdmin().collection('semestry').doc(semestrId).collection('komentarze')
}

export function obecnoscRef(semestrId: string) {
  return bazaAdmin().collection('semestry').doc(semestrId).collection('obecnosc')
}

export function ustawieniaRef(nazwa: string) {
  return bazaAdmin().collection('ustawienia').doc(nazwa)
}

/**
 * Odprawa asystenta. Kolekcja nie ma reguły klienta, więc jest zamknięta regułą
 * końcową - czyta i pisze wyłącznie serwer. Zarząd jej nie zobaczy.
 */
export function odprawaRef() {
  return bazaAdmin().collection('asystent').doc('odprawa')
}

/** Którym modelem powstaje odprawa - wybór właściciela ze strony porównania. */
export function ustawieniaAsystentaRef() {
  return bazaAdmin().collection('asystent').doc('ustawienia')
}

/** Rozmowy asystenta - tylko serwer; reguła końcowa zamyka je przed przeglądarką. */
export function rozmowyRef() {
  return bazaAdmin().collection('asystentRozmowy')
}

/** Dziennik Stratega - tylko serwer; reguła końcowa zamyka kolekcje przed przeglądarką. */
export function dziennikKadencjeRef() {
  return bazaAdmin().collection('dziennikKadencje')
}

export function dziennikWpisyRef() {
  return bazaAdmin().collection('dziennikWpisy')
}

/** Wskaźnik otwartej kadencji - otwarcie i zamknięcie to transakcja na nim. */
export function dziennikStanRef() {
  return bazaAdmin().collection('dziennik').doc('stan')
}

/** Licznik prób kodu na adres (skrót IP) - tylko serwer; reguła końcowa zamyka kolekcję. */
export function probyKoduRef(id: string) {
  return bazaAdmin().collection('probyKodu').doc(id)
}

/** Orbita - zadania z etapami; tylko serwer, reguła końcowa zamyka kolekcję przed przeglądarką. */
export function orbitaZadaniaRef() {
  return bazaAdmin().collection('orbitaZadania')
}

/**
 * Zespół IT, tylko serwer. `karty` - klucz to nazwa repozytorium; `dostepy` - kto ma
 * dostęp do czego, nigdy hasła; `odprawa` - adresy i dzień ostatniej wysyłki;
 * `alarm` - o których awariach telefon już wie; `pr` - które PR-y są już na tablicy;
 * `opisy` - streszczenia PR-ów od asystenta.
 */
export function zespolItRef(dokument: 'karty' | 'dostepy' | 'odprawa' | 'zadania' | 'alarm' | 'pr' | 'opisy') {
  return bazaAdmin().collection('zespolIt').doc(dokument)
}

/** Zgłoszenia z publicznego formularza `/zglos`. Z kontaktem, więc znikają po zamknięciu i nie wchodzą do kopii. */
export function zgloszeniaItRef() {
  return bazaAdmin().collection('zgloszeniaIt')
}

/** Notatki asystenta - tylko serwer; reguła końcowa zamyka je przed przeglądarką. */
export function notatkiRef() {
  return bazaAdmin().collection('asystentNotatki')
}

/**
 * Lista stron panelu Strony. Celowo poza `ustawienia/` - tamtą kolekcję reguła
 * daje do odczytu zarządowi, a strony są tylko dla właściciela. Kolekcja
 * `strony` nie ma reguły klienta, więc zamyka ją reguła końcowa.
 */
export function stronyRef() {
  return bazaAdmin().collection('strony').doc('lista')
}

/** Skrzynka kontakt@: stan połączenia (z zaszyfrowanym tokenem) i ustawienia. Tylko serwer - reguła końcowa. */
export function skrzynkaStanRef() {
  return bazaAdmin().collection('skrzynka').doc('stan')
}

export function skrzynkaUstawieniaRef() {
  return bazaAdmin().collection('skrzynka').doc('ustawienia')
}

/** Liczniki: numery spraw w roku i zwrotki dnia. Tylko serwer - reguła końcowa. */
export function skrzynkaLicznikRef(dokument: 'numery' | 'zwrotki') {
  return bazaAdmin().collection('skrzynka').doc(dokument)
}

/** Kto i kiedy dostał autozwrotkę (id = adres) - pilnuje odstępu 7 dni. */
export function zwrotkiRef() {
  return bazaAdmin().collection('skrzynkaZwrotki')
}

/** Sprawy (wątki Gmaila), kontakty i organizacje - tylko serwer; reguła końcowa zamyka je przed przeglądarką. */
export function sprawyRef() {
  return bazaAdmin().collection('skrzynkaSprawy')
}

export function kontaktyRef() {
  return bazaAdmin().collection('skrzynkaKontakty')
}

/** Dziennik automatycznych zmian w Gmailu (także próbnych) - tylko serwer, 90 dni. */
export function dzialaniaRef() {
  return bazaAdmin().collection('skrzynkaDzialania')
}

/**
 * „Na dziś”: decyzje (zrobione, odłożone), ustawienia, klucze powiadomień,
 * znacznik wysyłki i seria czystych dni. Tylko serwer - reguła końcowa.
 */
export function naDzisRef(dokument: 'decyzje' | 'ustawienia' | 'klucze' | 'wysylka' | 'seria') {
  return bazaAdmin().collection('naDzis').doc(dokument)
}

/** Telefony i przeglądarki z włączonymi powiadomieniami - tylko serwer. */
export function urzadzeniaRef() {
  return bazaAdmin().collection('naDzisUrzadzenia')
}

/** Wynik ostatniej kopii zapasowej całości. Tylko serwer - reguła końcowa. */
export function kopiaStanRef() {
  return bazaAdmin().collection('kopia').doc('stan')
}

export function organizacjeRef() {
  return bazaAdmin().collection('skrzynkaOrganizacje')
}

/** Poprawki właściciela do sprawozdania; dokument na okres (`2026`, `2026Z`). Tylko serwer - reguła końcowa. */
export function sprawozdanieRef(zakres: string) {
  return bazaAdmin().collection('sprawozdania').doc(zakres)
}
