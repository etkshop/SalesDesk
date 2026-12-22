// public/modules/ideas.js
import { apiPost } from './utils.js?v=3.0.3';
import { saveToOfflineCache, loadFromOfflineCache } from './offline.js?v=3.0.3';
const categories = ['Репертуар', 'Контент', 'Шоу', 'Продвижение', 'Организация', 'Разное'];
let board = false, archive = false;
let allIdeasData = [];
let currentIdeaStatusFilter = '';
function loadIdeas() {
    if (navigator.onLine) {
        apiPost({ action: 'list_ideas' }).done(data => {
            allIdeasData = data;
            renderIdeas();
            saveToOfflineCache({ ideas: data });
        });
    }
    else {
        const cached = loadFromOfflineCache();
        if (cached && cached.ideas) {
            allIdeasData = cached.ideas;
            renderIdeas();
        }
        else
            $('#ideas-container').html('<p style="text-align:center;color:#888;padding:30px;">Нет данных.</p>');
    }
}
function renderIdeas() {
    const container = $('#ideas-container').empty();
    const filtered = allIdeasData.filter(i => (!currentIdeaStatusFilter || i.status === currentIdeaStatusFilter) && (!$('#idea-category-filter').val() || i.category === $('#idea-category-filter').val()) && (archive ? i.status === 'реализована' : i.status !== 'реализована'));
    if ($('#idea-sort').val() === 'votes')
        filtered.sort((a, b) => b.votes - a.votes);
    if ($('#idea-sort').val() === 'new')
        filtered.sort((a, b) => b.id - a.id);
    container.toggleClass('ideas-board', board);
    if (board) {
        const statuses = archive ? ['реализована'] : ['набросок', 'согласовано', 'в процессе'];
        statuses.forEach(status => { const rows = filtered.filter(i => i.status === status); const col = $('<div>').addClass('idea-column').append($('<h4>').text(status + ' · ' + rows.length)); rows.forEach(i => col.append(createIdeaCard(i))); if (!rows.length)
            col.append($('<p>').addClass('idea-empty').text('Нет идей')); container.append(col); });
    }
    else if (!filtered.length)
        container.append($('<p>').text('Нет идей.'));
    else
        filtered.forEach(idea => container.append(createIdeaCard(idea)));
}
function createIdeaCard(idea) {
    const div = $('<div>').addClass('idea-card' + (idea.importance === 'важная' ? ' important' : '') + ' status-' + idea.status.replace(/\s+/g, '-')).data('id', idea.id);
    const icons = {
        edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m16 3 5 5-12 12-6 1 1-6Z"/><path d="m13 6 5 5"/></svg>',
        remove: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/></svg>'
    };
    const controls = $('<div>').addClass('idea-admin');
    controls.append($('<button type="button">').addClass('btn-edit-idea').attr({ 'aria-label': 'Редактировать', 'title': 'Редактировать' }).html(icons.edit).on('click', e => { e.stopPropagation(); openIdeaModal(idea); }), $('<button type="button">').addClass('btn-delete-idea').attr({ 'aria-label': 'Удалить', 'title': 'Удалить' }).html(icons.remove).on('click', e => { e.stopPropagation(); if (confirm('Удалить идею?'))
        apiPost({ action: 'delete_idea', id: idea.id }).done(loadIdeas); }));
    div.append($('<div>').addClass('idea-top').append($('<small>').addClass('planning-status').text(idea.category || 'Разное'), controls));
    div.append($('<div>').addClass('idea-title').text(idea.title || 'Без названия'));
    div.append($('<div>').addClass('idea-badges').append($('<span>').addClass('idea-badge').text(idea.status), $('<span>').addClass('idea-badge idea-priority').text(idea.importance)));
    const meta = $('<div>').addClass('idea-meta');
    if (idea.author)
        meta.append($('<span>').text('Автор: ' + idea.author));
    if (idea.date)
        meta.append($('<span>').text(idea.date.split('-').reverse().join('.')));
    if (meta.children().length)
        div.append(meta);
    if (idea.text)
        div.append($('<div>').addClass('idea-text').text(idea.text));
    if (idea.links)
        div.append($('<div>').addClass('idea-links').text(idea.links));
    const actions = $('<div>').addClass('idea-actions');
    actions.append($('<button type="button">').addClass('idea-vote').attr('aria-pressed', !!Number(idea.voted)).text((Number(idea.voted) ? 'Отозвать голос · ' : 'Поддержать · ') + (idea.votes || 0)).on('click', e => { e.stopPropagation(); apiPost({ action: 'vote_idea', id: idea.id, on: Number(idea.voted) ? 0 : 1 }).done(loadIdeas); }));
    actions.append($('<div>').addClass('idea-convert').append($('<button type="button">').text('В контент').on('click', e => { e.stopPropagation(); window.openContentModal({ topic: idea.title, idea: idea.text, materials: idea.links, platform: 'vk', type: 'пост' }, idea.date || ''); }), $('<button type="button">').text('В песни').on('click', e => { e.stopPropagation(); window.openAddSongModal('red'); $('#form-name').val(idea.title); $('#form-comment').val(idea.text || ''); })));
    div.append(actions);
    div.on('click', e => { if (!$(e.target).closest('button,.idea-actions,.idea-admin').length)
        openIdeaModal(idea); });
    return div;
}
function openIdeaModal(idea = null) {
    $('#idea-form')[0].reset();
    $('#idea-category').val((idea === null || idea === void 0 ? void 0 : idea.category) || 'Разное');
    $('#idea-links').val((idea === null || idea === void 0 ? void 0 : idea.links) || '');
    if (idea) {
        $('#idea-modal-title').text('Редактировать идею');
        $('#idea-id').val(idea.id);
        $('#idea-title').val(idea.title);
        $('#idea-importance').val(idea.importance);
        $('#idea-status').val(idea.status);
        $('#idea-date').val(idea.date || '');
        $('#idea-text').val(idea.text || '');
    }
    else {
        $('#idea-modal-title').text('Новая идея');
        $('#idea-id').val('');
        $('#idea-date').val('');
    }
    $('#ideaModal').css('display', 'flex');
    setTimeout(() => $('#idea-title').focus(), 100);
}
export function initIdeas() {
    categories.forEach(c => { $('#idea-category,#idea-category-filter').append($('<option>').val(c).text(c)); });
    $('#idea-category-filter,#idea-sort').on('change', renderIdeas);
    $('[data-idea-mode]').on('click', function () {
        const mode = $(this).data('idea-mode');
        board = mode === 'board';
        archive = mode === 'archive';
        $('[data-idea-mode]').attr('aria-pressed', 'false');
        $(this).attr('aria-pressed', 'true');
        currentIdeaStatusFilter = '';
        $('#idea-status-filters .chip').removeClass('active').first().addClass('active');
        $('#idea-status-filters').prop('hidden', archive);
        renderIdeas();
    });
    $('#idea-form').on('submit', e => {
        e.preventDefault();
        const id = $('#idea-id').val();
        const data = {
            action: id ? 'edit_idea' : 'add_idea',
            title: $('#idea-title').val(), category: $('#idea-category').val(), links: $('#idea-links').val(), importance: $('#idea-importance').val(),
            status: $('#idea-status').val(), date: $('#idea-date').val() || '', text: $('#idea-text').val()
        };
        if (id)
            data.id = id;
        const btn = $('#idea-form button[type=submit]');
        if (btn.prop('disabled'))
            return;
        btn.prop('disabled', true);
        apiPost(data).done(res => { var _a; if (res.success) {
            $('#ideaModal').hide();
            loadIdeas();
            (_a = window.renderCalendar) === null || _a === void 0 ? void 0 : _a.call(window);
        } }).always(() => btn.prop('disabled', false));
    });
    $('#idea-clear-date').on('click', () => $('#idea-date').val(''));
    $('.close-idea, #ideaModal').on('click', e => {
        if ($(e.target).hasClass('close-idea') || e.target.id === 'ideaModal')
            $('#ideaModal').hide();
    });
    $('#idea-status-filters').on('click', '.chip', function () {
        $('#idea-status-filters .chip').removeClass('active');
        $(this).addClass('active');
        currentIdeaStatusFilter = $(this).data('status') || '';
        renderIdeas();
    });
    window.loadIdeas = loadIdeas;
    window.openIdeaModal = openIdeaModal;
}
