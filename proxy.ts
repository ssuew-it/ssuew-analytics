import { NextResponse, type NextRequest } from 'next/server'
import { PARAM_POWROTU } from '@/lib/auth/powrot'

const PUBLICZNE = ['/login', '/zglos', '/status', '/centrum']

/**
 * Wyłącznie wygoda: nie pokazuj pustych ekranów bez sesji.
 * Bezpieczeństwo siedzi w trasach /api/*, które weryfikują podpis tokenu
 * (lib/auth/guard.ts). Weryfikacja podpisu przy każdym żądaniu o obrazek
 * byłaby kosztem bez pożytku.
 */
export function proxy(req: NextRequest) {
  const sciezka = req.nextUrl.pathname
  if (PUBLICZNE.includes(sciezka) || sciezka.startsWith('/api')) return NextResponse.next()

  // Dwie drogi wejścia: konto z hasłem albo kod. Wystarczy jedna.
  const maSesje = req.cookies.get('deck_session') || req.cookies.get('deck_kod')
  if (!maSesje) {
    const url = req.nextUrl.clone()
    url.pathname = '/login'
    // Po wygaśnięciu ciasteczka logowanie zwykle samo odnawia sesję - ma wtedy
    // wrócić tam, dokąd szedł użytkownik, a nie na kokpit.
    url.search = ''
    if (sciezka !== '/') url.searchParams.set(PARAM_POWROTU, sciezka + req.nextUrl.search)
    return NextResponse.redirect(url)
  }
  return NextResponse.next()
}

// Manifest i service worker przeglądarka pobiera bez ciasteczek - przekierowane
// na /login psułyby dodanie do ekranu głównego i powiadomienia. `klipy/` to tła
// filmu bez żadnych danych - wideo w kawałkach budziłoby funkcję przy każdym.
export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest$|sw.js$|klipy/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
