import { zapytajModel } from '@/lib/asystent/model'
import { tresciNotatek } from '@/lib/asystent/pamiecDane'
import { INSTRUKCJE, gotowySzkic, maLuki, tekstWatku, wiadomoscAsystenta } from './asystent'
import { czytajSprawe, czytajStan, czytajUstawienia, zapiszDzialania } from './dane'
import { trybDzialania } from './dzialania'
import { BladSkrzynki } from './google'
import { przygotujOdpowiedz, zbudujMail } from './mime'
import { czytajWatekDlaModelu, klientGmaila, nasz, zRozlaczeniem } from './synchronizacja'
import { podpowiedzDW } from './szkice'
import { odczytajWatekPelny } from './tresc'
import type { WynikSzkicu } from './typy'
import { NADAWCA } from './wykonanie'

/**
 * Szkic odpowiedzi w Gmailu (projekt §9, E7). Nic nie wysyła: człowiek
 * otwiera szkic, poprawia i klika „Wyślij”. Wątek, w którym ktoś już zaczął
 * pisać, zostaje nietknięty. W trybie próbnym nie pytamy nawet modelu.
 */
export async function utworzSzkicWGmailu(id: string, teraz = Date.now()): Promise<WynikSzkicu | null> {
  const [s, u, stan] = await Promise.all([czytajSprawe(id), czytajUstawienia(), czytajStan()])
  if (!s) return null
  const dw = podpowiedzDW(s, u.zespol)
  const wpis = (wynik: 'wykonano' | 'probnie') =>
    zapiszDzialania([{ kiedy: teraz, watek: id, rodzaj: 'szkic', szczegoly: `szkic odpowiedzi${dw ? `, DW: ${dw.imie}` : ''}`, powod: 'przycisk w panelu', wynik }])
  if (trybDzialania(u.przelaczniki, 'szkic') === 'probnie') {
    await wpis('probnie')
    return { wynik: 'probnie' }
  }
  if (!stan?.zmiany) throw new BladSkrzynki('brak-zgody', 'Token bez gmail.modify')

  const watek = await czytajWatekDlaModelu(id)
  if ((watek.messages ?? []).some((m) => m.labelIds?.includes('DRAFT'))) return { wynik: 'jest-szkic' }
  const notatki = await tresciNotatek().catch(() => [] as string[])
  const tresc = tekstWatku(odczytajWatekPelny(watek), nasz())
  const odpowiedz = await zapytajModel({
    instrukcja: INSTRUKCJE.szkic,
    wiadomosci: [{ rola: 'user', tekst: wiadomoscAsystenta(s.temat, tresc, notatki, s.kategoria) }],
  })
  const tekst = gotowySzkic(odpowiedz.tekst, tresc, notatki)
  await zRozlaczeniem(async () => {
    const g = await klientGmaila()
    const odp = przygotujOdpowiedz(await g.watekDoOdpowiedzi(id), nasz())
    if (!odp) throw new BladSkrzynki('brak-adresata', `Wątek ${id} bez adresata`)
    const mail = zbudujMail({
      od: nasz(), nazwaOd: NADAWCA, ...odp, ...(dw ? { dw: dw.adres } : {}), tekst, stopka: u.stopka, stopkaHtml: u.stopkaHtml, pliki: [],
    })
    await g.utworzSzkic(mail, id)
  })
  await wpis('wykonano').catch((e) => console.error('[skrzynka] dziennik szkicu:', e))
  return { wynik: 'utworzono', dw: dw?.imie ?? null, luki: maLuki(tekst) }
}
