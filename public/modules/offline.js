// Private application: no offline persistence of user data.
export const OFFLINE_CACHE_KEY = 'raider_offline_data';
try {
    localStorage.removeItem(OFFLINE_CACHE_KEY);
}
catch (e) { }
export function saveToOfflineCache(data) { }
export function loadFromOfflineCache() { return null; }
export function initOfflineIndicator() {
    const el = document.getElementById('connection-status');
    if (!el)
        return;
    const update = () => { el.style.display = navigator.onLine ? 'none' : 'block'; };
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    update();
}
