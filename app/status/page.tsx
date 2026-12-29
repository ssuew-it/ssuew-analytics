import type { Metadata } from 'next'
import { Status } from '@/components/status/Status'
import { czytajPomiary } from '@/lib/status/dane'
import { zlozStatus } from '@/lib/status/model'

export const metadata: Metadata = {
  title: 'Stan stron Samorządu Studentów UEW',
  description: 'Czy strony i systemy Samorządu Studentów UEW działają, i kiedy ostatnio nie działały.',
}
export const dynamic = 'force-dynamic'

/** Publiczna, bez logowania. */
export default async function StatusPage() {
  const teraz = new Date().getTime()
  const status = await czytajPomiary(teraz).then((p) => zlozStatus(p.awarie, p.sprawdzono, teraz)).catch((e) => {
    console.error('[status]', e)
    return null
  })
  return <Status status={status} />
}
