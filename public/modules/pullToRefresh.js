// Pull-to-refresh must not compete with horizontal gestures or editor interactions.
export function initPullToRefresh() {
    const indicator=document.getElementById('pull-refresh-indicator');
    if(!indicator)return;
    const arrow=indicator.querySelector('.pull-arrow'),text=indicator.querySelector('.pull-text');
    let gesture=null, refreshing=false;
    const threshold=80;
    const atTop=()=>window.scrollY<=0;
    const blocked=()=>document.body.classList.contains('stage-active')||document.body.classList.contains('dialog-open')||!!document.querySelector('dialog[open]');
    function reset(){
        gesture=null;indicator.classList.remove('visible','refreshing');indicator.style.transform='translateY(-100%)';
        text.textContent='Потяните для обновления';arrow.style.transform='rotate(0deg)';
    }
    const refresh=()=>{
        const active=document.querySelector('.screen.active')?.id;
        return ({'screen-calendar':window.loadCalendar3,'screen-home':window.loadHome,'screen-songs':window.loadSongs,'screen-setlists':window.loadSetlistsTemplates,'screen-concerts':window.loadConcerts,'screen-content':window.renderCalendar,'screen-ideas':window.loadIdeas})[active];
    };
    document.addEventListener('touchstart',e=>{
        if(refreshing)return;
        reset();
        if(blocked()||!atTop()||e.touches.length!==1||e.target.closest('button,a,input,select,textarea,summary,[contenteditable],.filter-chips,.zone-tabs,.idea-modes,.ideas-board,.repertoire-card,.setlist-card'))return;
        gesture={x:e.touches[0].clientX,y:e.touches[0].clientY,dy:0};
    },{passive:true});
    document.addEventListener('touchmove',e=>{
        if(!gesture||refreshing)return;
        if(e.touches.length!==1||blocked()||!atTop()){reset();return;}
        const dx=e.touches[0].clientX-gesture.x,dy=e.touches[0].clientY-gesture.y;
        if(dy<-10||Math.abs(dx)>Math.max(12,Math.abs(dy))){reset();return;}
        gesture.dy=dy;
        const progress=Math.max(0,Math.min(dy/threshold,1));
        indicator.classList.toggle('visible',progress>0);
        indicator.style.transform='translateY('+(-100+progress*100)+'%)';
        text.textContent=progress===1?'Отпустите для обновления':'Потяните для обновления';
        arrow.style.transform=progress===1?'rotate(180deg)':'rotate(0deg)';
    },{passive:true});
    document.addEventListener('touchcancel',()=>{if(!refreshing)reset();},{passive:true});
    document.addEventListener('touchend',()=>{
        if(!gesture||refreshing)return;
        const should=gesture.dy>=threshold&&atTop()&&!blocked();
        reset();
        if(!should)return;
        if(!navigator.onLine){text.textContent='Нет подключения';indicator.classList.add('visible');indicator.style.transform='translateY(0)';setTimeout(()=>{if(!refreshing&&!gesture)reset();},1500);return;}
        const fn=refresh();
        if(!fn)return;
        refreshing=true;indicator.classList.add('refreshing');indicator.style.transform='translateY(0)';text.textContent='Обновление…';
        // All screen loaders return their actual request/promise.
        Promise.resolve().then(()=>fn()).catch(()=>{}).finally(()=>{refreshing=false;reset();});
    },{passive:true});
}
