// Prepared programmes live only in this page's memory, not in persistent caches.
import { apiPost } from './utils.js?v=3.0.9';
import { cueText, renderCuePanel } from './cue.js?v=3.0.7';
import { toast } from './dialogs.js?v=3.0.7';
const prepared = new Map(), pending = new Map();
const el = (tag,text='',cls='') => $('<'+tag+'>').text(text).addClass(cls);
const user = () => document.querySelector('meta[name="stage-user"]')?.content || '';
let active = null, launchEpoch = 0, securityEpoch = 0;
const clamp = (n,min,max) => Math.min(max,Math.max(min,n));
const number = (v,otherwise) => v != null && Number.isFinite(Number(v)) ? Number(v) : otherwise;
function programmeSignature(songs) { return JSON.stringify(songs.map(s=>[String(s.id),String(s.block_num || 1)])); }
function restoredPosition(songs,record) {
    return record && record.signature === programmeSignature(songs) && Number.isInteger(record.position)
        ? clamp(record.position,0,Math.max(0,songs.length-1)) : 0;
}
function read(key) { try { return JSON.parse(sessionStorage.getItem(key)); } catch (_) { return null; } }
function write(key,value) { try { sessionStorage.setItem(key,JSON.stringify(value)); } catch (_) {} }
function positionKey(id) { return 'rider-stage-position:'+user()+':'+id; }
function prefKey() { return 'rider-stage-pref-'+user(); }
function readPref() { try { return JSON.parse(localStorage.getItem(prefKey())); } catch (_) { return null; } }
function writePref(value) { try { localStorage.setItem(prefKey(),JSON.stringify(value)); } catch (_) {} }
function validProgramme(songs) { return Array.isArray(songs) && songs.length>0 && songs.every(s=>s && s.id != null && typeof s.name==='string'); }
function networkFailure(xhr,status) { return xhr?.status===0 || status==='timeout'; }
function forgetAll() { securityEpoch++; launchEpoch++; prepared.clear(); pending.clear(); renderPrepared(); }
function fetchProgramme(id,name) {
    const key=String(id), epoch=securityEpoch;
    if (pending.has(key)) return pending.get(key);
    const result=$.Deferred();
    pending.set(key,result.promise());
    apiPost({action:'get_template_songs',id},true,12000).done(res=>{
        if (epoch!==securityEpoch) { result.reject(null,'cancelled'); return; }
        if (!validProgramme(res?.songs)) {
            prepared.delete(key); renderPrepared(); result.reject(null,'empty'); return;
        }
        const item={id:key,name:String(name || 'Сетлист'),songs:res.songs.map(s=>({...s})),at:Date.now()};
        prepared.set(key,item); renderPrepared(); result.resolve(item);
    }).fail((xhr,status,message)=>{
        if (epoch===securityEpoch && (xhr?.status===401 || xhr?.status===403)) {closeStage();forgetAll();}
        result.reject(xhr,status,message);
    }).always(()=>{ if(epoch===securityEpoch) pending.delete(key); });
    return result.promise();
}
function renderPrepared() {
    const root=$('#stage-prepared-list').empty();
    $('#stage-prepared').prop('hidden',prepared.size===0);
    for(const item of prepared.values()) {
        const card=el('div','','stage-prepared-card');
        card.append(el('strong',item.name),el('small',item.songs.length+' песен · загружен '+new Date(item.at).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})));
        const actions=el('div','','stage-prepared-actions');
        actions.append(el('button','На сцену','ui-primary').attr('type','button').on('click',()=>launchPrepared(item.id)),
            el('button','Обновить').attr('type','button').prop('disabled',!navigator.onLine).on('click',()=>prepareStage(item.id,item.name)),
            el('button','Убрать').attr('type','button').on('click',()=>{prepared.delete(item.id);renderPrepared();}));
        card.append(actions);root.append(card);
    }
}
export function prepareStage(id,name) {
    if (!navigator.onLine) { toast('Для подготовки сетлиста необходимо подключение.',true); return; }
    toast('Загрузка программы выступления…');
    fetchProgramme(id,name).done(item=>toast('Готово: '+item.songs.length+' песен. Не закрывайте и не перезагружайте приложение.'))
        .fail((xhr,status)=>toast(status==='empty'?'В сетлисте нет песен.':'Не удалось обновить программу. Проверьте подключение и доступ.',true));
}
function launchPrepared(id) {
    const item=prepared.get(String(id));
    if(!item){toast('Сначала подготовьте программу через интернет.',true);return;}
    launchEpoch++; startStage(item,true);
}
export function openStage(id,name) {
    const epoch=++launchEpoch, key=String(id);
    if(!navigator.onLine){launchPrepared(key);return;}
    toast('Загрузка программы выступления…');
    fetchProgramme(key,name).done(item=>{if(epoch===launchEpoch)startStage(item,false);})
        .fail((xhr,status)=>{
            if(epoch!==launchEpoch)return;
            if(networkFailure(xhr,status) && prepared.has(key)){startStage(prepared.get(key),true);return;}
            toast(status==='empty'?'В сетлисте нет песен.':'Не удалось открыть сетлист. Проверьте соединение и доступ.',true);
        });
}
export function initStage() {
    window.openStage=openStage;window.prepareStage=prepareStage;
    window.addEventListener('online',renderPrepared);
    window.addEventListener('offline',renderPrepared);
    document.querySelector('form[action="/logout.php"]')?.addEventListener('submit',()=>{closeStage();forgetAll();});
    window.addEventListener('pagehide',()=>{closeStage();forgetAll();});
    renderPrepared();
}
function closeStage() {
    const state=active;
    if(!state)return;
    active=null; state.stopScroll();state.releaseWake();
    $(document).off('.stage');$(window).off('.stage');
    state.view.remove();$('body').removeClass('stage-active');
    if(state.opener?.isConnected)state.opener.focus({preventScroll:true});
}
function startStage(item,fromSnapshot) {
    closeStage();
    const songs=item.songs, signature=programmeSignature(songs), key=positionKey(item.id);
    let pos=restoredPosition(songs,read(key)), mode='chords', font=24, speed=25, important=false;
    let local=readPref(), revision=0, prefBusy=false, wake=null, wakePending=false;
    let frame=null,lastTick=null,carry=0;
    const opener=document.activeElement;
    function applyPref(p) {
        if(!p)return;
        mode=['lyrics','chords','cue'].includes(p.stage_mode)?p.stage_mode:'chords';
        font=clamp(number(p.stage_font,24),16,48);
        speed=clamp(number(p.speed,25),10,100);
    }
    applyPref(local);
    const view=el('section','','stage-view stage-view309').attr({id:'stage-view',role:'dialog','aria-modal':'true','aria-label':'Режим выступления',tabindex:'-1'});
    const header=el('header','','stage-header309');
    const content=el('main','','stage-content309').attr('tabindex','0');
    const footer=el('footer','','stage-footer309');
    view.append(header,content,footer);$('body').append(view).addClass('stage-active');
    const state={view,opener,stopScroll,releaseWake};active=state;
    const current=()=>active===state;
    function recordPosition(){write(key,{signature,position:pos});}
    function flushPref(){
        if(!current()||!navigator.onLine||prefBusy||!local?.pending)return;
        prefBusy=true;const sent=revision;
        apiPost({action:'stage_preferences',mode:local.stage_mode,size:local.stage_font},true,12000).done(()=>{
            if(current()&&sent===revision){local={...local,pending:false};writePref(local);}
        }).always(()=>{prefBusy=false;if(current()&&sent!==revision)flushPref();});
    }
    function savePref(sync=true){
        revision++;local={stage_mode:mode,stage_font:font,speed,pending:sync||!!local?.pending};
        writePref(local);if(sync)flushPref();
    }
    function releaseWake(){
        if(wake){const lock=wake;wake=null;lock.release().catch(()=>{});}
    }
    async function requestWake(){
        if(!current()||document.hidden||wakePending||!navigator.wakeLock||wake&&!wake.released)return;
        wakePending=true;
        try{
            const lock=await navigator.wakeLock.request('screen');
            if(!current()||document.hidden)await lock.release();
            else{wake=lock;lock.addEventListener('release',()=>{if(wake===lock)wake=null;});}
        }catch(_){}finally{wakePending=false;}
    }
    function stopScroll(){
        if(frame!==null)cancelAnimationFrame(frame);
        frame=null;lastTick=null;carry=0;
        header.find('.stage-scroll-toggle').text('Автопрокрутка').attr('aria-pressed','false');
    }
    function tick(now){
        if(!current()||document.hidden){stopScroll();return;}
        const node=content[0];
        if(lastTick!==null){
            carry+=speed*Math.min(100,now-lastTick)/1000;
            const pixels=Math.floor(carry);
            if(pixels){node.scrollTop+=pixels;carry-=pixels;}
        }
        lastTick=now;
        if(node.scrollTop+node.clientHeight>=node.scrollHeight-2){stopScroll();return;}
        frame=requestAnimationFrame(tick);
    }
    function toggleScroll(){
        if(frame!==null){stopScroll();return;}
        if(content[0].scrollHeight<=content[0].clientHeight)return;
        header.find('.stage-scroll-toggle').text('Пауза').attr('aria-pressed','true');
        frame=requestAnimationFrame(tick);
    }
    function go(next){
        if(!Number.isInteger(next)||next<0||next>=songs.length||next===pos)return;
        stopScroll();pos=next;recordPosition();render(false);
    }
    function render(keepScroll){
        const previous=content[0].scrollTop;
        stopScroll();
        const song=songs[pos];
        header.empty();content.empty();footer.empty();
        const top=el('div','','stage-top').append(el('strong',item.name),
            el('button','А−').attr('aria-label','Уменьшить шрифт').prop('disabled',font<=16).on('click',()=>{font=clamp(font-4,16,48);savePref();render(true);}),
            el('button','А+').attr('aria-label','Увеличить шрифт').prop('disabled',font>=48).on('click',()=>{font=clamp(font+4,16,48);savePref();render(true);}),
            el('button','Закрыть').on('click',closeStage));
        const select=$('<select>').attr('aria-label','Перейти к песне');
        songs.forEach((s,i)=>select.append($('<option>').val(i).text((i+1)+'. Блок '+(s.block_num||1)+' · '+s.name)));
        select.val(pos).on('change',function(){go(Number(this.value));});
        const jump=el('div','','stage-jump309').append(select,
            el('button','С начала').prop('disabled',pos===0).on('click',()=>{if(window.confirm('Начать программу с первой песни?'))go(0);}));
        const tabs=el('div','','cue-tabs');
        [['lyrics','Текст'],['chords','Аккорды'],['cue','Шпаргалка']].forEach(([v,label])=>tabs.append(el('button',label).attr('aria-pressed',String(mode===v)).on('click',()=>{if(mode===v)return;mode=v;savePref();render(false);})));
        header.append(top,el('small','','stage-network309'),jump,
            $('<progress>').attr({max:songs.length,value:pos+1,'aria-label':'Прогресс выступления'}),tabs);
        updateNetwork();
        const scroll=el('div','','stage-scroll309');
        const speedLabel=el('span',speed+' пикс/с');
        scroll.append(el('button','Автопрокрутка','stage-scroll-toggle').attr('aria-pressed','false').on('click',toggleScroll),
            $('<input type="range" min="10" max="100" step="5">').attr('aria-label','Скорость автопрокрутки').val(speed).on('input',function(){speed=Number(this.value);speedLabel.text(speed+' пикс/с');savePref(false);}),speedLabel);
        header.append(scroll);
        content.append(el('small','Блок '+(song.block_num||1)+' · '+(pos+1)+' / '+songs.length),el('h1',song.name),
            el('p',[song.author,song.key,Number(song.bpm)>0?song.bpm+' BPM':null].filter(Boolean).join(' · ')));
        if(mode==='lyrics'){
            const lyrics=el('div','','stage-lyrics').css('font-size',font+'px');
            String(song.lyrics||'Текст не добавлен').split(/\r?\n/).forEach(line=>lyrics.append(el('div',line||' ',/^\s*\[.*\]\s*$/.test(line)?'lyrics-section':'')));
            content.append(lyrics);
        }else if(mode==='chords'){
            content.append(el('div',song.chords||'Аккорды не указаны','stage-chords').css('font-size',font+'px'));
            if(song.comment)content.append(el('h2','Комментарий'),el('p',song.comment,'stage-comment'));
        }
        if(mode==='cue'||mode==='chords'&&cueText(song).trim()){
            content.append(el('h2','Шпаргалка'),renderCuePanel(cueText(song),important,value=>{important=value;render(true);},font>=32).css('font-size',font+'px'));
        }
        footer.append(el('small',songs[pos+1]?'Далее: '+songs[pos+1].name:'Последняя песня'),
            el('div','','stage-controls').append(el('button','← Назад').prop('disabled',pos===0).on('click',()=>go(pos-1)),
                el('button','Далее →','ui-primary').prop('disabled',pos===songs.length-1).on('click',()=>go(pos+1))));
        content[0].scrollTop=keepScroll?previous:0;recordPosition();
    }
    function updateNetwork(){
        header.find('.stage-network309').text((!navigator.onLine?'Без сети · ':fromSnapshot?'Подготовленная копия · ':'Программа загружена · ')+
            new Date(item.at).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})+' · Не перезагружайте приложение');
    }
    content.on('wheel pointerdown',stopScroll);
    let touch=null;
    content.on('touchstart',e=>{const t=e.originalEvent.touches;if(t.length===1&&!$(e.target).closest('button,input,select,a').length)touch=[t[0].clientX,t[0].clientY];else touch=null;})
        .on('touchcancel',()=>{touch=null;}).on('touchend',e=>{if(!touch)return;const t=e.originalEvent.changedTouches[0];const dx=t.clientX-touch[0],dy=t.clientY-touch[1];touch=null;if(Math.abs(dx)>90&&Math.abs(dy)<45)go(pos+(dx<0?1:-1));});
    $(document).on('keydown.stage',e=>{
        if(!current())return;
        if(e.key==='Escape'){e.preventDefault();closeStage();return;}
        if(e.key==='Tab'){
            const list=view.find('button:not(:disabled),select,input,[tabindex="0"]').toArray().filter(node=>node.getClientRects().length);
            if(list.length&&(!view[0].contains(document.activeElement)||(!e.shiftKey&&document.activeElement===list[list.length-1])||(e.shiftKey&&document.activeElement===list[0]))){e.preventDefault();(e.shiftKey?list[list.length-1]:list[0]).focus();}
            return;
        }
        if($(e.target).closest('input,select,textarea,button,[contenteditable]').length)return;
        if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();go(pos+(e.key==='ArrowRight'?1:-1));}
    }).on('visibilitychange.stage',()=>{if(document.hidden){stopScroll();releaseWake();}else{flushPref();requestWake();}});
    $(window).on('online.stage',()=>{updateNetwork();flushPref();}).on('offline.stage',updateNetwork);
    render(false);view[0].focus({preventScroll:true});requestWake();
    if(local?.pending)flushPref();
    else if(!local&&navigator.onLine)apiPost({action:'stage_preferences'},true,12000).done(p=>{
        if(current()&&revision===0&&content[0].scrollTop===0&&frame===null){applyPref(p);local={stage_mode:mode,stage_font:font,speed,pending:false};writePref(local);render(false);}
    });
}
