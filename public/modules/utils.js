// public/modules/utils.js
export function escapeHtml(str) {
    return $('<div>').text(str || '').html();
}
export function nl2br(str) {
    return escapeHtml(str).replace(/\n/g, '<br>');
}
export function autoResizeTextarea() {
    $(document).on('input focus', 'textarea', function () {
        this.style.height = 'auto';
        this.style.height = this.scrollHeight + 'px';
    });
}
export function apiPost(data, quiet = false, timeout = 0) {
    var _a;
    const token = (_a = document.querySelector('meta[name="csrf-token"]')) === null || _a === void 0 ? void 0 : _a.content;
    if (!token) {
        console.error('CSRF meta tag is missing. Reload index.php.');
        if (!quiet) alert('Обновите страницу и повторите действие.');
        return $.Deferred()
            .reject({
            status: 403,
            responseText: 'CSRF meta tag missing'
        })
            .promise();
    }
    const request = $.ajax({
        url: 'api.php',
        method: 'POST',
        dataType: 'json',
        headers: { 'X-CSRF-Token': token },
        data: Object.assign(Object.assign({}, data), { csrf_token: token }),
        cache: false,
        timeout
    });
    const result = $.Deferred();
    request.done(function (res, status, xhr) {
        if (res === false || res === null || (res && (res.success === false || res.error))) {
            const message = (res === null || res === void 0 ? void 0 : res.error) || 'Сервер не подтвердил операцию';
            if (!quiet) alert(message);
            result.reject(xhr, 'applicationerror', message);
        }
        else
            result.resolve(res, status, xhr);
    }).fail(function (xhr, status, error) {
        var _a;
        console.error('API error:', xhr.status, xhr.responseText);
        if (quiet) { /* Noncritical request: caller handles failure. */ }
        else if (xhr.status === 401) {
            window.location.assign('/login.php');
        }
        else {
            alert(xhr.status >= 500 ? 'Ошибка сервера. Проверьте журнал ошибок.' : xhr.status === 403 ? 'Доступ отклонён. Обновите страницу.' : (((_a = xhr.responseJSON) === null || _a === void 0 ? void 0 : _a.error) || 'Не удалось выполнить запрос. Проверьте соединение и повторите действие.'));
        }
        result.reject(xhr, status, error);
    });
    return result.promise();
}
export { apiPost as api };
export function formatDateRu(dateStr) {
    if (!dateStr || !dateStr.includes('-')) {
        return dateStr || '—';
    }
    const p = dateStr.split('-');
    return p.length === 3
        ? p[2] + '.' + p[1] + '.' + p[0]
        : dateStr;
}
export function bpmClass(bpm) {
    const n = parseInt(bpm, 10);
    if (!n)
        return '';
    if (n < 90)
        return 'bpm-low';
    if (n < 130)
        return 'bpm-mid';
    return 'bpm-high';
}
export const MOOD_CLASS_MAP = {
    'Медляк': 'mood-calm',
    'Фон': 'mood-back',
    'Танцы': 'mood-dance',
    'Разрыв': 'mood-break',
    'Спец': 'mood-special'
};
export const ZONE_LABELS = {
    green: '🟢 Точняки',
    orange: '🟠 Не точняки',
    red: '🔴 Новые'
};
