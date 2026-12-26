import type { Metadata, Viewport } from 'next'
import './globals.css'
import { Paleta } from '@/components/paleta/Paleta'
import { AuthProvider } from '@/lib/auth/useAuth'

export const metadata: Metadata = {
  title: 'DECK',
  description: 'Prywatne centrum dowodzenia - analityka SSUEW, planer semestru, zadania i strony',
  appleWebApp: { capable: true, title: 'DECK', statusBarStyle: 'black' },
}

export const viewport: Viewport = { themeColor: '#07090D' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pl">
      <body className="antialiased">
        <AuthProvider>
          {children}
          <Paleta />
        </AuthProvider>
      </body>
    </html>
  )
}
