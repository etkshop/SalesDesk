import { saveForm } from './dialogs.js?v=3.0.7';
// public/modules/content.js
import { apiPost } from './utils.js?v=3.0.3';
let calendarDate = new Date();
let contentMode = "upcoming";
let concertOptionsRequest = 0;
const stages = { planned: 'Запланировано', working: 'В работе', ready: 'Готово к публикации', published: 'Опубликовано' };
function localDate(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
let listRequest = 0;
function loadMonthList() {
    const y = calendarDate.getFullYear(), m = calendarDate.getMonth(), all = contentMode !== "month";
    const el = $('#month-task-list').empty().append($('<p>').text('Загрузка…')), request = ++listRequest;
    return apiPost({ action: 'month_content', start: all ? '1000-01-01' : localDate(new Date(y, m, 1)), end: all ? '9999-12-31' : localDate(new Date(y, m + 1, 0)), platform: currentPlatformFilter },true,12000).done(items => {
        if (request !== listRequest)
            return;
        el.empty();
        if (!Array.isArray(items)) {
            el.text('Не удалось загрузить задачи.');
            return;
        }
        
        if (contentMode === "upcoming") items = items.filter(x => x.is_done != 1 && x.stage !== "published").sort((a,b) => String(a.date).localeCompare(String(b.date)));
        if (!items.length)
            el.append($('<p>').text('Нет задач за выбранный период.'));
        items.forEach(x => el.append(createContentItem(x)));
    }).fail(() => { if (request === listRequest)
        el.text('Ошибка загрузки задач.'); });
}
let currentPlatformFilter = '';
function refreshContent() {
    $('#content-month302').prop('hidden', contentMode !== 'month');
    $('#current-month-year').text(calendarDate.toLocaleDateString('ru-RU',{month:'long',year:'numeric'}));
    return loadMonthList();
}
function createContentItem(item) {
    const div = $('<div>').addClass('content-item' + (item.is_done == 1 ? ' done' : '')).data('id', item.id);
    const info = $('<div>').addClass('content-info');
    const header = $('<div>').addClass('content-header');
    const platformMap = { vk: 'VK', inst: 'Instagram', tg: 'Telegram' };
    const platformClass = { vk: 'platform-vk', inst: 'platform-inst', tg: 'platform-tg' };
    String(item.platform).split(',').forEach(p => header.append($('<span>').addClass(platformClass[p]).text(platformMap[p] || p)));
    header.append($('<span>').addClass('content-topic').text(item.topic));
    info.append(header);
    const meta = $('<div>').addClass('content-meta');
    const typeMap = { 'пост': 'Пост', 'reels': 'Reels', 'stories': 'Stories', 'text': 'Текст' };
    meta.append($('<span>').css({ background: '#dc3545', color: 'white' }).text(' ' + String(item.date).split('-').reverse().join('.')));
    meta.append($('<span>').text(typeMap[item.type] || item.type));
    if (item.time)
        meta.append($('<span>').text(' ' + item.time.slice(0, 5)));
    info.append(meta);
    info.append($('<div>').addClass('planning-status').text(stages[item.stage] || stages.planned));
    if (item.concert_name)
        info.append($('<small>').text('Концерт: ' + item.concert_name + (item.concert_date ? ' · ' + item.concert_date.split('-').reverse().join('.') : '') + (item.concert_time ? ' · ' + item.concert_time.slice(0, 5) : '')));
    if (item.publication_text)
        info.append($('<details>').append($('<summary>').text('Текст публикации'), $('<div>').text(item.publication_text)));
    if (item.materials)
        info.append($('<div>').text(item.materials));
    if (item.checklist)
        String(item.checklist).split('\n').filter(Boolean).forEach(line => info.append($('<div>').text(line)));
    if (item.idea)
        info.append($('<div>').addClass('content-idea').text(item.idea));
    const actions = $('<div>').addClass('content-actions');
    actions.append($('<button>').addClass('btn-done' + (item.is_done == 1 ? ' active' : '')).attr({ 'type': 'button', 'title': item.is_done == 1 ? 'Вернуть в работу' : 'Отметить выполненной', 'aria-label': item.is_done == 1 ? 'Вернуть в работу' : 'Отметить выполненной' }).attr('aria-pressed', item.is_done == 1 ? 'true' : 'false').html('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l4 4L19 6"/></svg>').on('click', () => {
        apiPost({ action: 'toggle_content_done', id: item.id, is_done: item.is_done == 1 ? 0 : 1 }).done(() => {
            refreshContent();
            document.dispatchEvent(new CustomEvent('rider:content-changed'));
        });
    }), $('<button>').addClass('btn-edit-content').attr({ 'type': 'button', 'title': 'Редактировать', 'aria-label': 'Редактировать' }).html('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9M16 4l4 4L8 20H4v-4L16 4z"/></svg>').on('click', () => openContentModal(item, item.date)), $('<button>').addClass('btn-delete-content').attr({ 'type': 'button', 'title': 'Удалить', 'aria-label': 'Удалить' }).html('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></svg>').on('click', () => {
        if (confirm('Удалить?'))
            apiPost({ action: 'delete_content', id: item.id }).done(() => {
                refreshContent();
                document.dispatchEvent(new CustomEvent('rider:content-changed'));
            });
    }));
    const more = $('<details class="task-more302">').append($('<summary>').text("Подробнее"));
    info.children().not(header).not(meta).not(".planning-status").appendTo(more);
    const menu = $('<details class="task-actions302">').append($('<summary>').text("Действия ⋮"), actions);
    div.append(info, more, menu);
    return div;
}
function openContentModal(item, dateStr) {
    $('#content-modal-title').text((item === null || item === void 0 ? void 0 : item.id) ? 'Редактировать контент' : 'Добавить контент');
    $('#content-id').val((item === null || item === void 0 ? void 0 : item.id) || '');
    $('#content-date').val(dateStr || localDate(new Date()));
    $('#content-time').val((item === null || item === void 0 ? void 0 : item.time) || '');
    $('#content-platform').val(item ? String(item.platform || 'vk').split(',') : ['vk']);
    $('#content-stage').val((item === null || item === void 0 ? void 0 : item.stage) || 'planned');
    $('#content-publication').val((item === null || item === void 0 ? void 0 : item.publication_text) || '');
    $('#content-materials').val((item === null || item === void 0 ? void 0 : item.materials) || '');
    $('#content-checklist').val((item === null || item === void 0 ? void 0 : item.checklist) || '');
    const request = ++concertOptionsRequest;
    const select = $('#content-concert').empty().append($('<option>').val('').text('Без привязки'));
    const linked = String((item === null || item === void 0 ? void 0 : item.concert_id) || '');
    if (linked)
        select.append($('<option>').val(linked).text((item.concert_name || 'Концерт') + (item.concert_date ? ' · ' + item.concert_date : '')));
    select.val(linked);
    apiPost({ action: 'list_concerts' }).done(rows => {
        if (request !== concertOptionsRequest || !Array.isArray(rows))
            return;
        const selected = select.val();
        rows.forEach(c => { const existing = select.find('option').filter(function () { return this.value === String(c.id); }); const label = c.name + ' · ' + c.date + (c.time ? ' · ' + c.time.slice(0, 5) : ''); if (existing.length)
            existing.text(label);
        else
            select.append($('<option>').val(c.id).text(label)); });
        select.val(selected);
    });
    $('#content-topic').val((item === null || item === void 0 ? void 0 : item.topic) || '');
    $('#content-type').val((item === null || item === void 0 ? void 0 : item.type) || 'пост');
    $('#content-idea').val((item === null || item === void 0 ? void 0 : item.idea) || '');
    $('#contentModal').css('display', 'flex');
    setTimeout(() => $('#content-topic').focus(), 100);
}
function loadAllPendingTasks() {
    const list = $('#all-tasks-list').empty().html('<p style="color:#888;">Загрузка...</p>');
    apiPost({ action: 'get_all_pending_content', platform: currentPlatformFilter }).done(items => {
        list.empty();
        if (!Array.isArray(items) || items.length === 0) {
            list.html('<p style="color:#888;">Нет невыполненных задач.</p>');
            return;
        }
        items.forEach(item => list.append(createContentItem(item)));
    });
}
export function initContent() {
    $('#content-mode302').on('change', function(){ contentMode=this.value; refreshContent(); });
    $('#platform302').on('change', function(){ currentPlatformFilter=this.value; refreshContent(); });
    $('#prev-month,#next-month').on('click', function(){ calendarDate=new Date(calendarDate.getFullYear(),calendarDate.getMonth()+(this.id==='prev-month'?-1:1),1); refreshContent(); });
    $('#content-form').on('submit', e => {
        e.preventDefault();
        const id = $('#content-id').val();
        const data = {
            action: id ? 'edit_content' : 'add_content',
            date: $('#content-date').val(), time: $('#content-time').val(),
            platform: ($('#content-platform').val() || []).join(','), stage: $('#content-stage').val(), publication_text: $('#content-publication').val(), materials: $('#content-materials').val(), checklist: $('#content-checklist').val(), concert_id: $('#content-concert').val(), topic: $('#content-topic').val(),
            type: $('#content-type').val(), idea: $('#content-idea').val()
        };
        if (id)
            data.id = id;
        saveForm('content-form', data).done(res => {
            if (res.success) {
                $('#contentModal').hide();
                refreshContent();
                document.dispatchEvent(new CustomEvent('rider:content-changed'));
            }
            else
                alert('Ошибка сохранения');
        });
    });
    window.renderCalendar = refreshContent;
    window.loadAllPendingTasks = refreshContent;
    window.openContentModal = openContentModal;
}
