// 3.0.3: network-only worker; never intercept authentication or private data.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil((async () => {
    try {
        const names = await caches.keys();
        await Promise.all(names.filter(name => name.startsWith('moj-raider')).map(name => caches.delete(name)));
    } catch (error) { console.warn('Cache cleanup:', error); }
    await self.clients.claim();
})()));
