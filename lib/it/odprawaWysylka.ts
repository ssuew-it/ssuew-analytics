import { dzisWarszawa } from '@/lib/czas'
import { naIso } from '@/lib/planer/trwanie'
import { wyslijMailSystemowy } from '@/lib/skrzynka/synchronizacja'
import { itPodlaczone } from './dane'
import { czytajItZKartami } from './karty'
import { htmlOdprawy, tekstOdprawy, tematOdprawy, zlozOdprawe } from './odprawa'
import { czytajAdresyOdprawy, sprawyZespolu, zajmijOdprawe, zwolnijOdprawe } from './zespolDane'

export type WynikOdprawy = 'nie-dzis' | 'wylaczona' | 'juz-wyslana' | 'wyslana' | 'blad'

/** W poniedziałek rano, osobny mail do każdej osoby z listy (bez pokazywania cudzych adresów). */
export async function poniedzialkowaOdprawa(teraz: Date): Promise<WynikOdprawy> {
  const dzis = dzisWarszawa(teraz)
  if (new Date(`${naIso(dzis)}T12:00:00Z`).getUTCDay() !== 1) return 'nie-dzis'
  const adresy = await czytajAdresyOdprawy()
  if (!adresy.length || !itPodlaczone()) return 'wylaczona'
  if (!(await zajmijOdprawe(naIso(dzis)))) return 'juz-wyslana'
  try {
    // Bez danych z GitHuba mail mówiłby „nic nie zalega”, więc wtedy nie wychodzi.
    const [repozytoria, zespol] = await Promise.all([czytajItZKartami(), sprawyZespolu(teraz)])
    const o = zlozOdprawe(repozytoria, zespol, teraz)
    const deck = (process.env.SKRZYNKA_ADRES ?? '').replace(/\/+$/, '')
    let wyslane = 0
    for (const adres of adresy) {
      await wyslijMailSystemowy({ do: adres, temat: tematOdprawy(o), tekst: tekstOdprawy(o, deck), html: htmlOdprawy(o, deck) })
        .then(() => wyslane++, (e) => console.error('[it] odprawa:', e))
    }
    if (wyslane) return 'wyslana'
  } catch (e) {
    console.error('[it] odprawa:', e)
  }
  await zwolnijOdprawe().catch(() => {})
  return 'blad'
}
