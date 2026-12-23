import { saveForm, toast } from './dialogs.js?v=3.0.7';
// public/modules/concerts.js
import { createSetlistDownloadButton } from './setlist-pdf.js?v=3.0.5';
import { apiPost, formatDateRu } from './utils.js?v=3.0.3';
import { saveToOfflineCache, loadFromOfflineCache } from './offline.js?v=3.0.3';
let concertPeriod = "future", concertData = [], concertLoad = 0;
let concertEditorGeneration = 0, selectedSetlist = '', originalConcertStatus = 0;
let taskDialog = null;
const taskTypes = [['announcement','Анонс',-3],['reminder','Напоминание',0],['report','Фотоотчёт',1]];
function taskDate(date, offset) {
    const d = new Date(date+'T12:00:00'); d.setDate(d.getDate()+offset);
    return Number.isNaN(d.getTime()) ? '' : d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function updateSetlistLink(value) {
    selectedSetlist=String(value || '');
    $('#open-concert-setlist').toggle(!!selectedSetlist).data('setlist-id',selectedSetlist || null);
}
const todayKey = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export function loadConcerts() {
    const generation=++concertLoad;
    if (navigator.onLine) {
        return apiPost({ action: 'list_concerts' },true,12000).done(function (data) {
            if(generation!==concertLoad || !Array.isArray(data)) return;
            concertData = data;
            renderConcerts(data);
            saveToOfflineCache({ concerts: data });
        }).fail(()=>{if(generation===concertLoad)$('#setlists-container').prepend($('<p role="status">').text('Не удалось обновить концерты. Повторите загрузку.'));});
    }
    else {
        const cached = loadFromOfflineCache();
        if (cached && cached.concerts) renderConcerts(cached.concerts, true);
        else if(concertData.length) renderConcerts(concertData,true);
        else $('#setlists-container').text('Нет подключения. Концерты не загружены.');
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
        if(concert.setlist_id) info.append($('<div>').addClass('concert-task-summary').text('Сетлист: '+(concert.setlist_name || 'Без названия')+' · '+(concert.song_count || 0)+' песен'));
        else info.append($('<div>').addClass('concert-task-summary').text('Сетлист не выбран'));
        info.append(details);
        if(!offline) info.append($('<button type="button">').addClass('concert-create-task').text('Связанные задачи: '+(concert.task_count || 0)+' · в работе: '+(concert.pending_task_count || 0)).on('click',()=>showConcertTasks(concert)));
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
    concertEditorGeneration++;
    originalConcertStatus=Number(concert?.status || 0);
    $('#setlist-form')[0].reset();
    fillConcertModal(concert);
    updateSetlistLink($('#concert-base-setlist').val());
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
            $(this).val(selectedSetlist);
            const generation=concertEditorGeneration;
            window.openTemplateModal(null, 'Сетлист для ' + ($('#setlist-name').val() || 'концерта'), created=>{
                if(generation!==concertEditorGeneration || !$('#setlistModal').is(':visible'))return;
                const select=$('#concert-base-setlist');
                if(!select.find('option').toArray().some(o=>o.value===String(created.id)))select.append($('<option>').val(created.id).text(created.name+' ('+created.song_count+' песен)'));
                select.val(String(created.id));
                updateSetlistLink(created.id);
                toast('Сетлист создан и выбран. Сохраните концерт.');
            });
        } else updateSetlistLink(val);
    });
    $('#open-concert-setlist').on('click', function () {
        const setlistId = $(this).data('setlist-id');
        if (!setlistId)
            return;
        const template=(window.allSetlistsTemplates?.() || []).find(s=>String(s.id)===String(setlistId));
        window.openTemplateModal(template || {id:setlistId,name:$('#concert-base-setlist option:selected').text()});
    });
    $('#setlist-form').on('submit', e => {
        e.preventDefault();
        const id = $('#setlist-id').val();
        const originalStatus = originalConcertStatus;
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
            return; $('#setlistModal').hide(); loadConcerts();
            if (Number(data.status)===1 && (!id || originalStatus!==1)) offerTasks({...data,id:res.id || id}); });
    });
    window.loadConcerts = loadConcerts;
    window.openConcertModal = openConcertModal;
    window.showConcertTasks = showConcertTasks;
    document.addEventListener('rider:content-changed',()=>{if($('#screen-concerts').hasClass('active'))loadConcerts();});
}
function closeTaskDialog() { if(taskDialog?.[0]?.open)taskDialog[0].close(); }
function makeTaskDialog(title) {
    closeTaskDialog();
    const dialog=$('<dialog class="tasks3 concert-tasks310">').attr('aria-label',title).append($('<h3>').text(title));
    taskDialog=dialog;
    dialog.on('close',()=>{dialog.remove();if(taskDialog===dialog)taskDialog=null;});
    $('body').append(dialog);dialog[0].showModal();return dialog;
}
function showConcertTasks(concert) {
    const dialog=makeTaskDialog('Задачи: '+concert.name);
    const list=$('<div role="status">').text('Загрузка…');
    const actions=$('<div>').addClass('concert-task-actions');
    const add=$('<button type="button">').text('+ Своя задача').on('click',()=>{dialog[0].close();window.openContentModal({concert_id:concert.id,concert_name:concert.name,concert_date:concert.date,platform:'vk',type:'пост'},todayKey());});
    if(Number(concert.status)===1)actions.append($('<button type="button">').text('Типовые задачи').on('click',()=>{dialog[0].close();offerTasks(concert);}));
    actions.append(add,$('<button type="button">').text('Закрыть').on('click',()=>dialog[0].close()));
    dialog.append(list,actions);
    apiPost({action:'concert_content',concert_id:concert.id},true).done(res=>{
        if(!dialog[0].open)return;
        list.empty();
        if(!Array.isArray(res.items)){list.text('Некорректный ответ сервера');return;}
        if(!res.items.length)list.text('Связанных задач пока нет.');
        res.items.forEach(item=>{
            const status={planned:'Запланировано',working:'В работе',ready:'Готово',published:'Опубликовано'}[item.stage] || 'Запланировано';
            list.append($('<button type="button">').addClass('concert-linked-task').append($('<strong>').text(item.topic),$('<small>').text(formatDateRu(item.date)+' · '+status)).on('click',()=>{dialog[0].close();window.openContentModal(item,item.date);}));
        });
    }).fail(()=>{if(dialog[0].open)list.text('Не удалось загрузить связанные задачи.');});
}
function offerTasks(concert) {
    const dialog=makeTaskDialog('Типовые задачи: '+concert.name);
    const picks=taskTypes.map(([kind,label,offset])=>{
        const cb=$('<input type="checkbox">').val(kind).prop('checked',offset<=0);
        dialog.append($('<label>').append(cb,document.createTextNode(' '+label+' · '+formatDateRu(taskDate(concert.date,offset)))));
        return cb;
    });
    const platforms=$('<div>').append($('<strong>').text('Площадки'));
    const channels=['vk','inst','tg'].map((value,i)=>{
        const cb=$('<input type="checkbox">').val(value).prop('checked',i===0);
        platforms.append($('<label>').append(cb,document.createTextNode(' '+['VK','Instagram','Telegram'][i])));
        return cb;
    });
    const feedback=$('<p role="status">').text('Уже существующие задачи с тем же названием не дублируются.');
    let busy=false;
    dialog.on('cancel',e=>{if(busy)e.preventDefault();});
    dialog.append(platforms,feedback,$('<button type="button">').text('Пропустить').on('click',()=>dialog[0].close()),
        $('<button type="button">').text('Создать').on('click',()=>{
            if(busy)return;
            const kinds=picks.filter(cb=>cb.prop('checked')).map(cb=>cb.val());
            const platform=channels.filter(cb=>cb.prop('checked')).map(cb=>cb.val()).join(',');
            if(!kinds.length||!platform){feedback.text('Выберите хотя бы одну задачу и площадку.');return;}
            busy=true;dialog.find('button,input').prop('disabled',true);feedback.text('Сохранение…');
            apiPost({action:'create_concert_tasks',concert_id:concert.id,kinds:JSON.stringify(kinds),platform},true).done(res=>{
                feedback.text('Создано: '+res.created+' · уже было: '+res.skipped);
                toast('Создано задач: '+res.created+' · пропущено: '+res.skipped);
                dialog[0].close();window.renderCalendar?.();
                document.dispatchEvent(new CustomEvent('rider:content-changed'));
            }).fail((xhr,status,message)=>{
                feedback.text(xhr?.responseJSON?.error || (status==='applicationerror'?message:'Не удалось сохранить задачи. Повторите попытку.'));
            }).always(()=>{busy=false;dialog.find('button,input').prop('disabled',false);});
        }));
}
