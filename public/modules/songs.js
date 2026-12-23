import { icon, iconButton, labelIcon } from './icons.js?v=3.0.13';
import { saveForm } from './dialogs.js?v=3.0.7';
import { cueText, renderCue, openCue, initCue } from './cue.js?v=3.0.7';
// public/modules/songs.js
import { apiPost, escapeHtml, nl2br, bpmClass, MOOD_CLASS_MAP, ZONE_LABELS } from './utils.js?v=3.0.3';
import { saveToOfflineCache, loadFromOfflineCache } from './offline.js?v=3.0.3';
let allSongsData = [];
let zoneFilter = '';
let currentMoodFilter = '';
let currentSearchQuery = '';
let loadGeneration = 0;
let expandedSongs = new Set();
const filterKey = () => 'rider-repertoire-filters:' + (document.querySelector('meta[name="stage-user"]')?.content || '');
function readFilters() {
    try { return JSON.parse(sessionStorage.getItem(filterKey()) || '{}') || {}; } catch (_) { return {}; }
}
function persistFilters() {
    try { sessionStorage.setItem(filterKey(), JSON.stringify({zone:zoneFilter,mood:currentMoodFilter,missing:$('#ready-filter').val()})); } catch (_) {}
}
function matchesSong(song, zone, mood, query, missing) {
    return (!zone || song.zone === zone) && (!mood || song.mood === mood) &&
        (!query || String(song.name || '').toLowerCase().includes(query) || String(song.author || '').toLowerCase().includes(query)) &&
        (!missing || !String(song[missing] || '').trim());
}
function status(text) { $('#repertoire-status').text(text).prop('hidden', !text); }
function destroySortables() {
    (window.songsSortableInstances || []).forEach(sortable => sortable.destroy());
    window.songsSortableInstances = [];
}
function notifySongChanged(song, fields) {
    Object.assign(song, fields);
    const current = allSongsData.find(s => String(s.id) === String(song.id));
    if (current) Object.assign(current, fields);
    // A response started before this edit must not overwrite freshly saved materials.
    loadGeneration++;
    document.dispatchEvent(new CustomEvent('rider:song-updated', {detail:{id:song.id,fields}}));
    applyFilters();
}
export function songMaterialActions(song, repaint = () => {}) {
    const row = $('<div>').addClass('song-material-actions');
    const buttons = [];
    const redraw = () => {
        for (const [button,field,label] of buttons) {
            const present = !!String(song[field] || '').trim();
            const description=label+' — '+(present?'заполнено, изменить':'не заполнено, добавить')+' — '+song.name;
            labelIcon(button,field,description).toggleClass('has-material',present)
                .append(icon(present?'check':'plus').addClass('material-state313'));
        }
    };
    for (const [field,label,open] of [
        ['chords','Аккорды',openQuickChords],
        ['lyrics','Текст',openLyrics],
        ['cue','Шпаргалка',openCue]
    ]) {
        const button = $('<button type="button">').on('click', e => {
            e.stopPropagation();
            open(song, () => { notifySongChanged(song,{[field]:song[field]}); repaint(); redraw(); });
        });
        buttons.push([button,field,label]); row.append(button);
    }
    row.data('refreshMaterials',redraw);
    redraw();
    return row;
}

export function loadSongs() {
    const generation = ++loadGeneration;
    if (!navigator.onLine) {
        const cached = loadFromOfflineCache();
        if (cached && Array.isArray(cached.songs)) { allSongsData = cached.songs; renderSongs(); }
        status(allSongsData.length ? 'Нет сети. Показаны ранее загруженные песни; изменения требуют подключения.' : 'Нет подключения. Подключитесь к интернету, чтобы загрузить репертуар.');
        return;
    }
    if (!allSongsData.length) status('Загрузка репертуара…');
    return apiPost({action:'list'},true,12000).done(data => {
        if (generation !== loadGeneration || !Array.isArray(data)) return;
        allSongsData = data;
        renderSongs();
        saveToOfflineCache({songs:data});
    }).fail(() => {
        if (generation === loadGeneration) status('Не удалось загрузить репертуар. Повторите обновление.');
    });
}
function renderSongs() {
    destroySortables();
    $('#green-body, #orange-body, #red-body').empty();
    allSongsData.forEach(song => {
        if (['green','orange','red'].includes(song.zone)) $('#' + song.zone + '-body').append(createRow(song));
    });
    applyFilters();
    if (navigator.onLine) initSongsSortable();
}
function createRow(song) {
    const card = $('<article>').addClass('repertoire-card').data('id', song.id).data('zone', song.zone);
    const isOpen = expandedSongs.has(String(song.id));
    const head = $('<button type="button">').addClass('track-head').attr({'aria-expanded':String(isOpen),'aria-controls':'song-details-'+song.id});
    head.append($('<span>').addClass('track-indicator'), $('<span>').addClass('track-name').append($('<strong>').text(song.name), $('<small>').text(song.author || '')), $('<span>').addClass('track-meta').append($('<strong>').text(song.key || '—'), $('<small>').text(Number(song.bpm) > 0 ? song.bpm + ' BPM' : '— BPM')), $('<span>').addClass('track-chevron'));
    const body = $('<div>').addClass('track-body').attr('id','song-details-'+song.id).prop('hidden',!isOpen);
    if (song.mood)
        body.append($('<div>').addClass('track-line').append($('<small>').text('Настроение'), $('<span>').text(song.mood)));
    const chords = $('<div>').addClass('track-chords');
    const lyrics = $('<small>');
    const cue = $('<div>');
    const repaint = () => {
        chords.text(song.chords || 'Аккорды не добавлены');
        lyrics.text(String(song.lyrics || '').trim() ? 'Текст добавлен' : 'Текст не добавлен');
        cue.empty().append(renderCue(cueText(song)));
    };
    repaint();
    const materials = songMaterialActions(song,repaint);
    card.data('refreshSong',fields => { Object.assign(song,fields); repaint(); materials.data('refreshMaterials')(); });
    body.append($('<small>').text('Аккорды'),chords,lyrics,$('<small>').text('Шпаргалка'),cue);
    if (song.comment)
        body.append($('<small>').text('Комментарий'), $('<div>').addClass('track-comment').text(song.comment));
    const actions = $('<div>').addClass('track-actions');
    actions.append(iconButton('edit','Изменить песню',()=>openEditSongModal(song)),iconButton('trash','Удалить песню',()=>{if(confirm('Удалить песню «'+song.name+'»?'))apiPost({action:'delete',id:song.id}).done(()=>loadSongs());},'danger-action'));
    body.append(actions);
    head.on('click', () => {
        const open = head.attr('aria-expanded') !== 'true';
        head.attr('aria-expanded',String(open)); body.prop('hidden',!open);
        if (open) expandedSongs.add(String(song.id)); else expandedSongs.delete(String(song.id));
    });
    return card.append(head,materials,body);
}
function applyFilters() {
    const byId = new Map(allSongsData.map(song => [String(song.id),song]));
    const counts = {green:0,orange:0,red:0};
    const missing = $('#ready-filter').val();
    $('#app .repertoire-card').each(function () {
        const song = byId.get(String($(this).data('id')));
        const match = !!song && matchesSong(song,zoneFilter,currentMoodFilter,currentSearchQuery,missing);
        $(this).toggle(match);
        if (match && Object.hasOwn(counts,song.zone)) counts[song.zone]++;
    });
    $('#app .zone').each(function () { $(this).toggle(!zoneFilter || $(this).hasClass(zoneFilter)); });
    for (const zone of Object.keys(counts)) $('#count-'+zone).text(counts[zone]);
    const total = Object.values(counts).reduce((a,b)=>a+b,0);
    $('#repertoire-count').text(total===allSongsData.length?'Песен: '+total:'Найдено: '+total+' из '+allSongsData.length);
    updateFilterSummary();
    $('#repertoire-empty').prop('hidden',total!==0 || !navigator.onLine || !allSongsData.length);
    if (navigator.onLine) status(allSongsData.length ? '' : 'В репертуаре пока нет песен.');
    persistFilters();
}
function filterSummary(zone,mood,missing){
    const labels={green:'Точняки',orange:'Не точняки',red:'Новые',lyrics:'Без текста',chords:'Без аккордов',cue:'Без шпаргалки'};
    return [labels[zone],mood,labels[missing]].filter(Boolean);
}
function updateFilterSummary(){
    const active=filterSummary(zoneFilter,currentMoodFilter,$('#ready-filter').val());
    $('#filter-active313').text(active.join(' · ')).prop('hidden',!active.length);
    $('#filter-toggle313').toggleClass('has-filters313',!!active.length)
        .attr('aria-label','Фильтры'+(active.length?' — активно: '+active.length:''));
    $('#filter-count313').text(active.length||'').prop('hidden',!active.length);
    $('#clear-repertoire-filters').prop('hidden',!active.length&&!currentSearchQuery);
}
function syncFilterButtons() {
    $('[data-zone-filter]').each(function () {
        const active = this.dataset.zoneFilter === zoneFilter;
        $(this).toggleClass('active',active).attr('aria-pressed',String(active));
    });
    $('#mood-filters .chip').each(function () {
        const active = (this.dataset.mood || '') === currentMoodFilter;
        $(this).toggleClass('active',active).attr('aria-pressed',String(active));
    });
}
function clearFilters() {
    zoneFilter = currentMoodFilter = currentSearchQuery = '';
    $('#ready-filter,#search-input').val('');
    syncFilterButtons(); applyFilters();
}
function initSongsSortable() {
    destroySortables();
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
    $('#song-form')[0].reset();
    $('#edit-id').val('');
    $('#form-zone').val(zone);
    $('#new-song-materials').prop('hidden',false);
    $('#form-lyrics,#form-cue').val('');
    $('#modal').css('display', 'flex');
    setTimeout(() => $('#form-name').focus(), 100);
}
function openEditSongModal(song) {
    $('#modal-title').text('Редактировать');
    $('#new-song-materials').prop('hidden',true);
    $('#form-lyrics,#form-cue').val('');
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
function openLyrics(song,repaint) {
    $('#lyrics-title').text(song.name);
    $('#lyrics-text').val(song.lyrics || '');
    $('#lyricsModal').css('display','flex');
    $('#lyrics-form').off('submit').on('submit',e => {
        e.preventDefault();
        const lyrics = $('#lyrics-text').val();
        saveForm('lyrics-form',{action:'edit_lyrics',id:song.id,lyrics}).done(() => {
            song.lyrics = lyrics;
            repaint();
            $('#lyricsModal').hide();
        });
    });
}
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
    const saved = readFilters();
    zoneFilter = ['green','orange','red'].includes(saved.zone) ? saved.zone : '';
    currentMoodFilter = ['Медляк','Фон','Танцы','Разрыв','Спец'].includes(saved.mood) ? saved.mood : '';
    $('#ready-filter').val(['lyrics','chords','cue'].includes(saved.missing) ? saved.missing : '');
    syncFilterButtons();
    updateFilterSummary();
    $('#filter-toggle313').prepend(icon('filter')).on('click',function(){
        const open=this.getAttribute('aria-expanded')!=='true';
        $(this).attr('aria-expanded',String(open));
        $('#filter-panel313').prop('hidden',!open);
    });
    $('#search-icon313').append(icon('search'));
    $('#clear-repertoire-filters').on('click',()=>$('#filter-toggle313').focus());
    $('#ready-filter').on('change', applyFilters);
    $('#clear-repertoire-filters').on('click',clearFilters);
    document.addEventListener('rider:song-updated',e => {
        $('#app .repertoire-card').each(function () {
            if (String($(this).data('id')) === String(e.detail.id)) $(this).data('refreshSong')?.(e.detail.fields);
        });
    });
    initCue();
    $('[data-lyrics-tag]').on('click', function () { const t = document.getElementById('lyrics-text'); t.setRangeText('\n[' + this.dataset.lyricsTag + ']\n', t.selectionStart, t.selectionEnd, 'end'); t.focus(); });
    $('#quick-chords-form').on('submit', function (e) {
        e.preventDefault();
        if (!quickChordsTarget || quickChordsBusy)
            return;
        const { song, repaint } = quickChordsTarget;
        const chords = $('#quick-chords').val();
        quickChordsBusy = true;
        saveForm('quick-chords-form', { action: 'edit_chords', id: song.id, chords }).done(res => {
            if (!res.success) {
                alert(res.error || 'Не удалось сохранить аккорды');
                return;
            }
            song.chords = chords;
            repaint();
            $('#chordsModal').hide();
        }).always(() => { quickChordsBusy = false; });
    });
    $(document).on("click", "[data-zone-filter]", function () { zoneFilter = $(this).attr("data-zone-filter"); syncFilterButtons(); applyFilters(); });
    // Фильтры
    $('#mood-filters').on('click', '.chip', function () {
        currentMoodFilter = $(this).data('mood') || '';
        syncFilterButtons();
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
        if (id) data.id = id;
        else { data.lyrics = $('#form-lyrics').val(); data.cue = $('#form-cue').val(); }
        saveForm('song-form', data).done(res => { if (res.success) {
            $('#modal').hide();
            if (!id && res.id) {
                expandedSongs.add(String(res.id));
                clearFilters();
            }
            loadSongs();
        } });
    });
    // Закрытие модалки песни
    // Экспорт функций для других модулей
    window.loadSongs = loadSongs;
    window.allSongsData = () => allSongsData;
    window.openAddSongModal = openAddSongModal;
    window.openEditSongModal = openEditSongModal;
}
