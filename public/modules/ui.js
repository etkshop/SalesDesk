import { initStage, openStage } from './stage.js?v=3.0.9';
import { apiPost } from './utils.js?v=3.0.3';
const el = (tag, text, cls) => $('<' + tag + '>').text(text !== null && text !== void 0 ? text : '').addClass(cls || '');
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export function initUI() {
    const theme = $('#theme-select');
    theme.val(document.documentElement.dataset.theme || 'system').on('change', function () { document.documentElement.dataset.theme = this.value; try {
        localStorage.setItem('raider-theme', this.value);
    }
    catch (e) { } });
    const paths = { calendar: 'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4', home: 'M3 10 12 3l9 7v11h-6v-7H9v7H3z', songs: 'M9 18V5l12-2v13M9 18c0 4-7 4-7 0s7-4 7 0M21 16c0 4-7 4-7 0s7-4 7 0', setlists: 'M4 6h16M4 12h16M4 18h16', concerts: 'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4', content: 'M4 5h16v16H4zM8 10h8m-8 5h8', ideas: 'M9 18h6m-5 4h4M8 15a7 7 0 1 1 8 0l-1 2H9z' };
    $('.nav-item').each(function () { const p = paths[$(this).data('target')]; $(this).find('.nav-icon').html(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${p}"/></svg>`); });
    window.loadHome = loadHome;
    initStage();
}
function loadHome() {
    const root = $('#home-overview').empty().append(el('p', 'Загрузка…'));
    if(!navigator.onLine){root.text('Нет сети. Для выступления используйте подготовленные программы ниже.');return;}
    $.when(apiPost({ action: 'list' }), apiPost({ action: 'list_templates' }), apiPost({ action: 'list_concerts' }), apiPost({ action: 'get_all_pending_content' })).done((a, b, c, d) => {
        var _a, _b;
        const songs = a[0], sets = b[0], concerts = c[0], tasks = d[0];
        if (![songs, sets, concerts, tasks].every(Array.isArray)) {
            root.text('Не удалось загрузить данные');
            return;
        }
        const future = concerts.filter(x => x.date >= today()).sort((x, y) => x.date.localeCompare(y.date)), next = future[0];
        root.empty();
        const hero = el('section', '', 'home-hero').append(el('small', 'БЛИЖАЙШИЙ КОНЦЕРТ'), el('h2', (next === null || next === void 0 ? void 0 : next.name) || 'Нет предстоящих концертов'));
        if (next) {
            hero.append(el('p', `${next.date.split('-').reverse().join('.')} · Начало ${((_a = next.time) === null || _a === void 0 ? void 0 : _a.slice(0, 5)) || '—'} · Саундчек ${((_b = next.soundcheck_time) === null || _b === void 0 ? void 0 : _b.slice(0, 5)) || '—'}`), el('p', next.status == 1 ? 'Подтверждён' : 'На согласовании'));
            if (next.setlist_id)
                hero.append(el('button', 'Открыть сетлист', 'ui-primary').on('click', () => { window.setPendingSetlistId(next.setlist_id); window.goToScreen('setlists'); }), el('button', 'На сцену', 'stage-launch').on('click', () => openStage(next.setlist_id, next.name)), el('button','Подготовить без сети','ui-primary').on('click',()=>window.prepareStage(next.setlist_id,next.name)));
        }
        root.append(hero);
        const stats = el('div', '', 'home-stats');
        [[songs.length, 'Песен', 'songs'], [sets.length, 'Сетлистов', 'setlists'], [future.length, 'Концертов', 'concerts'], [tasks.length, 'Задач', 'content']].forEach(([n, label, target]) => stats.append(el('button', '', 'home-stat').append(el('strong', n), el('span', label)).on('click', () => window.goToScreen(target))));
        root.append(stats, el('h2', 'Ближайшие концерты'));
        future.slice(0, 5).forEach(c => root.append(el('button', '', 'home-task').append(el('strong', c.name), el('small', c.date + ' · ' + (c.time || '').slice(0, 5))).on('click', () => window.showConcert3(c))));
        root.append(el('h2', 'Ближайшие задачи'));
        const ordered = tasks.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
        if (!ordered.length)
            root.append(el('p', 'Нет активных задач'));
        ordered.slice(0, 5).forEach(t => root.append(el('button', '', 'home-task').append(el('strong', t.topic || 'Задача'), el('small', t.date || '')).on('click', () => window.goToScreen('content'))));
    }).fail(() => root.text('Не удалось загрузить данные. Откройте раздел или обновите страницу.'));
}
