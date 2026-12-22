// Update the cleanup worker on both authenticated and login pages.
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .then(function (registration) { return registration.update(); })
        .catch(function (error) { console.warn('Service Worker update:', error); });
}
