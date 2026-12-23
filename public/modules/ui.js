import { initStage, openStage } from './stage.js?v=3.0.9';
import { apiPost } from './utils.js?v=3.0.3';
const el = (tag, text, cls) => $('<' + tag + '>').text(text !== null && text !== void 0 ? text : '').addClass(cls || '');
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
let homeRequest=0;
function normalizeTheme(value){return ['light','dark','system'].includes(value)?value:'system';}
function applyTheme(value) {
    const theme=normalizeTheme(value);
    document.documentElement.dataset.theme=theme;
    const dark=theme==='dark'||(theme==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark?'#10131c':'#f4f5f9');
    return theme;
}
export function initUI() {
    const theme = $('#theme-select');
    theme.val(applyTheme(document.documentElement.dataset.theme)).on('change',function(){
        const value=applyTheme(this.value);
        try{localStorage.setItem('raider-theme',value);}catch(_){}
    });
    const media=window.matchMedia('(prefers-color-scheme: dark)');
    const update=()=>applyTheme(document.documentElement.dataset.theme);
    if(media.addEventListener)media.addEventListener('change',update);
    else media.addListener?.(update);
    document.addEventListener('click',e=>{
        document.querySelectorAll('details.account302[open],details.actions302[open]').forEach(menu=>{
            if(!menu.contains(e.target))menu.open=false;
        });
    });
    document.addEventListener('keydown',e=>{
        if(e.key!=='Escape'||document.body.classList.contains('dialog-open')||document.body.classList.contains('stage-active')||document.querySelector('dialog[open]'))return;
        const menu=document.querySelector('details.account302[open],details.actions302[open]');
        if(menu){menu.open=false;menu.querySelector('summary')?.focus();e.preventDefault();}
    });
    const paths = { calendar: 'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4', home: 'M3 10 12 3l9 7v11h-6v-7H9v7H3z', songs: 'M9 18V5l12-2v13M9 18c0 4-7 4-7 0s7-4 7 0M21 16c0 4-7 4-7 0s7-4 7 0', setlists: 'M4 6h16M4 12h16M4 18h16', concerts: 'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1M12 19v3M8 22h8', content: 'M4 5h16v16H4zM8 10h8m-8 5h8', ideas: 'M9 18h6m-5 4h4M8 15a7 7 0 1 1 8 0l-1 2H9z' };
    $('.nav-item').each(function () { const p = paths[$(this).data('target')]; $(this).find('.nav-icon').html(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${p}"/></svg>`); });
    window.loadHome = loadHome;
    initStage();
}
function loadHome() {
    const generation=++homeRequest;
    const root = $('#home-overview').empty().append(el('p', 'Загрузка…'));
    if(!navigator.onLine){root.text('Нет сети. Для выступления используйте подготовленные программы ниже.');return;}
    const failure=()=>{if(generation===homeRequest)root.empty().append(el('p','Не удалось загрузить сводку.'),el('button','Повторить','ui-primary').on('click',loadHome));};
    return apiPost({action:'home_overview',today:today()},true,12000).done(data=>{
        if(generation!==homeRequest)return;
        if(!data?.success||!data.counts||!Array.isArray(data.concerts)||!Array.isArray(data.tasks)){failure();return;}
        const counts=data.counts,future=data.concerts,tasks=data.tasks,next=future[0];
        var _a,_b;
        root.empty();
        const hero = el('section', '', 'home-hero').append(el('small', 'БЛИЖАЙШИЙ КОНЦЕРТ'), el('h2', (next === null || next === void 0 ? void 0 : next.name) || 'Нет предстоящих концертов'));
        if (next) {
            hero.append(el('p', `${next.date.split('-').reverse().join('.')} · Начало ${((_a = next.time) === null || _a === void 0 ? void 0 : _a.slice(0, 5)) || '—'} · Саундчек ${((_b = next.soundcheck_time) === null || _b === void 0 ? void 0 : _b.slice(0, 5)) || '—'}`), el('p', next.status == 1 ? 'Подтверждён' : 'На согласовании'));
            if (next.setlist_id)
                hero.append(el('button', 'Открыть сетлист', 'ui-primary').on('click', () => { window.setPendingSetlistId(next.setlist_id); window.goToScreen('setlists'); }), el('button', 'На сцену', 'stage-launch').on('click', () => openStage(next.setlist_id, next.name)), el('button','Подготовить без сети','ui-primary').on('click',()=>window.prepareStage(next.setlist_id,next.name)));
        }
        root.append(hero);
        const stats = el('div', '', 'home-stats');
        [[counts.songs, 'Песен', 'songs'], [counts.setlists, 'Сетлистов', 'setlists'], [counts.concerts, 'Концертов', 'concerts'], [counts.tasks, 'Задач', 'content']].forEach(([n, label, target]) => stats.append(el('button', '', 'home-stat').append(el('strong', n), el('span', label)).on('click', () => window.goToScreen(target))));
        root.append(stats, el('h2', 'Ближайшие концерты'));
        future.slice(0, 5).forEach(c => root.append(el('button', '', 'home-task').append(el('strong', c.name), el('small', c.date + ' · ' + (c.time || '').slice(0, 5))).on('click', () => window.showConcert3(c))));
        root.append(el('h2', 'Ближайшие задачи'));
        const ordered = tasks.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
        if (!ordered.length)
            root.append(el('p', 'Нет активных задач'));
        ordered.slice(0, 5).forEach(t => root.append(el('button', '', 'home-task').append(el('strong', t.topic || 'Задача'), el('small', t.date || '')).on('click', () => window.goToScreen('content'))));
    }).fail(failure);
}
