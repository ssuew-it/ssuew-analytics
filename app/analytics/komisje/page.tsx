import { Suspense } from 'react'
import KomisjeClient from '@/components/modules/KomisjeClient'
import { ModuleSkeleton } from '@/components/ui/ModuleSkeleton'

export default function Page() {
  return (
    <Suspense fallback={<ModuleSkeleton />}>
      <KomisjeClient />
    </Suspense>
  )
}
