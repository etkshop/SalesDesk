import { apiPost } from './utils.js?v=3.0.3';
const node = (tag, text = '', cls = '') => $('<' + tag + '>').text(text).addClass(cls);
const date = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
let month = new Date(), selected = date(new Date()), mode = 'month', filter = 'concert', epoch = 0;
let events = [], unavailable = [];
const button = (text, fn) => node('button', text).attr('type', 'button').on('click', fn);
function details(c) { const dialog = $('#concert3-dialog'); dialog.empty().append(node('h2', c.name), node('p', c.date + ' · ' + (c.status == 1 ? 'Подтверждён' : 'На согласовании')), node('p', 'Начало: ' + (c.time || '—') + ' · Саундчек: ' + (c.soundcheck_time || '—')), node('p', c.contacts || ''), node('p', c.comment || ''), node('p', c.setlist_name || 'Сетлист не выбран')); if (c.setlist_id)
    dialog.append(button('На сцену', () => { dialog[0].close(); window.openStage(c.setlist_id, c.name); })); dialog.append(button('Связанные задачи',()=>{dialog[0].close();window.showConcertTasks(c);}),button('Изменить', () => { dialog[0].close(); window.openConcertModal(c); }), button('Закрыть', () => dialog[0].close())); dialog[0].showModal(); }
function show(e) { if (e.kind === 'concert')
    details(e.raw);
else if (e.kind === 'content')
    window.openContentModal(e.raw, e.date);
else
    window.openIdeaModal(e.raw); }
const labels = { concert: 'Концерт', content: 'Контент', idea: 'Идея' };
function marker(e) {
    const confirmed = e.raw.status == 1;
    const label = labels[e.kind] + (e.kind === 'concert' ? ' · ' + (confirmed ? 'Подтверждён' : 'На согласовании') : '');
    const paths = { concert: '<rect x="8" y="2" width="8" height="13" rx="4"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/>', content: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>', idea: '<path d="M9 18h6M10 22h4M8 15a7 7 0 1 1 8 0l-1 3H9z"/>' };
    const icon = $('<span>').addClass('cal3-icon ' + e.kind + (e.kind === 'concert' ? (confirmed ? ' confirmed' : ' pending') : '')).attr('aria-hidden', 'true').html('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + paths[e.kind] + '</svg>');
    return node('span', '', 'cal3-marker').attr('title', label).append(icon, node('span', (e.time ? e.time + ' ' : '') + e.name, 'cal3-event-text'));
}
function dayLabel(key) { return new Date(key + 'T12:00:00').toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); }
function legend() { const box = node('div', '', 'cal3-legend'); [{ kind: 'concert', raw: { status: 1 } }, { kind: 'concert', raw: { status: 0 } }, { kind: 'content', raw: {} }, { kind: 'idea', raw: {} }].filter(e => filter === 'all' || filter === e.kind).forEach(e => box.append(node('span', '', 'cal3-legend-item').append(marker(e).find('.cal3-icon'), node('span', e.kind === 'concert' ? (e.raw.status === 1 ? 'Подтверждён' : 'На согласовании') : labels[e.kind])))); return box; }
function render() { const root = $('#calendar3').empty(), y = month.getFullYear(), m = month.getMonth(), prefix = date(new Date(y, m, 1)).slice(0, 7); const rows = events.filter(e => (filter === 'all' || e.kind === filter) && (mode === 'year' ? e.date.startsWith(String(y)) : e.date.startsWith(prefix))).sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)); const concerts = events.filter(e => e.kind === 'concert' && (mode === 'year' ? e.date.startsWith(String(y)) : e.date.startsWith(prefix))); const menu = $('<details class="actions302">').append($('<summary aria-label="Действия календаря">').text('⋮'), $('<div class="menu302">').append(button('+ Концерт', () => window.openConcertModal(null, selected)), button('+ Контент', () => window.openContentModal(null, selected)), button('Экспорт ICS', () => exportICS(concerts)))); root.append($('<div class="heading302">').append(node('h1','Календарь'),menu));
if(unavailable.length)root.append(node('p','Не загружено: '+unavailable.join(', ')+'. Остальные события доступны.','calendar-warning310'),button('Повторить загрузку',load)); const move = n => { month = new Date(y, m + n * (mode === 'year' ? 12 : 1), 1); selected = date(month); load(); }; root.append(node('div', '', 'cal3-toolbar').append(button('‹', () => move(-1)), node('strong', mode === 'year' ? String(y) : month.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })), button('›', () => move(1)), button('Сегодня', () => { month = new Date(); selected = date(month); load(); }))); const select = (options,value,label,change) => { const el=$('<select>').attr('aria-label',label); options.forEach(([v,l])=>el.append($('<option>').val(v).text(l))); return el.val(value).on('change',function(){change(this.value);}); }; root.append(node('div','','filters302').append(select([['month','Месяц'],['agenda','Расписание'],['year','Год']],mode,'Вид календаря',v=>{mode=v;load();}),select([['concert','Концерты'],['all','Все события'],['content','Контент'],['idea','Идеи']],filter,'Тип событий',v=>{filter=v;load();})), node('p', `Концертов: ${concerts.length} · Подтверждено: ${concerts.filter(e => e.raw.status == 1).length}`, 'cal-count302')); const list = (items) => { const box = node('div', '', 'cal3-list'); if (!items.length)
    box.append(node('p', 'Нет событий')); items.forEach(e => box.append(button(`${e.date.slice(8)}.${e.date.slice(5, 7)}  ${e.time}  ${e.name}${e.kind === 'concert' ? (e.raw.status == 1 ? ' · ✓' : ' · ?') : ''}`, () => show(e)).addClass('event3 ' + e.kind))); return box; }; if (mode === 'agenda')
    root.append(list(rows));
else if (mode === 'year') {
    const grid = node('div', '', 'year3');
    for (let i = 0; i < 12; i++) {
        const p = date(new Date(y, i, 1)).slice(0, 7);
        grid.append(button(new Date(y, i, 1).toLocaleDateString('ru-RU', { month: 'long' }) + ' · ' + rows.filter(e => e.date.startsWith(p)).length, () => { month = new Date(y, i, 1); mode = 'month'; selected = date(month); load(); }));
    }
    root.append(grid);
}
else {
    const grid = node('div', '', 'cal3-grid');
    ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].forEach(x => grid.append(node('small', x)));
    const offset = (new Date(y, m, 1).getDay() + 6) % 7;
    for (let i = 0; i < offset; i++)
        grid.append(node('div'));
    for (let d = 1; d <= new Date(y, m + 1, 0).getDate(); d++) {
        const key = date(new Date(y, m, d));
        const day = button(String(d), () => { selected = key; render(); }).addClass('cal3-day').attr('aria-pressed', selected === key);
        if (key === date(new Date()))
            day.addClass('today3');
        const items = rows.filter(e => e.date === key);
        day.attr('aria-label', dayLabel(key) + (items.length ? ', ' + items.map(e => labels[e.kind] + ': ' + e.name).join('; ') : ', нет событий'));
        if(items.some(e=>e.kind==='concert')) day.addClass('gig302');
        const marks = node('span', '', 'cal3-marks');
        items.forEach(e => marks.append(marker(e)));
        day.append(marks);
        grid.append(day);
    }
    root.append(grid, legend(), node('h3', dayLabel(selected)), list(rows.filter(e => e.date === selected)));
} }
function exportICS(rows) { const esc = s => String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, '\\$&'); const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z/, 'Z'); const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//My Rider//Calendar//RU']; rows.forEach(e => { const d = e.date.replace(/-/g, ''); lines.push('BEGIN:VEVENT', 'UID:concert-' + e.raw.id + '@' + location.hostname, 'DTSTAMP:' + stamp, e.time ? 'DTSTART:' + d + 'T' + e.time.replace(':', '') + '00' : 'DTSTART;VALUE=DATE:' + d, 'SUMMARY:' + esc(e.name), 'END:VEVENT'); }); lines.push('END:VCALENDAR'); const url = URL.createObjectURL(new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar' })); const a = document.createElement('a'); a.href = url; a.download = 'concerts.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
function load() {
    const n=++epoch;
    $('#calendar3').text('Загрузка календаря…');
    const y=month.getFullYear(),m=month.getMonth();
    const range={start:date(new Date(y,mode==='year'?0:m,1)),end:date(new Date(y,mode==='year'?12:m+1,0))};
    const sources=[['concert', {action:'list_concerts'}]];
    if(filter==='all'||filter==='content')sources.push(['content',{action:'month_content',...range}]);
    if(filter==='all'||filter==='idea')sources.push(['idea',{action:'list_ideas'}]);
    return Promise.allSettled(sources.map(([,params])=>apiPost(params,true,12000))).then(results=>{
        if(n!==epoch)return;
        events=[];unavailable=[];
        results.forEach((result,index)=>{
            const kind=sources[index][0];
            if(result.status!=='fulfilled'||!Array.isArray(result.value)){unavailable.push(labels[kind]);return;}
            result.value.filter(raw=>raw&&typeof raw.date==='string'&&raw.date).forEach(raw=>{
                events.push({raw,kind,date:raw.date,name:kind==='concert'?raw.name:kind==='content'?raw.topic:raw.title,time:kind==='idea'?'':String(raw.time||'').slice(0,5)});
            });
        });
        render();
    });
}
export function initCalendar3() { $('body').append($('<dialog id="concert3-dialog">')); window.loadCalendar3 = load; window.showConcert3 = details; $(document).ajaxSuccess((e, x, o) => { if (x.responseJSON?.success === true && $('#screen-calendar').hasClass('active') && typeof o.data === 'string' && /action=(add_concert|update_concert|delete_concert|add_content|edit_content|delete_content|move_content|toggle_content_done|create_concert_tasks|add_idea|edit_idea|delete_idea)(?:&|$)/.test(o.data))
    load(); }); }
