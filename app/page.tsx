import { after } from 'next/server'
import { redirect } from 'next/navigation'
import { ktoNaStronie } from '@/lib/auth/naStronie'
import { naAnalityke } from '@/lib/kokpit/analityka'
import { buildAlerts } from '@/lib/stats'
import { serieZWierszy } from '@/lib/kpi/serie'
import { DeckHub, type DaneDziennika, type DanePlanera } from '@/components/deck/DeckHub'
import { pulsSemestru } from '@/lib/planer/puls'
import { biezacySemestr } from '@/lib/planer/semestry'
import { dzisWarszawa, godzinaWarszawa } from '@/lib/czas'
import { faktyKokpitu, najblizszeWydarzenia } from '@/lib/asystent/fakty'
import {
  czytajOdprawe,
  odswiezOdpraweWTle,
  pobierzArkusz,
  pobierzObrazSkrzynki,
  pobierzPlaner,
} from '@/lib/asystent/dane'
import type { ZapisanaOdprawa } from '@/lib/asystent/odprawa'
import { mojTydzien } from '@/lib/kokpit/mojTydzien'
import { tresciNotatek } from '@/lib/asystent/pamiecDane'
import { statystykiStron } from '@/lib/strony/dane'
import { podsumujStrony, type PodsumowanieStron, type WynikStrony } from '@/lib/strony/model'
import { liczniki as licznikiSkrzynki } from '@/lib/skrzynka/dane'
import type { LicznikiSkrzynki } from '@/lib/skrzynka/typy'
import { czytajKsiege } from '@/lib/dziennik/dane'
import { obrazDziennika } from '@/lib/dziennik/obraz'
import { czytajZadania } from '@/lib/orbita/dane'
import { obrazOrbity, type ObrazOrbity } from '@/lib/orbita/obraz'
import type { PozycjaNaDzis } from '@/lib/nadzis/lista'
import { czytajCentrum } from '@/lib/centrum/dane'
import type { Centrum } from '@/lib/centrum/model'
import { pobierzNaDzis } from '@/lib/nadzis/zrodla'

/** Zapas na odprawę generowaną w tle po wysłaniu strony: mocny model, zapasowe i jedna poprawka liczb. */
export const maxDuration = 240

export default async function KokpitPage() {
  // Obie drogi wejścia. Sprawdzanie samego hasła odsyłało osoby na kodzie
  // na /login, a stamtąd useAuth odsyłał je z powrotem - pętla.
  const kto = await ktoNaStronie()
  if (!kto) redirect('/login')

  const teraz = new Date()
  const semestr = biezacySemestr(teraz)
  const dzis = dzisWarszawa(teraz)

  // Celowo bez `await`: strona idzie do przeglądarki od razu, a dane
  // dopływają strumieniem. Arkusz i Firestore pytamy równolegle i raz -
  // każdy panel bierze z tych samych dwóch obietnic.
  const arkusz = pobierzArkusz()
  const planer = pobierzPlaner(semestr.id, kto.rola)

  const analityka = arkusz.then(naAnalityke)
  const danePlanera: Promise<DanePlanera> = planer.then((p) => ({
    propozycje: p.propozycje,
    sesja: p.sesja,
    ok: p.ok,
    najblizsze: najblizszeWydarzenia(p.wydarzenia, dzis, 2),
    puls: pulsSemestru(p.wydarzenia, dzis),
  }))
  const fakty = Promise.all([arkusz, planer]).then(([a, p]) =>
    faktyKokpitu({
      rola: kto.rola,
      wydarzenia: p.wydarzenia,
      propozycje: p.propozycje,
      alerty: buildAlerts(a.rekrutacje, a.kohorty, serieZWierszy(a.punkty)).map((x) => ({ tytul: x.title })),
      dzis,
    }),
  )

  // Właściciel ma „Na dziś”; zarząd dostaje w tym miejscu własny kalendarz.
  const tydzien = kto.rola === 'owner' ? null : planer.then((p) => (p.ok ? mojTydzien(p.wydarzenia, kto.email, p.sklad, dzis) : null))

  // Asystent i Strony są tylko dla właściciela. Zapisaną odprawę pokazujemy od
  // razu; ewentualną nową liczymy już po wysłaniu strony.
  let odprawa: Promise<ZapisanaOdprawa | null> | null = null
  let strony: Promise<PodsumowanieStron | null> | null = null
  let skrzynka: Promise<LicznikiSkrzynki | null> | null = null
  let dziennik: Promise<DaneDziennika | null> | null = null
  let orbita: Promise<ObrazOrbity | null> | null = null
  let naDzis: Promise<PozycjaNaDzis[] | null> | null = null
  let systemy: Promise<Centrum | null> | null = null
  if (kto.rola === 'owner') {
    systemy = czytajCentrum(teraz.getTime()).catch((e) => {
      console.error('[centrum] kokpit:', e)
      return null
    })
    const zapisana = czytajOdprawe().catch(() => null)
    odprawa = zapisana
    // Jedno pobranie na wejście - kafelek i odprawa biorą z tej samej obietnicy.
    const wynikiStron: Promise<WynikStrony[] | null> = statystykiStron().catch((e) => {
      console.error('[strony] kokpit:', e)
      return null
    })
    strony = wynikiStron.then((w) => (w ? podsumujStrony(w) : null))
    // Same zapytania zliczające w Firestore - kokpit nigdy nie pyta Gmaila.
    const liczniki = licznikiSkrzynki(teraz.getTime()).catch((e) => {
      console.error('[skrzynka] kokpit:', e)
      return null
    })
    skrzynka = liczniki
    // Księga raz na wejście - kafelek i odprawa biorą z tej samej obietnicy.
    const ksiega = czytajKsiege().catch((e) => {
      console.error('[asystent] dziennik:', e)
      return null
    })
    dziennik = ksiega.then((k) => (k ? { otwarta: k.otwartaKadencjaId !== null, pozycje: obrazDziennika(k, dzis) } : null))
    const doOdprawy = dziennik.then((d) => d?.pozycje ?? null)
    // Zadania raz na wejście - kafelek Orbity i odprawa biorą z tej samej obietnicy.
    const zadania = czytajZadania().catch((e) => {
      console.error('[asystent] orbita:', e)
      return null
    })
    const obrazZadan = zadania.then((z) => (z ? obrazOrbity(z, dzis) : null))
    orbita = obrazZadan
    naDzis = pobierzNaDzis(teraz, { arkusz, planer, liczniki, ksiega, zadania, strony: wynikiStron }).catch((e) => {
      console.error('[na dziś] kokpit:', e)
      return null
    })
    after(() => odswiezOdpraweWTle({
      arkusz, planer, zapisana, notatki: tresciNotatek().catch(() => []), strony: wynikiStron.then((w) => w ?? []),
      skrzynka: () => pobierzObrazSkrzynki(teraz.getTime(), liczniki),
      dziennik: doOdprawy,
      orbita: obrazZadan,
      semestr: { id: semestr.id, nazwa: semestr.nazwa }, teraz,
    }))
  }

  return (
    <DeckHub
      rola={kto.rola}
      email={kto.email}
      kodem={kto.uid.startsWith('kod:')}
      godzina={godzinaWarszawa(teraz)}
      analityka={analityka}
      planer={danePlanera}
      fakty={fakty}
      odprawa={odprawa}
      strony={strony}
      skrzynka={skrzynka}
      dziennik={dziennik}
      orbita={orbita}
      naDzis={naDzis}
      tydzien={tydzien}
      systemy={systemy}
    />
  )
}
