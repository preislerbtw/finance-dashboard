
// service worker simples: guarda a "casca" do app para abrir mesmo sem internet.
// dados financeiros (/api) NUNCA são guardados em cache.
// compilado para dist/sw.js pelo "npm run build" (tsconfig.w.json)

;(() => {
  const sw = self as unknown as {
    location: { origin: string }
    clients: { claim(): Promise<void> }
    skipWaiting(): Promise<void>
    addEventListener(
      type: 'install' | 'activate',
      listener: (event: {
        waitUntil(promise: Promise<unknown>): void
      }) => void,
    ): void
    addEventListener(
      type: 'fetch',
      listener: (event: {
        request: Request
        respondWith(response: Promise<Response>): void
      }) => void,
    ): void
  }

  const CACHE = 'financas-v1'

  const SHELL = [
    '/',
    '/manifest.webmanifest',
    '/icons/icon-192.png',
    '/icons/icon-512.png',
  ]

  // Instalação
  sw.addEventListener('install', (event) => {
    event.waitUntil(
      caches.open(CACHE).then((cache) => cache.addAll(SHELL)),
    )

    sw.skipWaiting()
  })

  // Ativação
  sw.addEventListener('activate', (event) => {
    event.waitUntil(
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((key) => key !== CACHE)
              .map((key) => caches.delete(key)),
          ),
        )
        .then(() => sw.clients.claim()),
    )
  })

  // Interceptação das requisições
  sw.addEventListener('fetch', (event) => {
    const req = event.request
    const url = new URL(req.url)

    // Não guardar dados da API em cache
    if (
      req.method !== 'GET' ||
      url.origin !== sw.location.origin ||
      url.pathname.startsWith('/api')
    ) {
      return
    }

    // Rede primeiro; cache como alternativa offline
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone()

            caches.open(CACHE).then((cache) => {
              cache.put(req, copy)
            })
          }

          return res
        })
        .catch(async () => {
          const hit = await caches.match(req)

          if (hit) return hit

          return (
            (req.mode === 'navigate' && (await caches.match('/'))) ||
            Response.error()
          )
        }),
    )
  })
})()
