import { cueText, renderCue, openCue, initCue } from './cue.js?v=3.0.3';
// public/modules/songs.js
import { apiPost, escapeHtml, nl2br, bpmClass, MOOD_CLASS_MAP, ZONE_LABELS } from './utils.js?v=3.0.3';
import { saveToOfflineCache, loadFromOfflineCache } from './offline.js?v=3.0.3';
let allSongsData = [];
let zoneFilter = '';
let currentMoodFilter = '';
let currentSearchQuery = '';
export function loadSongs() {
    if (navigator.onLine) {
        apiPost({ action: 'list' }).done(function (data) {
            allSongsData = data;
            renderSongs();
            initSongsSortable();
            saveToOfflineCache({ songs: data });
        });
    }
    else {
        const cached = loadFromOfflineCache();
        if (cached && cached.songs) {
            allSongsData = cached.songs;
            renderSongs();
        }
        else {
            $('#app').html('<p style="text-align:center;color:#888;padding:40px;">Нет данных. Подключитесь к интернету.</p>');
        }
    }
}
function renderSongs() {
    $('#green-body, #orange-body, #red-body').empty();
    allSongsData.forEach(song => {
        $('#' + song.zone + '-body').append(createRow(song));
    });
    applyFilters();
}
function createRow(song) {
    const card = $('<article>').addClass('repertoire-card').data('id', song.id).data('zone', song.zone);
    const head = $('<button type="button">').addClass('track-head').attr('aria-expanded', 'false');
    head.append($('<span>').addClass('track-indicator'), $('<span>').addClass('track-name').append($('<strong>').text(song.name), $('<small>').text(song.author || '')), $('<span>').addClass('track-meta').append($('<strong>').text(song.key || '—'), $('<small>').text(Number(song.bpm) > 0 ? song.bpm + ' BPM' : '— BPM')), $('<span>').addClass('track-chevron'));
    const body = $('<div>').addClass('track-body').attr('hidden', true);
    if (song.mood)
        body.append($('<div>').addClass('track-line').append($('<small>').text('Настроение'), $('<span>').text(song.mood)));
    const chordsButton = $('<button type="button">').addClass('track-chords quick-chords-trigger');
    const chordsText = $('<span>');
    const paintChords = () => { chordsText.text(song.chords || '+ Добавить аккорды'); chordsButton.toggleClass('empty-chords', !song.chords); };
    chordsButton.append(chordsText, $('<span aria-hidden="true">').html('<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m16 3 5 5-12 12-6 1 1-6zM14 5l5 5"/></svg>')).on('click', () => openQuickChords(song, paintChords));
    paintChords();
    body.append($('<small>').text('Аккорды'), chordsButton);
    const lyricsButton = $('<button type="button">').addClass('track-chords').text(song.lyrics ? 'Текст добавлен · Изменить' : '+ Добавить текст');
    lyricsButton.on('click', () => {
        $('#lyrics-title').text(song.name);
        $('#lyrics-text').val(song.lyrics || '');
        $('#lyricsModal').css('display', 'flex');
        $('#lyrics-form').off('submit').on('submit', function (e) {
            e.preventDefault();
            const lyrics = $('#lyrics-text').val();
            const btn = $(this).find('[type=submit]').prop('disabled', true);
            apiPost({ action: 'edit_lyrics', id: song.id, lyrics }).done(() => { song.lyrics = lyrics; lyricsButton.text(lyrics.trim() ? 'Текст добавлен · Изменить' : '+ Добавить текст'); saveToOfflineCache({ songs: allSongsData }); $('#lyricsModal').hide(); }).always(() => btn.prop('disabled', false));
        });
    });
    body.append($('<small>').text('Текст песни'), lyricsButton);
    const cueButton = $('<button type="button">').addClass('track-chords quick-chords-trigger cue-trigger');
    const cueBody = $('<span>').addClass('cue-button-body');
    const repaintCue = () => { cueBody.empty(); const text = cueText(song); if (text.trim())
        cueBody.append(renderCue(text));
    else
        cueBody.text('+ Добавить шпаргалку'); cueButton.toggleClass('empty-chords', !text.trim()); };
    cueButton.append(cueBody, $('<span aria-hidden="true">').text('✎')).on('click', () => openCue(song, repaintCue));
    repaintCue();
    body.append($('<small>').text('Шпаргалка'), cueButton);
    if (song.comment)
        body.append($('<small>').text('Комментарий'), $('<div>').addClass('track-comment').text(song.comment));
    const actions = $('<div>').addClass('track-actions');
    actions.append($('<button type="button">').text('Изменить').on('click', () => openEditSongModal(song)), $('<button type="button">').addClass('danger-action').text('Удалить').on('click', () => { if (confirm('Удалить запись?'))
        apiPost({ action: 'delete', id: song.id }).done(() => loadSongs()); }));
    body.append(actions);
    head.on('click', () => { const open = head.attr('aria-expanded') !== 'true'; head.attr('aria-expanded', String(open)); body.prop('hidden', !open); });
    return card.append(head, body);
}
function applyFilters() {
    allSongsData.forEach(song => {
        const $row = $('#app .repertoire-card').filter(function () { return String($(this).data('id')) === String(song.id); });
        if (!$row.length)
            return;
        const matchMood = !currentMoodFilter || song.mood === currentMoodFilter;
        const matchSearch = !currentSearchQuery ||
            (song.name || '').toLowerCase().includes(currentSearchQuery) ||
            (song.author || '').toLowerCase().includes(currentSearchQuery);
        const missing = $('#ready-filter').val();
        $row.toggle(matchMood && matchSearch && (!missing || !String(song[missing] || '').trim()));
    });
    $("#app .zone").each(function () { $(this).toggle(!zoneFilter || $(this).hasClass(zoneFilter)); });
    updateZoneCounts();
}
function updateZoneCounts() {
    ['green', 'orange', 'red'].forEach(zone => {
        $('#count-' + zone).text($('#app #' + zone + '-body .repertoire-card:visible').length);
    });
}
function initSongsSortable() {
    if (window.songsSortableInstances)
        window.songsSortableInstances.forEach(s => s.destroy());
    window.songsSortableInstances = [];
    ['green', 'orange', 'red'].forEach(zone => {
        const el = document.getElementById(zone + '-body');
        if (!el)
            return;
        const sortable = new Sortable(el, {
            group: 'songs', draggable: '.repertoire-card', animation: 150, delay: 250, delayOnTouchOnly: true,
            touchStartThreshold: 5, scroll: true,
            onEnd: function (evt) {
                const fromZone = evt.from.id.replace('-body', '');
                const toZone = evt.to.id.replace('-body', '');
                const newOrderIds = $(evt.to).find('.repertoire-card').map(function () { return $(this).data('id'); }).get();
                if (fromZone === toZone) {
                    apiPost({ action: 'reorder', zone: toZone, ids: newOrderIds.join(',') }).fail(loadSongs);
                }
                else {
                    const movedId = $(evt.item).data('id');
                    const fromOrderIds = $(evt.from).find('.repertoire-card').map(function () { return $(this).data('id'); }).get();
                    apiPost({ action: 'move_zone_only', id: movedId, zone: toZone })
                        .then(() => apiPost({ action: 'reorder', zone: toZone, ids: newOrderIds.join(',') }))
                        .then(() => apiPost({ action: 'reorder', zone: fromZone, ids: fromOrderIds.join(',') }))
                        .always(loadSongs);
                }
            }
        });
        window.songsSortableInstances.push(sortable);
    });
}
function openAddSongModal(zone) {
    $('#modal-title').text('Добавить в ' + (ZONE_LABELS[zone] || zone));
    $('#edit-id').val('');
    $('#song-form')[0].reset();
    $('#form-zone').val(zone);
    $('#modal').css('display', 'flex');
    setTimeout(() => $('#form-name').focus(), 100);
}
function openEditSongModal(song) {
    $('#modal-title').text('Редактировать');
    $('#edit-id').val(song.id);
    $('#form-zone').val(song.zone);
    $('#form-author').val(song.author || '');
    $('#form-name').val(song.name);
    $('#form-bpm').val(song.bpm && parseInt(song.bpm, 10) > 0 ? song.bpm : '');
    $('#form-key').val(song.key || '');
    $('#form-mood').val(song.mood || '');
    $('#form-comment').val(song.comment || '');
    $('#form-chords').val(song.chords || '');
    $('#modal').css('display', 'flex');
    setTimeout(() => $('#form-comment').trigger('input'), 50);
}
let quickChordsTarget = null;
let quickChordsBusy = false;
function openQuickChords(song, repaint) {
    if (quickChordsBusy)
        return;
    quickChordsTarget = { song, repaint };
    $('#chords-song-name').text(song.name);
    $('#chords-song-meta').text([song.author, song.key, Number(song.bpm) > 0 ? song.bpm + ' BPM' : ''].filter(Boolean).join(' · '));
    $('#quick-chords').val(song.chords || '');
    $('#chordsModal').css('display', 'flex');
    $('#quick-chords').trigger('focus');
}
export function initSongs() {
    $('#ready-filter').on('change', applyFilters);
    initCue();
    $('#lyrics-close').on('click', () => $('#lyricsModal').hide());
    $('[data-lyrics-tag]').on('click', function () { const t = document.getElementById('lyrics-text'); t.setRangeText('\n[' + this.dataset.lyricsTag + ']\n', t.selectionStart, t.selectionEnd, 'end'); t.focus(); });
    $('#quick-chords-form').on('submit', function (e) {
        e.preventDefault();
        if (!quickChordsTarget || quickChordsBusy)
            return;
        const { song, repaint } = quickChordsTarget;
        const chords = $('#quick-chords').val();
        const btn = $(this).find('button[type=submit]');
        quickChordsBusy = true;
        btn.prop('disabled', true);
        apiPost({ action: 'edit_chords', id: song.id, chords }).done(res => {
            if (!res.success) {
                alert(res.error || 'Не удалось сохранить аккорды');
                return;
            }
            song.chords = chords;
            repaint();
            const current = allSongsData.find(s => String(s.id) === String(song.id));
            if (current)
                current.chords = chords;
            $('#chordsModal').hide();
        }).always(() => { quickChordsBusy = false; btn.prop('disabled', false); });
    });
    $(document).on("click", "[data-zone-filter]", function () { zoneFilter = $(this).attr("data-zone-filter"); $(this).addClass("active").siblings().removeClass("active"); applyFilters(); });
    // Фильтры
    $('#mood-filters').on('click', '.chip', function () {
        $('#mood-filters .chip').removeClass('active');
        $(this).addClass('active');
        currentMoodFilter = $(this).data('mood') || '';
        applyFilters();
    });
    $('#search-input').on('input', function () {
        currentSearchQuery = $(this).val().trim().toLowerCase();
        applyFilters();
    });
    // Форма песни
    $('#song-form').on('submit', function (e) {
        e.preventDefault();
        const id = $('#edit-id').val();
        const data = {
            action: id ? 'edit' : 'add',
            zone: $('#form-zone').val(),
            author: $('#form-author').val(),
            name: $('#form-name').val(),
            bpm: $('#form-bpm').val(),
            key: $('#form-key').val(),
            mood: $('#form-mood').val(),
            chords: $('#form-chords').val(),
            comment: $('#form-comment').val()
        };
        if (id)
            data.id = id;
        apiPost(data).done(res => { if (res.success) {
            $('#modal').hide();
            loadSongs();
        } });
    });
    // Закрытие модалки песни
    $('.close, #modal').on('click', function (e) {
        if ($(e.target).hasClass('close') || e.target.id === 'modal')
            $('#modal').hide();
    });
    // Экспорт функций для других модулей
    window.loadSongs = loadSongs;
    window.allSongsData = () => allSongsData;
    window.openAddSongModal = openAddSongModal;
    window.openEditSongModal = openEditSongModal;
}
