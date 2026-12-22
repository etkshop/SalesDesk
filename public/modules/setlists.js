import { cueText, renderCue } from './cue.js?v=3.0.3';
// public/modules/setlists.js
import { createSetlistDownloadButton } from './setlist-pdf.js?v=3.0.5';
import { apiPost } from './utils.js?v=3.0.3';
import { saveToOfflineCache, loadFromOfflineCache } from './offline.js?v=3.0.3';
let allSetlistsTemplates = [];
let currentTemplateSongs = [];
let currentTemplateSortable = null;
let currentActiveBlock = 1;
export function loadSetlistsTemplates() {
    if (navigator.onLine) {
        apiPost({ action: 'list_templates' }).done(function (data) {
            allSetlistsTemplates = data;
            renderSetlists(data);
            fillConcertSelect();
            saveToOfflineCache({ setlists: data });
        });
    }
    else {
        const cached = loadFromOfflineCache();
        if (cached && cached.setlists) {
            renderSetlists(cached.setlists, true);
            fillConcertSelect(cached.setlists);
        }
        else {
            $('#setlists-templates-container').html('<p style="text-align:center;color:#888;padding:20px;">Нет сетлистов.</p>');
        }
    }
}
function renderSetlists(data, offline = false) {
    var _a;
    const container = $('#setlists-templates-container').empty();
    if (data.length === 0) {
        container.html('<p style="text-align:center;color:#888;padding:20px;">Нет сетлистов.</p>');
        return;
    }
    data.forEach(setlist => {
        const card = $('<div>').addClass('setlist-card').data('id', setlist.id).css('border-left-color', '#9c27b0');
        const header = $('<div>').addClass('setlist-header');
        const info = $('<div>').addClass('setlist-info');
        info.append($('<h4>').text(setlist.name));
        info.append($('<div>').addClass('setlist-date-row')
            .text(setlist.song_count + ' песен' + (setlist.used_in_concerts > 0 ? ' · Концертов: ' + setlist.used_in_concerts : '')));
        const actionsWrap = $('<div>').addClass('header-actions');
        if (!offline)
            actionsWrap.append($('<button type="button">').addClass('stage-launch').text('На сцену').on('click', e => { e.stopPropagation(); window.openStage(setlist.id, setlist.name); }));
        if (!offline) {
            actionsWrap.append($('<button>').text('✎').addClass('btn-edit-setlist')
                .on('click', e => { e.stopPropagation(); openTemplateModal(setlist); }), $('<button>').text('✕').addClass('btn-delete-setlist')
                .on('click', e => {
                e.stopPropagation();
                if (confirm('Удалить шаблон?')) {
                    apiPost({ action: 'delete_template', id: setlist.id }).done(res => {
                        if (res.success)
                            loadSetlistsTemplates();
                        else
                            alert(res.error || 'Ошибка удаления');
                    });
                }
            }));
        }
        if (!offline) actionsWrap.append(createSetlistDownloadButton(setlist.id));
        actionsWrap.append($('<span>').addClass('expand-chevron').text('▾'));
        header.append(info, actionsWrap);
        const body = $('<div>').addClass('setlist-body');
        body.append($('<div>').addClass('setlist-songs-list-inline'));
        card.append(header, body);
        header.on('click', function (e) {
            if ($(e.target).closest('button').length)
                return;
            card.toggleClass('expanded');
            if (card.hasClass('expanded') && body.find('.setlist-songs-list-inline').children().length === 0 && !offline) {
                apiPost({ action: 'get_template_songs', id: setlist.id }).done(res => {
                    const songsList = body.find('.setlist-songs-list-inline');
                    if (res.songs.length === 0)
                        songsList.html('<p style="text-align:center;color:#888;padding:10px;">Пусто.</p>');
                    else {
                        let currentBlock = -1, trackNumber = 0;
                        res.songs.forEach(song => {
                            if (song.block_num !== currentBlock) {
                                currentBlock = song.block_num;
                                trackNumber = 0;
                                songsList.append($('<div>').css({ fontWeight: 'bold', marginTop: '10px', color: '#6f42c1' }).text('Блок ' + currentBlock));
                            }
                            songsList.append(renderSongDetails(song, ++trackNumber));
                        });
                    }
                });
            }
        });
        container.append(card);
    });
    // Авто-раскрытие
    const pendingSetlistId = (_a = window.pendingSetlistId) === null || _a === void 0 ? void 0 : _a.call(window);
    if (pendingSetlistId) {
        const $target = container.find('.setlist-card').filter(function () {
            return $(this).data('id') == pendingSetlistId;
        });
        if ($target.length) {
            $target.find('.setlist-header').trigger('click');
            $('html, body').animate({ scrollTop: $target.offset().top - 20 }, 300);
        }
        window.setPendingSetlistId(null);
    }
}
const readiness = { green: 'Точняки', orange: 'Не точняки', red: 'Новые' };
function markReadiness(node, song) {
    if (Object.hasOwn(readiness, song.zone))
        node.addClass('readiness-' + song.zone).attr('title', readiness[song.zone]);
    return node;
}
function renderSongDetails(song, number) {
    const details = markReadiness($('<details>').addClass('setlist-song-details'), song);
    const title = $('<summary>').addClass('track-head');
    title.append($('<span>').addClass('track-number').text(String(number).padStart(2, '0')), $('<span>').addClass('track-name').append($('<strong>').text(song.name), $('<small>').text(song.author || ''), $('<small>').addClass('readiness-label').text(readiness[song.zone] || '')), $('<span>').addClass('track-meta').append($('<strong>').text(song.key || '—'), $('<small>').text(Number(song.bpm) > 0 ? song.bpm + ' BPM' : '— BPM')), $('<span>').addClass('track-chevron'));
    const body = $('<div>').addClass('track-body');
    if (song.mood)
        body.append($('<div>').addClass('track-line').append($('<small>').text('Настроение'), $('<span>').text(song.mood)));
    body.append($('<small>').text('Аккорды'), $('<div>').addClass('track-chords').text(song.chords || 'Не добавлены'));
    if (cueText(song).trim())
        body.append($('<small>').text('Шпаргалка'), renderCue(cueText(song)));
    if (song.comment)
        body.append($('<small>').text('Комментарий'), $('<div>').addClass('track-comment').text(song.comment));
    return details.append(title, body);
}
function fillConcertSelect(data) {
    const select = $('#concert-base-setlist');
    if (!select.length)
        return;
    select.empty();
    select.append('<option value="">— Без сетлиста —</option>');
    (data || allSetlistsTemplates).forEach(s => select.append($('<option>').val(s.id).text(s.name + ' (' + s.song_count + ' песен)')));
    select.append('<option value="__new__">+ Создать новый сетлист…</option>');
}
function openTemplateModal(setlist = null, prefillName = '') {
    $('#template-form')[0].reset();
    $('#setlistTemplateModal').css('display', 'flex');
    if (setlist) {
        $('#template-modal-title').text('Редактировать сетлист');
        $('#template-id').val(setlist.id);
        $('#template-name').val(setlist.name);
        apiPost({ action: 'get_template_songs', id: setlist.id }).done(data => {
            currentTemplateSongs = data.songs.map(s => ({ id: parseInt(s.id), block: parseInt(s.block_num) || 1 }));
            renderTemplateBlocks();
        });
    }
    else {
        $('#template-modal-title').text(prefillName || 'Новый сетлист');
        $('#template-id').val('');
        $('#template-name').val(prefillName || '');
        currentTemplateSongs = [];
        renderTemplateBlocks();
    }
}
function renderTemplateBlocks() {
    const container = $('#template-blocks-container').empty();
    let maxBlock = 1;
    currentTemplateSongs.forEach(s => { if (s.block > maxBlock)
        maxBlock = s.block; });
    if (maxBlock < 1)
        maxBlock = 1;
    for (let b = 1; b <= maxBlock; b++) {
        const blockSongs = currentTemplateSongs.filter(s => s.block === b);
        const blockDiv = $('<div>').addClass('template-block').data('block', b);
        const header = $('<div>').addClass('template-block-header').text('Блок ' + b);
        const songsDiv = $('<div>').addClass('template-block-songs');
        blockSongs.forEach(item => {
            const songData = (window.allSongsData ? window.allSongsData() : []).find(s => Number(s.id) === Number(item.id));
            if (!songData)
                return;
            const songDiv = markReadiness($('<div>').addClass('block-song-item').data('id', item.id), songData);
            songDiv.append($('<span>').text(songData.name + (songData.author ? ' — ' + songData.author : '')));
            songDiv.append($('<span>').text('✕').addClass('remove-song').on('click', function () {
                const idx = currentTemplateSongs.findIndex(s => Number(s.id) === Number(item.id));
                if (idx !== -1)
                    currentTemplateSongs.splice(idx, 1);
                renderTemplateBlocks();
            }));
            songsDiv.append(songDiv);
        });
        songsDiv.append($('<button>').text('+ Добавить песню').addClass('add-song-to-block').on('click', e => {
            e.preventDefault();
            e.stopPropagation();
            currentActiveBlock = b;
            openSongPickerModal('Добавить песню в блок ' + b);
        }));
        blockDiv.append(header, songsDiv);
        container.append(blockDiv);
    }
    if (currentTemplateSortable)
        currentTemplateSortable.destroy();
    currentTemplateSortable = new Sortable(container[0], {
        handle: '.template-block-header', animation: 150,
        onEnd: () => reindexBlocks()
    });
    container.find('.template-block-songs').each(function () {
        new Sortable(this, { group: 'tpl-songs', animation: 150, onEnd: () => reindexBlocks() });
    });
}
function reindexBlocks() {
    const newSongs = [];
    $('#template-blocks-container').find('.template-block').each(function (blockIndex) {
        const blockNum = blockIndex + 1;
        $(this).data('block', blockNum);
        $(this).find('.template-block-header').text('Блок ' + blockNum);
        $(this).find('.block-song-item').each(function () {
            newSongs.push({ id: $(this).data('id'), block: blockNum });
        });
    });
    currentTemplateSongs = newSongs;
}
function openSongPickerModal(title) {
    $('#song-picker-search').val('');
    $('#song-picker-title').text(title);
    $('#edit-concert-songs-list').empty();
    $('#editConcertSongsModal').css('display', 'flex');
    renderSongPickerList();
}
function renderSongPickerList() {
    const wrapper = $('#edit-concert-songs-list').empty();
    const sourceArray = currentTemplateSongs.filter(s => s.block === currentActiveBlock);
    const q = $('#song-picker-search').val().trim().toLowerCase();
    const matches = song => !q || (song.name || '').toLowerCase().includes(q) || (song.author || '').toLowerCase().includes(q);
    const zoneLabels = { green: ' Точняки', orange: ' Не точняки', red: ' Новые' };
    let anyVisible = false;
    ['green', 'orange', 'red'].forEach(zone => {
        const zoneSongs = (window.allSongsData ? window.allSongsData() : []).filter(s => s.zone === zone && matches(s));
        if (zoneSongs.length === 0)
            return;
        anyVisible = true;
        wrapper.append('<h4 style="margin: 10px 0 5px; font-size:0.9rem;">' + zoneLabels[zone] + '</h4>');
        zoneSongs.forEach(song => {
            const existing = sourceArray.find(s => s.id === parseInt(song.id));
            const item = $('<label>').addClass('song-picker-item');
            item.append($('<input>').attr('type', 'checkbox').attr('value', song.id).prop('checked', !!existing));
            item.append($('<span>').text(song.name + (song.author ? ' — ' + song.author : '')));
            wrapper.append(item);
        });
    });
    if (!anyVisible)
        wrapper.html('<p style="text-align:center;color:#888;padding:20px;">Ничего не найдено.</p>');
}
export function initSetlists() {
    $('#add-block-btn').on('click', e => {
        e.preventDefault();
        e.stopPropagation();
        let max = 1;
        currentTemplateSongs.forEach(s => { if (s.block > max)
            max = s.block; });
        currentTemplateSongs.push({ id: -1, block: max + 1, _marker: true });
        renderTemplateBlocks();
        currentTemplateSongs.pop();
    });
    $('#template-form').on('submit', e => {
        e.preventDefault();
        const id = $('#template-id').val();
        const name = $('#template-name').val();
        const sortedSongs = [...currentTemplateSongs].sort((a, b) => a.block - b.block);
        const data = { action: id ? 'update_template' : 'add_template', name, song_ids: JSON.stringify(sortedSongs) };
        if (id)
            data.id = id;
        apiPost(data).done(res => {
            if (res.success) {
                $('#setlistTemplateModal').hide();
                loadSetlistsTemplates();
            }
            else
                alert('Ошибка сохранения: ' + (res.error || 'Неизвестная'));
        });
    });
    $('.close-template, #setlistTemplateModal').on('click', e => {
        if ($(e.target).hasClass('close-template') || e.target.id === 'setlistTemplateModal')
            $('#setlistTemplateModal').hide();
    });
    $('#save-edited-songs').on('click', function () {
        const selectedIds = [];
        $('#edit-concert-songs-list .song-picker-item').each(function () {
            const cb = $(this).find('input[type="checkbox"]');
            if (cb.is(':checked'))
                selectedIds.push(parseInt(cb.val()));
        });
        const filtered = currentTemplateSongs.filter(s => s.block !== currentActiveBlock);
        selectedIds.forEach(id => filtered.push({ id, block: currentActiveBlock }));
        currentTemplateSongs = filtered;
        renderTemplateBlocks();
        $('#editConcertSongsModal').hide();
    });
    $(document).on('input', '#song-picker-search', renderSongPickerList);
    $('.close-edit-songs, #editConcertSongsModal').on('click', e => {
        if ($(e.target).hasClass('close-edit-songs') || e.target.id === 'editConcertSongsModal')
            $('#editConcertSongsModal').hide();
    });
    window.loadSetlistsTemplates = loadSetlistsTemplates;
    window.openTemplateModal = openTemplateModal;
    window.allSetlistsTemplates = () => allSetlistsTemplates;
}
