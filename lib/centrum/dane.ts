import { czytajRepozytoria, itPodlaczone } from '@/lib/it/dane'
import { czytajPomiary } from '@/lib/status/dane'
import { zlozStatus } from '@/lib/status/model'
import { zlozCentrum, type Centrum } from './model'

/** Bez tokenu GitHuba zostają same stany stron, bez pomiarów strażnika same wdrożenia. */
export async function czytajCentrum(teraz: number): Promise<Centrum> {
  const [repozytoria, pomiary] = await Promise.all([
    itPodlaczone() ? czytajRepozytoria() : null,
    czytajPomiary(teraz).catch((e) => {
      console.error('[centrum] pomiary:', e)
      return null
    }),
  ])
  return zlozCentrum(repozytoria, pomiary && zlozStatus(pomiary.awarie, pomiary.sprawdzono, teraz, pomiary.czasy), teraz)
}
