/* Powiadomienia D.E.C.K. Celowo bez pamięci podręcznej: aplikacja zawsze pokazuje świeże dane z serwera. */

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

self.addEventListener('push', (e) => {
  let d = {}
  try {
    d = e.data ? e.data.json() : {}
  } catch {
    // Uszkodzona treść - iPhone i tak wymaga pokazania powiadomienia, inaczej odbiera zgodę.
  }
  const pokaz = self.registration.showNotification(d.tytul || 'D.E.C.K.', {
    body: d.tresc || 'Otwórz kokpit, żeby zobaczyć listę na dziś.',
    icon: '/ikona-192.png',
    // Nowa lista zastępuje poprzednią, zamiast układać się w stos. Alarmy mają własny tag na stronę.
    tag: d.tag || 'na-dzis',
    // Zastąpione „nie działa” na „znowu działa” też ma się odezwać.
    renotify: Boolean(d.tag),
    data: { link: d.link || '/' },
  })
  const licznik = self.navigator.setAppBadge && d.ile ? self.navigator.setAppBadge(d.ile).catch(() => {}) : null
  e.waitUntil(Promise.all([pokaz, licznik]))
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const adres = new URL(e.notification.data?.link || '/', self.location.origin)
  // Tylko własne strony - treść powiadomienia nie może wyprowadzić poza aplikację.
  const cel = adres.origin === self.location.origin ? adres.href : self.location.origin
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((okna) => {
      const okno = okna[0]
      if (!okno) return self.clients.openWindow(cel)
      return okno.focus().then((o) => o.navigate(cel)).catch(() => self.clients.openWindow(cel))
    }),
  )
})
