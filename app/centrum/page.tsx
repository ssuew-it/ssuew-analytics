import type { Metadata } from 'next'
import { Centrum } from '@/components/centrum/Centrum'

export const metadata: Metadata = { title: 'Centrum dowodzenia - Zespół IT Samorządu', robots: { index: false } }

/** Bez logowania, bo sesja na telewizorze w biurze i tak by wygasła. Co wolno tu pokazać, pilnuje `zlozCentrum`. */
export default function CentrumPage() {
  return <Centrum />
}
