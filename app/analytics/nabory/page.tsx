import { Suspense } from 'react'
import NaboryClient from '@/components/modules/NaboryClient'
import { ModuleSkeleton } from '@/components/ui/ModuleSkeleton'

export default function Page() {
  return (
    <Suspense fallback={<ModuleSkeleton />}>
      <NaboryClient />
    </Suspense>
  )
}
