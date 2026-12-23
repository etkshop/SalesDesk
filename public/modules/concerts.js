import { saveForm, closeDialog } from './dialogs.js?v=3.0.7';
// public/modules/concerts.js
import { createSetlistDownloadButton } from './setlist-pdf.js?v=3.0.5';
import { apiPost, formatDateRu } from './utils.js?v=3.0.3';
import { saveToOfflineCache, loadFromOfflineCache } from './offline.js?v=3.0.3';
let concertPeriod = "future", concertData = [];
const todayKey = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export function loadConcerts() {
    if (navigator.onLine) {
        apiPost({ action: 'list_concerts' }).done(function (data) {
            concertData = data;
            renderConcerts(data);
            saveToOfflineCache({ concerts: data });
        });
    }
    else {
        const cached = loadFromOfflineCache();
        if (cached && cached.concerts)
            renderConcerts(cached.concerts, true);
        else
            $('#setlists-container').html('<p style="text-align:center;color:#888;padding:20px;">Нет концертов.</p>');
    }
}
function renderConcerts(data, offline = false) {
    const container = $('#setlists-container').empty();
    data = data.filter(c => concertPeriod === 'past' ? c.date < todayKey() : c.date >= todayKey()).sort((a, b) => concertPeriod === 'past' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date));
    if (data.length === 0) {
        container.html('<p style="text-align:center;color:#888;padding:20px;">Нет концертов.</p>');
        return;
    }
    data.forEach(concert => {
        const isConfirmed = concert.status == 1;
        const card = $('<div>').addClass('setlist-card concert-card').data('id', concert.id).toggleClass('confirmed', isConfirmed);
        const header = $('<div>').addClass('setlist-header');
        const info = $('<div>').addClass('setlist-info');
        const titleRow = $('<div>').addClass('setlist-title-row');
        titleRow.append($('<h4>').text(concert.name));
        titleRow.append($('<span>').addClass('status-badge ' + (isConfirmed ? 'done' : 'pending'))
            .text(isConfirmed ? 'Подтверждён' : 'На согласовании'));
        const timeStr = concert.time ? concert.time.slice(0, 5) : '—';
        const soundcheckStr = concert.soundcheck_time ? concert.soundcheck_time.slice(0, 5) : '—';
        const day = new Date(concert.date + 'T12:00:00');
        const dateBox = $('<div>').addClass('concert-date-box').append($('<strong>').text(Number.isNaN(day.getTime()) ? '—' : day.getDate()), $('<small>').text(Number.isNaN(day.getTime()) ? '' : day.toLocaleDateString('ru-RU', { month: 'short' })));
        info.append($('<div>').addClass('concert-heading').append(dateBox, $('<div>').append(titleRow, $('<small>').text(formatDateRu(concert.date)))));
        const line = (label, value) => $('<div>').addClass('concert-line').append($('<span>').text(label), $('<strong>').text(value));
        info.append(line('Саундчек', soundcheckStr), line('Начало', timeStr));
        const details = $('<details>').append($('<summary>').text('Подробнее'));
        if (concert.fee)
            details.append(line('Гонорар', String(concert.fee).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')));
        if (concert.contacts)
            details.append($('<div>').addClass('setlist-date-row').text(' ' + concert.contacts));
        if (concert.comment && concert.comment.trim()) {
            details.append($('<div>')
                .addClass('setlist-date-row concert-comment')
                .append($('<strong>').text(' Комментарий:'), $('<div>')
                .css({
                whiteSpace: 'pre-wrap',
                overflowWrap: 'anywhere',
                marginTop: '4px'
            })
                .text(concert.comment)));
        }
        const setlistRow = $('<div>').addClass('setlist-date-row');
        if (concert.setlist_id && concert.setlist_name) {
            if (!offline) {
                setlistRow.append($('<a href="#">').addClass('setlist-link').text(' ' + concert.setlist_name)
                    .on('click', e => { e.preventDefault(); e.stopPropagation(); window.setPendingSetlistId(concert.setlist_id); window.goToScreen('setlists'); }));
            }
            else
                setlistRow.text(' ' + concert.setlist_name);
        }
        else
            setlistRow.text(' Сетлист не выбран');
        details.append(setlistRow);
        info.append(details);
        if (concert.setlist_id && !offline)
            info.append($("<button>").addClass("stage-launch").text("На сцену").on("click", () => window.openStage(concert.setlist_id, concert.name)),
                $('<button type="button">').addClass('concert-create-task').text('Подготовить без сети').on('click',()=>window.prepareStage(concert.setlist_id,concert.name)));
        if (isConfirmed && !offline)
            info.append($('<button type="button">').addClass('concert-create-task').text('+ Создать задачу').on('click', e => {
                e.stopPropagation();
                window.openContentModal({ concert_id: concert.id, concert_name: concert.name, concert_date: concert.date, topic: 'Выложить анонс', platform: 'vk', type: 'пост' }, todayKey());
            }));
        header.append(info);
        if (!offline) {
            const actionsWrap = $('<div>').addClass('header-actions');
            actionsWrap.append($('<button>').text('Копировать').addClass('btn-share-setlist').on('click', e => { e.stopPropagation(); shareConcert(concert); }), $('<button>').text('Изменить').addClass('btn-edit-setlist').on('click', e => { e.stopPropagation(); openConcertModal(concert); }), $('<button>').text('Удалить').addClass('btn-delete-setlist').on('click', e => {
                e.stopPropagation();
                if (confirm('Удалить концерт?'))
                    apiPost({ action: 'delete_concert', id: concert.id }).done(() => loadConcerts());
            }));
            if (concert.setlist_id) actionsWrap.append(createSetlistDownloadButton(concert.setlist_id));
            header.append(actionsWrap);
        }
        card.append(header);
        container.append(card);
    });
}
function openConcertModal(concert = null, date = null) {
    $('#setlist-form')[0].reset();
    fillConcertModal(concert);
    if (!concert && date) $('#setlist-date').val(date);
    $('#setlistModal').css('display', 'flex');
    if ((window.allSetlistsTemplates ? window.allSetlistsTemplates() : []).length === 0) {
        window.loadSetlistsTemplates?.();
    }
}
function fillConcertModal(concert) {
    const select = $('#concert-base-setlist').empty();
    select.append('<option value="">— Без сетлиста —</option>');
    (window.allSetlistsTemplates ? window.allSetlistsTemplates() : []).forEach(s => {
        select.append($('<option>').val(s.id).text(s.name + ' (' + s.song_count + ' песен)'));
    });
    select.append('<option value="__new__">+ Создать новый сетлист…</option>');
    const openBtn = $('#open-concert-setlist');
    if (concert) {
        $('#setlist-modal-title').text('Редактировать концерт');
        $('#setlist-id').val(concert.id);
        $('#setlist-name').val(concert.name);
        $('#setlist-date').val(concert.date);
        $('#setlist-time').val(concert.time);
        $('#setlist-fee').val(concert.fee);
        $('#setlist-contacts').val(concert.contacts);
        $('#setlist-comment').val(concert.comment || '');
        $('#setlist-status').val(concert.status);
        $('#setlist-soundcheck-time').val(concert.soundcheck_time || '');
        if (concert.setlist_id) {
            if (!select.find('option').toArray().some(o => o.value === String(concert.setlist_id)))
                select.append($('<option>').val(concert.setlist_id).text('Текущий сетлист #' + concert.setlist_id));
            select.val(concert.setlist_id);
        }
        openBtn.toggle(!!concert.setlist_id).data('setlist-id', concert.setlist_id || null);
    }
    else {
        $('#setlist-modal-title').text('Новый концерт');
        $('#setlist-id').val('');
        $('#setlist-soundcheck-time').val('');
        openBtn.hide().data('setlist-id', null);
    }
}
function shareConcert(concert) {
    const buildText = songs => {
        let text = '🎤 ' + concert.name + '\n📅 Дата: ' + formatDateRu(concert.date) + '\n';
        if (concert.soundcheck_time)
            text += '🎧 Саунд-чек: ' + concert.soundcheck_time.slice(0, 5) + '\n';
        if (concert.time)
            text += '🕒 Начало: ' + concert.time.slice(0, 5) + '\n';
        if (concert.fee)
            text += '💰 Стоимость: ' + concert.fee + '\n';
        if (concert.contacts)
            text += '📞 ' + concert.contacts + '\n\n';
        if (!songs || songs.length === 0)
            text += 'Песен пока нет.';
        else {
            let currentBlock = -1;
            songs.forEach((song, index) => {
                if (song.block_num !== currentBlock) {
                    currentBlock = song.block_num;
                    text += '\n--- Блок ' + currentBlock + ' ---\n';
                }
                text += (index + 1) + '. ' + song.name;
                if (song.bpm && parseInt(song.bpm, 10) > 0)
                    text += ' — ' + song.bpm + ' bpm';
                if (song.key)
                    text += ', ' + song.key;
                text += '\n';
            });
        }
        return text + '\n(Всего песен: ' + (songs ? songs.length : 0) + ')';
    };
    const showText = text => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(() => alert('Скопировано!')).catch(() => prompt('Скопируйте:', text));
        }
        else
            prompt('Скопируйте:', text);
    };
    if (concert.setlist_id)
        apiPost({ action: 'get_template_songs', id: concert.setlist_id }).done(data => showText(buildText(data.songs || [])));
    else
        showText(buildText([]));
}
export function initConcerts() {
    $(document).on("click", "[data-period]", function () { concertPeriod = $(this).data("period"); $(this).addClass("active").siblings().removeClass("active"); renderConcerts(concertData, !navigator.onLine); });
    $('#concert-base-setlist').on('change', function () {
        const val = $(this).val();
        if (val === '__new__') {
            $(this).val('');
            window.openTemplateModal(null, 'Сетлист для @' + ($('#setlist-name').val() || 'без названия'));
        }
        else {
            $('#open-concert-setlist').toggle(!!val).data('setlist-id', val || null);
        }
    });
    $('#open-concert-setlist').on('click', function () {
        const setlistId = $(this).data('setlist-id');
        if (!setlistId)
            return;
        if (!closeDialog('setlistModal')) return;
        window.setPendingSetlistId(parseInt(setlistId));
        window.goToScreen('setlists');
    });
    $('#setlist-form').on('submit', e => {
        e.preventDefault();
        const id = $('#setlist-id').val();
        const data = {
            action: id ? 'update_concert' : 'add_concert',
            name: $('#setlist-name').val(),
            date: $('#setlist-date').val(),
            time: $('#setlist-time').val(),
            soundcheck_time: $('#setlist-soundcheck-time').val(),
            fee: $('#setlist-fee').val(),
            contacts: $('#setlist-contacts').val(),
            comment: $('#setlist-comment').val(),
            status: $('#setlist-status').val(),
            template_id: $('#concert-base-setlist').val() || ''
        };
        if (id)
            data.id = id;
        saveForm('setlist-form', data).done(res => { if (!res.success)
            return; $('#setlistModal').hide(); loadConcerts(); if (!id && Number(data.status) === 1 && res.id)
            offerTasks(data, res.id); });
    });
    window.loadConcerts = loadConcerts;
    window.openConcertModal = openConcertModal;
}
function offerTasks(data, id) { const dialog = $('<dialog class="tasks3">').append($('<h3>').text('Создать связанные задачи?')); const options = [['Анонс', -3], ['Напоминание', 0], ['Фотоотчёт', 1]]; const inputs = options.map(([name, offset]) => { const input = $('<input type="checkbox">').prop('checked', offset <= 0); dialog.append($('<label>').append(input, document.createTextNode(' ' + name))); return input; }); const close = () => dialog[0].close(); dialog.on('close', () => dialog.remove()); dialog.append($('<button>').text('Пропустить').on('click', close), $('<button>').text('Создать').on('click', function () { dialog.find('button').prop('disabled', true); const jobs = options.filter((_, i) => inputs[i].prop('checked')).map(([name, offset]) => { const d = new Date(data.date + 'T12:00:00'); d.setDate(d.getDate() + offset); const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; return apiPost({ action: 'add_content', date, platform: 'vk,inst,tg', topic: name + ': ' + data.name, type: 'пост', concert_id: id, stage: 'planned' }); }); Promise.allSettled(jobs).then(results => { if (results.some(r => r.status === 'rejected'))
    alert('Часть задач не сохранена. Проверьте планы.'); close(); }); })); $('body').append(dialog); dialog[0].showModal(); }
