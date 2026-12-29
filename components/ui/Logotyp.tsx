import Image from 'next/image'
import { Settings2 } from 'lucide-react'

const PLIKI: Record<string, string> = {
  'samorzad-uew': 'samorzad-uew.svg',
  'dni-adaptacyjne2026': 'dni-adaptacyjne2026.webp',
  adapciak: 'adapciak.webp',
  'crmp-system': 'crmp-system.svg',
  'admin-os': 'admin-os.svg',
  ssuacademy: 'ssuacademy.webp',
  'baza-kz': 'baza-kz.webp',
  'ssuew-analytics': 'ssuew-analytics.webp',
}

/** Logotyp projektu na kafelku, ozdobny - nazwa stoi zawsze obok. Projekt bez własnego znaku dostaje ikonę. */
export function Logotyp({ projekt, className = '' }: { projekt: string; className?: string }) {
  const plik = PLIKI[projekt]
  return (
    <span className={`logotyp ${className}`} aria-hidden="true">
      {plik ? <Image src={`/logotypy/${plik}`} alt="" width={192} height={192} unoptimized /> : <Settings2 strokeWidth={1.5} />}
    </span>
  )
}
