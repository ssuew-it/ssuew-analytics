// Odtworzenie bazy D.E.C.K. z pliku deck-kopia-RRRR-MM-DD.json.
//   npm run kopia -- <plik>               tylko porównuje, niczego nie zapisuje
//   npm run kopia -- <plik> --brakujace   zapisuje dokumenty, których w bazie nie ma
//   npm run kopia -- <plik> --nadpisz     zapisuje też te, które się różnią
// Dokumentów spoza kopii nigdy nie usuwa. Wymaga FIREBASE_SERVICE_ACCOUNT w środowisku.
import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { cert, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'

const [plik, tryb] = process.argv.slice(2)
if (!plik || (tryb && !['--brakujace', '--nadpisz'].includes(tryb))) {
  console.error('Użycie: npm run kopia -- <plik.json> [--brakujace | --nadpisz]')
  process.exit(1)
}
const klucz = process.env.FIREBASE_SERVICE_ACCOUNT
if (!klucz) {
  console.error('Brak FIREBASE_SERVICE_ACCOUNT w środowisku')
  process.exit(1)
}
const kopia = JSON.parse(readFileSync(plik, 'utf8'))
if (kopia.format !== 1 || !kopia.dokumenty) {
  console.error('To nie jest kopia D.E.C.K. w formacie 1')
  process.exit(1)
}

const db = getFirestore(initializeApp({ credential: cert(JSON.parse(klucz)) }))
const wpisy = Object.entries(kopia.dokumenty)
const brakujace = []
const rozne = []
for (let i = 0; i < wpisy.length; i += 300) {
  const czesc = wpisy.slice(i, i + 300)
  const stan = await db.getAll(...czesc.map(([s]) => db.doc(s)))
  stan.forEach((d, j) => {
    if (!d.exists) brakujace.push(czesc[j])
    else if (!isDeepStrictEqual(JSON.parse(JSON.stringify(d.data())), czesc[j][1])) rozne.push(czesc[j])
  })
}
console.log(`Kopia z ${kopia.utworzono}: ${wpisy.length} dokumentów, brakuje ${brakujace.length}, różni się ${rozne.length}`)
for (const [s] of brakujace) console.log(`  brak     ${s}`)
for (const [s] of rozne) console.log(`  różnica  ${s}`)

const doZapisu = tryb === '--nadpisz' ? [...brakujace, ...rozne] : tryb === '--brakujace' ? brakujace : []
for (let i = 0; i < doZapisu.length; i += 400) {
  const partia = db.batch()
  for (const [s, dane] of doZapisu.slice(i, i + 400)) partia.set(db.doc(s), dane)
  await partia.commit()
}
console.log(tryb ? `Zapisano ${doZapisu.length}` : 'Nic nie zapisano. Dodaj --brakujace albo --nadpisz.')
