import { dzisWarszawa } from '@/lib/czas'
import type { Rola } from '@/lib/auth/role'
import { biezacySemestr } from '@/lib/planer/semestry'
import { statystykiStron } from '@/lib/strony/dane'
import { daneProjektu, pobierzArkusz, pobierzObrazDziennika, pobierzObrazOrbity, pobierzObrazSkrzynki, pobierzPlaner, zbudujKontekst } from './dane'
import type { KontekstProjektu } from './kontekst'
import { tresciNotatek } from './pamiecDane'

/** Świeży obraz całego projektu dla asystenta - ten sam dla odprawy, porównania modeli i czatu. */
export async function obrazTeraz(rola: Rola, teraz: Date): Promise<KontekstProjektu> {
  const semestr = biezacySemestr(teraz)
  const dzis = dzisWarszawa(teraz)
  const [a, p, notatki, strony, skrzynka, dziennik, orbita] = await Promise.all([
    pobierzArkusz(),
    pobierzPlaner(semestr.id, rola),
    tresciNotatek().catch(() => []),
    statystykiStron().catch(() => []),
    pobierzObrazSkrzynki(teraz.getTime()),
    pobierzObrazDziennika(dzis),
    pobierzObrazOrbity(dzis),
  ])
  return zbudujKontekst(daneProjektu(a, p, { id: semestr.id, nazwa: semestr.nazwa }, notatki, strony, skrzynka, dziennik, orbita), dzis)
}
