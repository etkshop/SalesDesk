import { icon, iconButton } from './icons.js?v=3.0.13';
import { songMaterialActions } from './songs.js?v=3.0.13';
import { saveForm, registerDialogSnapshot, resetDialogBaseline } from './dialogs.js?v=3.0.7';
import { cueText, renderCue } from './cue.js?v=3.0.7';
// public/modules/setlists.js
import { createSetlistDownloadButton } from './setlist-pdf.js?v=3.0.13';
import { apiPost } from './utils.js?v=3.0.3';
import { saveToOfflineCache, loadFromOfflineCache } from './offline.js?v=3.0.3';
let allSetlistsTemplates = [];
let currentTemplateSongs = [];
let currentTemplateSortable = null;
let currentActiveBlock = 1;
let blockCount = 1;
let pickerSelection = new Set();
let pickerSongs = [], pickerLoading = false, pickerFailed = false, pickerEpoch = 0;
let templateLoadGeneration = 0;
let templateLoading = false;
let templateSaving = false;
let onTemplateCreated = null;

function applyBlockSelection(songs, block, selection) {
    const kept = songs.filter(s => s.block !== block || selection.has(s.id));
    const existing = new Set(kept.filter(s => s.block === block).map(s => s.id));
    for (const id of selection) {
        if (!existing.has(id)) kept.push({ id, block });
    }
    return kept;
}

function setTemplateBusy(busy) {
    $('#template-form button[type="submit"], #add-block-btn, #template-name').prop('disabled', busy);
}
export function loadSetlistsTemplates() {
    if (navigator.onLine) {
        return apiPost({ action: 'list_templates' },false,12000).done(function (data) {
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
            $('#setlists-templates-container').html('<p style="text-align:center;color:#888;padding:20px;">Нет подключения. Подготовленные программы доступны на главной.</p>');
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
        const actionsWrap = $('<div>').addClass('setlist-tools313');
        if (!offline)
            actionsWrap.append($('<button type="button">').addClass('stage-launch').append(icon('play'),$('<span>').text('На сцену')).on('click',e=>{e.stopPropagation();window.openStage(setlist.id,setlist.name);}),
                iconButton('offline','Подготовить без сети',e=>{e.stopPropagation();window.prepareStage(setlist.id,setlist.name);}));
        if (!offline) {
            actionsWrap.append(iconButton('edit','Изменить сетлист',e=>{e.stopPropagation();openTemplateModal(setlist);}),iconButton('trash','Удалить сетлист',e=>{
                e.stopPropagation();
                if (confirm('Удалить шаблон?')) {
                    apiPost({ action: 'delete_template', id: setlist.id }).done(res => {
                        if (res.success)
                            loadSetlistsTemplates();
                        else
                            alert(res.error || 'Ошибка удаления');
                    });
                }
            },'danger-action'));
        }
        if (!offline) actionsWrap.append(createSetlistDownloadButton(setlist.id));
        const expand=iconButton('chevron','Показать песни',()=>header.trigger('click')).addClass('setlist-expand313').attr('aria-expanded','false');
        header.append(info,expand,actionsWrap);
        const body = $('<div>').addClass('setlist-body');
        body.append($('<div>').addClass('setlist-songs-list-inline'));
        card.append(header, body);
        header.on('click', function (e) {
            if ($(e.target).closest('button').length)
                return;
            card.toggleClass('expanded');
            expand.attr({'aria-expanded':String(card.hasClass('expanded')),'aria-label':card.hasClass('expanded')?'Свернуть песни':'Показать песни','title':card.hasClass('expanded')?'Свернуть песни':'Показать песни'});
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
    const chords = $('<div>').addClass('track-chords');
    const cue = $('<div>');
    const repaint = () => { chords.text(song.chords || 'Не добавлены'); cue.empty().append(renderCue(cueText(song))); };
    const materials = songMaterialActions(song,repaint);
    repaint();
    details.data('song-id',song.id).data('refreshSong',fields => { Object.assign(song,fields); repaint(); materials.data('refreshMaterials')(); });
    body.append(materials,$('<small>').text('Аккорды'),chords,$('<small>').text('Шпаргалка'),cue);
    if (song.comment)
        body.append($('<small>').text('Комментарий'), $('<div>').addClass('track-comment').text(song.comment));
    return details.append(title, body);
}
function fillConcertSelect(data) {
    const select = $('#concert-base-setlist');
    if (!select.length)
        return;
    const selected = select.val();
    const selectedLabel = select.find('option:selected').text();
    select.empty();
    select.append('<option value="">— Без сетлиста —</option>');
    (data || allSetlistsTemplates).forEach(s => select.append($('<option>').val(s.id).text(s.name + ' (' + s.song_count + ' песен)')));
    select.append('<option value="__new__">+ Создать новый сетлист…</option>');
    if (selected && selected !== '__new__') {
        if (!select.find('option').toArray().some(o => o.value === String(selected)))
            select.append($('<option>').val(selected).text(selectedLabel || 'Текущий сетлист #' + selected));
        select.val(selected);
    }
}
function openTemplateModal(setlist = null, prefillName = '', onCreated = null) {
    if (templateSaving) return;
    onTemplateCreated = onCreated;
    const generation = ++templateLoadGeneration;
    templateLoading = !!setlist;
    currentTemplateSongs = [];
    blockCount = 1;
    $('#template-form')[0].reset();
    $('#template-blocks-container').empty();
    setTemplateBusy(templateLoading);
    $('#setlistTemplateModal').css('display', 'flex');
    if (setlist) {
        $('#template-modal-title').text('Редактировать сетлист');
        $('#template-id').val(setlist.id);
        $('#template-name').val(setlist.name);
        $('#template-blocks-container').text('Загрузка песен…');
        apiPost({ action: 'get_template_songs', id: setlist.id }, true).done(data => {
            if (generation !== templateLoadGeneration) return;
            if (!Array.isArray(data.songs)) {
                $('#template-blocks-container').text('Не удалось загрузить состав. Закройте окно и попробуйте снова.');
                return;
            }
            currentTemplateSongs = data.songs.map(s => ({ id: Number(s.id), block: Number(s.block_num) || 1, song: s }));
            blockCount = currentTemplateSongs.reduce((max, s) => Math.max(max, s.block), 1);
            templateLoading = false;
            setTemplateBusy(false);
            renderTemplateBlocks();
            resetDialogBaseline('setlistTemplateModal');
        }).fail(() => {
            if (generation === templateLoadGeneration)
                $('#template-blocks-container').text('Не удалось загрузить состав. Закройте окно и попробуйте снова.');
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
    const container = $('#template-blocks-container');
    container.find('.template-block-songs').each(function () {
        const sortable = Sortable.get(this);
        if (sortable) sortable.destroy();
    });
    if (currentTemplateSortable) {
        currentTemplateSortable.destroy();
        currentTemplateSortable = null;
    }
    container.empty();
    for (let b = 1; b <= blockCount; b++) {
        const blockSongs = currentTemplateSongs.filter(s => s.block === b);
        const blockDiv = $('<div>').addClass('template-block').data('block', b);
        const header = $('<div>').addClass('template-block-header').text('Блок ' + b);
        const songsDiv = $('<div>').addClass('template-block-songs');
        blockSongs.forEach(item => {
            const songData = (window.allSongsData ? window.allSongsData() : []).find(s => Number(s.id) === Number(item.id))
                || item.song || { name: 'Песня #' + item.id };
            const songDiv = markReadiness($('<div>').addClass('block-song-item').data('id', item.id).data('song', songData), songData);
            songDiv.append($('<span>').text(songData.name + (songData.author ? ' — ' + songData.author : '')));
            songDiv.append($('<button type="button">').text('✕').attr('aria-label', 'Удалить ' + songData.name).addClass('remove-song').on('click', function () {
                if (templateSaving) return;
                const idx = currentTemplateSongs.indexOf(item);
                if (idx !== -1)
                    currentTemplateSongs.splice(idx, 1);
                renderTemplateBlocks();
            }));
            songsDiv.append(songDiv);
        });
        songsDiv.append($('<button type="button">').text('+ Добавить песню').addClass('add-song-to-block').on('click', e => {
            e.preventDefault();
            e.stopPropagation();
            if (templateSaving) return;
            currentActiveBlock = Number(blockDiv.data('block'));
            openSongPickerModal('Добавить песню в блок ' + currentActiveBlock);
        }));
        blockDiv.append(header, songsDiv);
        container.append(blockDiv);
    }
    currentTemplateSortable = new Sortable(container[0], {
        handle: '.template-block-header', animation: 150,
        onMove: () => !templateSaving, onEnd: () => reindexBlocks()
    });
    container.find('.template-block-songs').each(function () {
        new Sortable(this, { group: 'tpl-songs', draggable: '.block-song-item', animation: 150, onMove: () => !templateSaving, onEnd: () => reindexBlocks() });
    });
}
function reindexBlocks() {
    const newSongs = [];
    $('#template-blocks-container').find('.template-block').each(function (blockIndex) {
        const blockNum = blockIndex + 1;
        $(this).data('block', blockNum);
        $(this).find('.template-block-header').text('Блок ' + blockNum);
        $(this).find('.block-song-item').each(function () {
            newSongs.push({ id: Number($(this).data('id')), block: blockNum, song: $(this).data('song') });
        });
    });
    currentTemplateSongs = newSongs;
    blockCount = $('#template-blocks-container .template-block').length || 1;
    renderTemplateBlocks();
}
function updatePickerCount() {
    $('#song-picker-count').text('Выбрано песен: ' + pickerSelection.size);
}
function openSongPickerModal(title) {
    pickerSelection = new Set(currentTemplateSongs.filter(s => s.block === currentActiveBlock).map(s => s.id));
    $('#song-picker-search').val('');
    $('#song-picker-title').text(title);
    $('#edit-concert-songs-list').empty();
    $('#editConcertSongsModal').css('display', 'flex');
    const epoch=++pickerEpoch;
    pickerSongs=window.allSongsData?.() || [];
    pickerLoading=pickerSongs.length===0 && navigator.onLine;
    pickerFailed=!pickerSongs.length && !navigator.onLine;
    renderSongPickerList();
    if(pickerLoading) {
        const request=window.loadSongs?.();
        if(!request){pickerLoading=false;pickerFailed=true;renderSongPickerList();return;}
        request.done(rows=>{
            if(epoch!==pickerEpoch || !$('#editConcertSongsModal').is(':visible'))return;
            pickerLoading=false;
            pickerFailed=!Array.isArray(rows);
            pickerSongs=Array.isArray(rows)?rows:[];
            renderSongPickerList();
        }).fail(()=>{
            if(epoch!==pickerEpoch || !$('#editConcertSongsModal').is(':visible'))return;
            pickerLoading=false;pickerFailed=true;renderSongPickerList();
        });
    }
}
function renderSongPickerList() {
    const wrapper = $('#edit-concert-songs-list').empty();
    updatePickerCount();
    $('#save-edited-songs').prop('disabled',pickerLoading || pickerFailed);
    if(pickerLoading){wrapper.text('Загрузка репертуара…');return;}
    if(pickerFailed){wrapper.text('Не удалось загрузить репертуар. Закройте окно и повторите попытку.');return;}
    const q = $('#song-picker-search').val().trim().toLowerCase();
    const matches = song => !q || (song.name || '').toLowerCase().includes(q) || (song.author || '').toLowerCase().includes(q);
    const zoneLabels = { green: ' Точняки', orange: ' Не точняки', red: ' Новые' };
    let anyVisible = false;
    ['green', 'orange', 'red'].forEach(zone => {
        const zoneSongs = pickerSongs.filter(s => s.zone === zone && matches(s));
        if (zoneSongs.length === 0)
            return;
        anyVisible = true;
        wrapper.append('<h4 style="margin: 10px 0 5px; font-size:0.9rem;">' + zoneLabels[zone] + '</h4>');
        zoneSongs.forEach(song => {
            const id = Number(song.id);
            const item = $('<label>').addClass('song-picker-item');
            item.append($('<input>').attr('type', 'checkbox').attr('value', id).prop('checked', pickerSelection.has(id)).on('change', function () {
                if (this.checked) pickerSelection.add(id);
                else pickerSelection.delete(id);
                updatePickerCount();
            }));
            item.append($('<span>').text(song.name + (song.author ? ' — ' + song.author : '')));
            wrapper.append(item);
        });
    });
    if (!anyVisible)
        wrapper.html('<p style="text-align:center;color:#888;padding:20px;">Ничего не найдено.</p>');
}
export function initSetlists() {
    document.addEventListener('rider:song-updated',e => {
        $('.setlist-song-details').each(function () {
            if (String($(this).data('song-id')) === String(e.detail.id)) $(this).data('refreshSong')?.(e.detail.fields);
        });
    });
    registerDialogSnapshot('setlistTemplateModal', () => [blockCount, currentTemplateSongs.map(({id,block}) => [id,block])]);
    registerDialogSnapshot('editConcertSongsModal', () => [...pickerSelection].sort((a,b) => a-b));
    $('#add-block-btn').on('click', e => {
        e.preventDefault();
        e.stopPropagation();
        if (templateLoading || templateSaving || blockCount >= 1000) return;
        blockCount++;
        renderTemplateBlocks();
    });
    $('#template-form').on('submit', e => {
        e.preventDefault();
        if (templateLoading || templateSaving) return;
        const id = $('#template-id').val();
        const name = $('#template-name').val().trim();
        if (!name) { alert('Укажите название сетлиста'); return; }
        const sortedSongs = currentTemplateSongs.map(({id, block}) => ({id, block})).sort((a, b) => a.block - b.block);
        const data = { action: id ? 'update_template' : 'add_template', name, song_ids: JSON.stringify(sortedSongs) };
        if (id)
            data.id = id;
        templateSaving = true;
        saveForm('template-form', data).done(res => {
            if (res.success) {
                $('#setlistTemplateModal').hide();
                if (!id && res.id && typeof onTemplateCreated === 'function') onTemplateCreated({id:res.id,name,song_count:sortedSongs.length});
                onTemplateCreated = null;
                loadSetlistsTemplates();
            } else {
                alert('Сервер не подтвердил сохранение. Введённые данные остались в форме.');
            }
        }).always(() => {
            templateSaving = false;
        });
    });
    $('#save-edited-songs').on('click', function () {
        if (templateLoading || templateSaving || pickerLoading || pickerFailed) return;
        currentTemplateSongs = applyBlockSelection(currentTemplateSongs, currentActiveBlock, pickerSelection);
        currentTemplateSongs.forEach(item=>{if(!item.song)item.song=pickerSongs.find(s=>Number(s.id)===item.id);});
        renderTemplateBlocks();
        $('#editConcertSongsModal').hide();
    });
    $(document).on('input', '#song-picker-search', renderSongPickerList);
    window.loadSetlistsTemplates = loadSetlistsTemplates;
    window.openTemplateModal = openTemplateModal;
    window.allSetlistsTemplates = () => allSetlistsTemplates;
}
