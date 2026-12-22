import { cueText, renderCuePanel } from './cue.js?v=3.0.3';
import { apiPost } from './utils.js?v=3.0.3';
const el = (tag, text, cls) => $('<' + tag + '>').text(text !== null && text !== void 0 ? text : '').addClass(cls || '');
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
let stageEpoch = 0, wake = null;
export function initUI() {
    const theme = $('#theme-select');
    theme.val(document.documentElement.dataset.theme || 'system').on('change', function () { document.documentElement.dataset.theme = this.value; try {
        localStorage.setItem('raider-theme', this.value);
    }
    catch (e) { } });
    const paths = { calendar: 'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4', home: 'M3 10 12 3l9 7v11h-6v-7H9v7H3z', songs: 'M9 18V5l12-2v13M9 18c0 4-7 4-7 0s7-4 7 0M21 16c0 4-7 4-7 0s7-4 7 0', setlists: 'M4 6h16M4 12h16M4 18h16', concerts: 'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4', content: 'M4 5h16v16H4zM8 10h8m-8 5h8', ideas: 'M9 18h6m-5 4h4M8 15a7 7 0 1 1 8 0l-1 2H9z' };
    $('.nav-item').each(function () { const p = paths[$(this).data('target')]; $(this).find('.nav-icon').html(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${p}"/></svg>`); });
    window.loadHome = loadHome;
    window.openStage = openStage;
}
function loadHome() {
    const root = $('#home-overview').empty().append(el('p', 'Загрузка…'));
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
                hero.append(el('button', 'Открыть сетлист', 'ui-primary').on('click', () => { window.setPendingSetlistId(next.setlist_id); window.goToScreen('setlists'); }), el('button', 'На сцену', 'stage-launch').on('click', () => openStage(next.setlist_id, next.name)));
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
async function requestWake() { try {
    if (navigator.wakeLock && $('#stage-view').length && !document.hidden) {
        const lock = await navigator.wakeLock.request('screen');
        if ($('#stage-view').length)
            wake = lock;
        else
            await lock.release();
    }
}
catch (e) { } }
let scrollTimer = null;
function closeStage() { clearInterval(scrollTimer); scrollTimer = null; stageEpoch++; $('#stage-view').remove(); $('body').removeClass('stage-active'); if (wake) {
    wake.release().catch(() => { });
    wake = null;
} $(document).off('.stage'); $(window).off('.stage'); }
function openStage(id, name) { closeStage(); const epoch = stageEpoch; apiPost({ action: 'get_template_songs', id }).done(res => { if (epoch !== stageEpoch)
    return; const songs = res.songs; if (!Array.isArray(songs) || !songs.length) {
    alert('В сетлисте нет песен');
    return;
} let pos = 0, large = false, important = false, mode = 'chords', font = 24; const user = $('meta[name="stage-user"]').attr('content');
const key = 'rider-stage-pref-' + user;
let local = null, revision = 0, busy = false;
try { local = JSON.parse(localStorage.getItem(key)); } catch (e) {}
const apply = p => { if (!p) return; mode = ['lyrics','chords','cue'].includes(p.stage_mode) ? p.stage_mode : 'chords'; font = Math.max(16, Math.min(48, Number(p.stage_font) || 24)); large = font >= 32; };
apply(local);
const store = p => { local = p; try { localStorage.setItem(key, JSON.stringify(p)); } catch (e) {} };
const flush = () => { if (busy || !local || !local.pending || epoch !== stageEpoch) return; busy = true; const sent = revision; apiPost({action:'stage_preferences', mode:local.stage_mode, size:local.stage_font}, true).done(() => { if (sent === revision && epoch === stageEpoch) store({stage_mode:mode,stage_font:font,pending:false}); }).always(() => { busy = false; if (sent !== revision) flush(); }); };
const savePref = () => { revision++; store({stage_mode:mode,stage_font:font,pending:true}); flush(); };
const view = el('section', '', 'stage-view').attr({ id: 'stage-view', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Режим выступления' }); $('body').append(view).addClass('stage-active'); let speed = 25; const render = () => { clearInterval(scrollTimer); scrollTimer = null; const s = songs[pos]; view.empty().append(el('div', '', 'stage-top').append(el('strong', 'Режим выступления'), el('button', 'А−').on('click', () => { font = Math.max(16, font - 4); large = font >= 32; savePref(); render(); }), el('button', 'А+').on('click', () => { font = Math.min(48, font + 4); large = font >= 32; savePref(); render(); }), el('button', 'Закрыть').on('click', closeStage)), el('small', `${name} · Блок ${s.block_num || 1} · ${pos + 1} / ${songs.length}`), el('progress').attr({ max: songs.length, value: pos + 1 }), el('h1', s.name), el('p', [s.author, s.key, s.bpm ? `${s.bpm} BPM` : null].filter(Boolean).join(' · '))); const tabs = el('div', '', 'cue-tabs'); [['lyrics', 'Текст'], ['chords', 'Аккорды'], ['cue', 'Шпаргалка']].forEach(([v, label]) => tabs.append(el('button', label).attr('aria-pressed', String(mode === v)).on('click', () => { mode = v; savePref(); render(); }))); view.append(tabs); if (mode === 'lyrics') {
    const lyrics = el('div', '', 'stage-lyrics').css('font-size', font + 'px');
    (s.lyrics || 'Текст не добавлен').split(/\r?\n/).forEach(line => lyrics.append(el('div', line || ' ', /^\s*\[.*\]\s*$/.test(line) ? 'lyrics-section' : '')));
    const controls = el('div', '', 'stage-top');
    const toggle = el('button', 'Автопрокрутка').on('click', () => { if (scrollTimer) {
        clearInterval(scrollTimer);
        scrollTimer = null;
        toggle.text('Автопрокрутка');
    }
    else {
        toggle.text('Пауза');
        scrollTimer = setInterval(() => { view[0].scrollTop += speed / 20; if (view[0].scrollTop + view[0].clientHeight >= view[0].scrollHeight - 2) {
            clearInterval(scrollTimer);
            scrollTimer = null;
            toggle.text('Автопрокрутка');
        } }, 50);
    } });
    controls.append(toggle, $('<input type=range min=10 max=100>').attr('aria-label', 'Скорость прокрутки').val(speed).on('input', function () { speed = Number(this.value); }));
    view.append(controls, lyrics);
}
else if (mode === 'chords') {
    view.append(el('h2', 'Аккорды'), el('div', s.chords || 'Аккорды не указаны', 'stage-chords').css('font-size', font + 'px'), el('h2', 'Комментарий'), el('p', s.comment || '—', 'stage-comment'));
} const cue = cueText(s); if (mode === 'cue' && !cue.trim())
    view.append(el('p', 'Шпаргалка не добавлена')); if (mode !== 'lyrics' && cue.trim()) {
    view.append(el('h2', 'Шпаргалка'), renderCuePanel(cue, important, value => { important = value; render(); }, large));
} view.append(el('div', '', 'stage-controls').append(el('button', 'Назад').prop('disabled', pos === 0).on('click', () => { pos--; render(); }), el('button', 'Далее', 'ui-primary').prop('disabled', pos === songs.length - 1).on('click', () => { pos++; render(); })), el('small', songs[pos + 1] ? 'Следующая: ' + songs[pos + 1].name : 'Последняя песня')); view.scrollTop(0); }; render(); if (local && local.pending) flush(); else apiPost({ action: 'stage_preferences' }, true).done(p => { if (epoch !== stageEpoch || revision !== 0) return; apply(p); store({stage_mode:mode,stage_font:font,pending:false}); render(); }); $(window).on('online.stage', flush); $(document).on('visibilitychange.stage', () => { if (!document.hidden) flush(); }); requestWake(); $(document).on('visibilitychange.stage', () => { if (!document.hidden)
    requestWake(); }).on('keydown.stage', e => { if (e.key === 'Escape')
    closeStage();
else if (e.key === 'ArrowRight' && pos < songs.length - 1) {
    pos++;
    render();
}
else if (e.key === 'ArrowLeft' && pos > 0) {
    pos--;
    render();
} }); let x = 0, y = 0; view.on('touchstart', e => { const t = e.originalEvent.touches[0]; x = t.clientX; y = t.clientY; }).on('touchend', e => { const t = e.originalEvent.changedTouches[0]; const dx = t.clientX - x; if (Math.abs(dx) > 90 && Math.abs(t.clientY - y) < 45) {
    const n = pos + (dx < 0 ? 1 : -1);
    if (n >= 0 && n < songs.length) {
        pos = n;
        render();
    }
} }); }); }
