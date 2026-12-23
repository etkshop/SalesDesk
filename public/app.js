import { initDialogs } from './modules/dialogs.js?v=3.0.7';
import { initCalendar3 } from './modules/calendar3.js?v=3.0.12';
// public/app.js — точка входа фронтенда
import { initUI } from './modules/ui.js?v=3.0.13';
import { api, escapeHtml, nl2br, autoResizeTextarea } from './modules/utils.js?v=3.0.3';
import { initNavigation, goToScreen } from './modules/navigation.js?v=3.0.12';
import { initSongs } from './modules/songs.js?v=3.0.13';
import { initSetlists } from './modules/setlists.js?v=3.0.13';
import { initConcerts } from './modules/concerts.js?v=3.0.13';
import { initContent } from './modules/content.js?v=3.0.12';
import { initIdeas } from './modules/ideas.js?v=3.0.12';
import { initOfflineIndicator } from './modules/offline.js?v=3.0.3';
import { initPullToRefresh } from './modules/pullToRefresh.js?v=3.0.12';
$(function () {
    var _a;
    // All jQuery API requests carry the CSRF token, including legacy $.post calls.
    const csrf = ((_a = document.querySelector('meta[name="csrf-token"]')) === null || _a === void 0 ? void 0 : _a.content) || '';
    $.ajaxSetup({
        beforeSend: function (xhr, settings) {
            const url = new URL(settings.url || '', window.location.href);
            if (url.origin === window.location.origin && url.pathname.endsWith('/api.php')) {
                xhr.setRequestHeader('X-CSRF-Token', csrf);
            }
        }
    });
    // Утилиты
    autoResizeTextarea();
    // Офлайн-индикатор
    initOfflineIndicator();
    // Навигация
    initNavigation();
    initCalendar3();
    // Модули
    initSongs();
    initSetlists();
    initConcerts();
    initContent();
    initIdeas();
    // Pull-to-refresh
    initPullToRefresh();
    initDialogs();
    // Старт
    initUI();
    goToScreen('home');
});
