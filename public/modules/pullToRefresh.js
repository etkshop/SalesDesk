// public/modules/pullToRefresh.js
export function initPullToRefresh() {
    const indicator = document.getElementById('pull-refresh-indicator');
    if (!indicator)
        return;
    const arrow = indicator.querySelector('.pull-arrow');
    const text = indicator.querySelector('.pull-text');
    let startY = 0, currentY = 0, isPulling = false, isRefreshing = false;
    const THRESHOLD = 80;
    const isAtTop = () => window.scrollY <= 0;
    const getRefreshFunction = () => {
        if ($('#screen-calendar').hasClass('active'))
            return window.loadCalendar3;
        if ($('#screen-home').hasClass('active'))
            return window.loadHome;
        if ($('#screen-songs').hasClass('active'))
            return window.loadSongs;
        if ($('#screen-setlists').hasClass('active'))
            return window.loadSetlistsTemplates;
        if ($('#screen-concerts').hasClass('active'))
            return window.loadConcerts;
        if ($('#screen-content').hasClass('active'))
            return window.isAllTasksView() ? window.loadAllPendingTasks : window.renderCalendar;
        if ($('#screen-ideas').hasClass('active'))
            return window.loadIdeas;
        return null;
    };
    document.addEventListener('touchstart', e => {
        if (document.body.classList.contains("stage-active") || document.body.classList.contains("dialog-open") || document.querySelector('dialog[open]') || isRefreshing || !isAtTop())
            return;
        startY = currentY = e.touches[0].clientY;
        isPulling = true;
    }, { passive: true });
    document.addEventListener('touchmove', e => {
        if (!isPulling || isRefreshing)
            return;
        currentY = e.touches[0].clientY;
        const pullDistance = currentY - startY;
        if (pullDistance > 0) {
            const progress = Math.min(pullDistance / THRESHOLD, 1);
            indicator.classList.add('visible');
            indicator.style.transform = `translateY(${-100 + (progress * 100)}%)`;
            if (progress > 0.8) {
                text.textContent = 'Отпустите для обновления';
                arrow.style.transform = 'rotate(180deg)';
            }
            else {
                text.textContent = 'Потяните для обновления';
                arrow.style.transform = 'rotate(0deg)';
            }
        }
    }, { passive: true });
    document.addEventListener('touchend', () => {
        if (!isPulling)
            return;
        isPulling = false;
        const pullDistance = currentY - startY;
        if (pullDistance > THRESHOLD && isAtTop()) {
            isRefreshing = true;
            indicator.classList.add('refreshing');
            indicator.classList.remove('visible');
            indicator.style.transform = 'translateY(0)';
            text.textContent = 'Обновление';
            const refreshFn = getRefreshFunction();
            if (refreshFn)
                refreshFn();
            setTimeout(() => {
                indicator.classList.remove('refreshing');
                indicator.style.transform = 'translateY(-100%)';
                isRefreshing = false;
                text.textContent = 'Потяните для обновления';
                arrow.style.transform = 'rotate(0deg)';
            }, 1500);
        }
        else {
            indicator.classList.remove('visible');
            indicator.style.transform = 'translateY(-100%)';
        }
        startY = 0;
        currentY = 0;
    }, { passive: true });
}
