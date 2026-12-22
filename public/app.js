import { initCalendar3 } from './modules/calendar3.js?v=3.0.3';
// public/app.js — точка входа фронтенда
import { initUI } from './modules/ui.js?v=3.0.3';
import { api, escapeHtml, nl2br, autoResizeTextarea } from './modules/utils.js?v=3.0.3';
import { initNavigation, goToScreen } from './modules/navigation.js?v=3.0.3';
import { initSongs } from './modules/songs.js?v=3.0.3';
import { initSetlists } from './modules/setlists.js?v=3.0.5';
import { initConcerts } from './modules/concerts.js?v=3.0.5';
import { initContent } from './modules/content.js?v=3.0.3';
import { initIdeas } from './modules/ideas.js?v=3.0.3';
import { initOfflineIndicator } from './modules/offline.js?v=3.0.3';
import { initPullToRefresh } from './modules/pullToRefresh.js?v=3.0.3';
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
    // Кнопки "Отмена" во всех модалках
    $(document).on('click', '.btn-cancel-modal, .close-zone-picker', function () {
        $(this).closest('.modal').hide();
    });
    // Закрытие по Escape
    $(document).on('keydown', function (e) {
        if (e.key === 'Escape')
            $('.modal').hide();
    });
    // Закрытие по клику на фон
    $(document).on('click', '.modal', function (e) {
        if (e.target === this)
            $(this).hide();
    });
    // Modal visibility follows legacy show/hide calls, including nested editors.
    const modals = [...document.querySelectorAll('.modal')];
    for (const modal of modals) {
        const content = modal.querySelector('.modal-content');
        const heading = content === null || content === void 0 ? void 0 : content.querySelector(':scope > h3');
        const close = content === null || content === void 0 ? void 0 : content.querySelector(':scope > [class^="close"]');
        if (heading) {
            const header = document.createElement('div');
            header.className = 'dialog-header';
            content.prepend(header);
            header.append(heading);
            if (close)
                header.append(close);
        }
    }
    const syncModals = () => { const active = modals.some(m => getComputedStyle(m).display !== 'none'); document.body.classList.toggle('dialog-open', active); };
    const observer = new MutationObserver(syncModals);
    modals.forEach(m => observer.observe(m, { attributes: true, attributeFilter: ['style', 'class'] }));
    const viewport = window.visualViewport;
    const resizeDialog = () => { document.documentElement.style.setProperty('--dialog-height', ((viewport === null || viewport === void 0 ? void 0 : viewport.height) || window.innerHeight) + 'px'); document.documentElement.style.setProperty('--dialog-top', ((viewport === null || viewport === void 0 ? void 0 : viewport.offsetTop) || 0) + 'px'); };
    viewport === null || viewport === void 0 ? void 0 : viewport.addEventListener('resize', resizeDialog);
    viewport === null || viewport === void 0 ? void 0 : viewport.addEventListener('scroll', resizeDialog);
    window.addEventListener('resize', resizeDialog);
    resizeDialog();
    syncModals();
    // Старт
    initUI();
    goToScreen('home');
});
