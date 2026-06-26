const CACHE = 'cms-profil-v1';

const PRECACHE = [
  '/',
  '/index.html',
  '/login.html',
  '/style.css',
  '/script.js',
  '/router.js',
  '/camera.js',
  '/animations.js',
  '/nisa.jpeg',
  '/offline.html' // Halaman fallback offline (Challenge 2)
];

// --- INSTALL: pre-cache app-shell ---
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE))
  );
  self.skipWaiting(); // SW baru langsung aktif
});

// --- ACTIVATE: hapus cache versi lama ---
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim(); // Ambil kendali atas tab yang terbuka
});

// --- FETCH: terapkan strategi cache ---
self.addEventListener('fetch', (event) => {
  const { request } = event;
  
  // Hanya tangani metode GET; biarkan POST/PUT/DELETE langsung ke jaringan
  if (request.method !== 'GET') return;
  
  const url = new URL(request.url);
  
  // Mode Navigasi Halaman -> Network-First dengan fallback ke /offline.html (Challenge 2)
  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, '/offline.html'));
    return;
  }
  
  // Kelola request same-origin saja
  if (url.origin !== self.location.origin) return;
  
  // Endpoint API -> Network-First (dinamis), fallback ke cache jika offline
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(networkFirst(request));
    return;
  }
  
  // Aset statis lainnya -> Network-First agar selalu mendapatkan yang terbaru, fallback ke cache jika offline
  event.respondWith(networkFirst(request));
});

/**
 * Strategi Network-First: coba jaringan dahulu, simpan ke cache jika sukses,
 * jika gagal gunakan data cache, atau kembalikan fallbackUrl jika ditentukan.
 */
async function networkFirst(request, fallbackUrl) {
  try {
    const res = await fetch(request);
    if (res.ok) {
      const cache = await caches.open(CACHE);
      cache.put(request, res.clone());
    }
    return res;
  } catch (err) {
    const cached = await caches.match(request);
    if (cached) return cached;
    if (fallbackUrl) {
      const fallback = await caches.match(fallbackUrl);
      if (fallback) return fallback;
    }
    return Response.error();
  }
}

// --- PUSH: Terima notifikasi dari server ---
self.addEventListener('push', (event) => {
  let data = { title: 'CMS Profil', body: 'Ada pembaruan data artikel' };
  
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data.body = event.data.text();
    }
  }
  
  const options = {
    body: data.body,
    icon: data.icon || '/nisa.jpeg',
    badge: data.icon || '/nisa.jpeg',
    data: { url: data.url || '/' },
    vibrate: [100, 50, 100],
  };
  
  event.waitUntil(self.registration.showNotification(data.title, options));
});

// --- NOTIFICATIONCLICK: Klik notifikasi mengarah ke link terkait ---
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = event.notification.data?.url || '/';
  
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      // Fokus ke tab jika sudah terbuka
      for (const client of wins) {
        if ('focus' in client) {
          client.navigate(target);
          return client.focus();
        }
      }
      // Buka tab baru jika belum terbuka
      return clients.openWindow(target);
    })
  );
});
