let invoiceBusy=false,invoiceProgress='Ожидание индекса отправленных писем',invoiceProgressNode=null;
const $=id=>document.getElementById(id);let cfg={},folder='INBOX',rows=[],selected=null,files=[],reply=null,origin=null,rev=0,folders=[],store={rows:{},bodies:{},indexRows:{}},timer,busy=false;const status=t=>{let e=$('statusText');if(e)e.textContent=t};async function call(n,...a){let r=await window.api.call(n,...a);if(r.error)throw Error(r.error);return r.data}async function run(fn){try{await fn()}catch(e){status('Ошибка: '+e.message);toast(e.message,true)}}function el(tag,text,cls){let e=document.createElement(tag);e.textContent=text||'';if(cls)e.className=cls;return e}function theme(){document.documentElement.style.zoom=String(Math.max(.8,Math.min(1.5,Number(cfg.uiScale||100)/100)));document.documentElement.dataset.theme=cfg.theme==='dark'||((!cfg.theme||cfg.theme==='system')&&matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light'}matchMedia('(prefers-color-scheme: dark)').addEventListener('change',theme);const key=(f,u)=>JSON.stringify([f,u]);const body=(f,u)=>store.bodies?.[key(f,u)];const cacheGroups=['rows','bodies','indexRows'];let rawBodies={};function evictBody(k){delete rawBodies[k]}let dirty=new Map(),savedMeta=new Map(),saveQueue=Promise.resolve(),cacheReady=false;function trackStore(data){data=data||{};for(const g of cacheGroups){if(g==='bodies')rawBodies=data[g]||{};data[g]=new Proxy(g==='bodies'?rawBodies:data[g]||{},{set(o,k,v){o[k]=v;dirty.set(JSON.stringify([g,k]),[g,k,v,false]);return true},deleteProperty(o,k){delete o[k];dirty.set(JSON.stringify([g,k]),[g,k,null,true]);return true}})}for(const [k,v] of Object.entries(data))if(!cacheGroups.includes(k))savedMeta.set(k,JSON.stringify(v));return data}async function initCache(){if(cacheReady)return;try{store=trackStore(await call('cacheGet'));cacheReady=true;}catch(e){if(!cfg.mailOnly)throw e;store=trackStore({});toast('Кэш Mail.ru недоступен: '+e.message+'. Работа без сохранения кэша.',true);}store.invoices??={};if(store.crmEngineVersion!==3){store.crmEngineVersion=3}for(let [k,m] of Object.entries(store.localSent||{}))if(new Date(m.date).getTime()<Date.now()-30*86400000)delete store.localSent[k];}function persistNow(onlyDraft=false){if(!cacheReady)return Promise.resolve();let changes=onlyDraft?[]:[...dirty.values()];if(!onlyDraft)dirty.clear();let keys=onlyDraft?['draft']:[...new Set([...Object.keys(store),...savedMeta.keys()])].filter(k=>!cacheGroups.includes(k));for(const k of keys){let v=JSON.stringify(store[k]);if(v!==savedMeta.get(k)){changes.push([null,k,v===undefined?null:JSON.parse(v),v===undefined]);if(v===undefined)savedMeta.delete(k);else savedMeta.set(k,v)}}if(!changes.length)return saveQueue;let task=saveQueue.catch(()=>{}).then(()=>call('cachePut',changes));saveQueue=task.catch(e=>{for(const c of changes){if(c[0]){let id=JSON.stringify(c.slice(0,2));if(!dirty.has(id))dirty.set(id,c)}else savedMeta.delete(c[1])}throw e});return saveQueue.then(()=>{let keys=Object.keys(store.bodies);for(let k of keys.slice(0,Math.max(0,keys.length-8)))if(!dirty.has(JSON.stringify(['bodies',k])))evictBody(k)})}function composing(){return $('compose').open}const yieldUI=()=>new Promise(r=>setTimeout(r,0));function excluded(f){return (cfg.excluded||'').split('\n').map(x=>x.trim()).filter(Boolean).some(x=>f===x||f.endsWith('/'+x))}function region(p){let t=(p?.text||'').toLowerCase();return (cfg.regions||'').split('\n').map(x=>x.trim()).filter(Boolean).find(x=>t.includes(x.toLowerCase()))}let replyIds=new Set();
function applyRegionManagers(c){let out={};for(let line of String(c&&c.regionManagers||'').split('\n')){let m=line.split(':');if(m.length<2)continue;let name=m[0].trim(),codes=m[1].split(/[,;\s]+/).map(x=>x.trim()).filter(Boolean);if(name&&codes.length)out[name]=codes.join(' ')}globalThis.regionManagersOverride=Object.keys(out).length?out:null}function normRegion(x){return String(x||'').toLowerCase().replace(/ё/g,'е').replace(/^(респ(?:ублика)?|г|обл|край)\.?\s+/,'').replace(/\s+(республика|область|край|ао)$/,'').replace(/\s+/g,' ').trim()}
function rgCodeFromToken(tok){tok=String(tok||'').trim();if(!tok)return '';if(/^\d+$/.test(tok))return regionAliases[tok]||tok;const n=normRegion(tok);const found=Object.keys(regionNames).find(k=>normRegion(regionNames[k])===n);return found||regionAliases[tok]||''}
function rgNamesFromCodes(codes){return String(codes||'').split(/[\s,;]+/).map(c=>c.trim()).filter(Boolean).map(c=>regionNames[c]||c)}
function renderRegionManagersGrid(){
  const grid=document.getElementById('regionManagersGrid');if(!grid)return;
  const hidden=document.getElementById('regionManagersValue');
  const base=globalThis.managerRegions||{};
  const cfgMap={};for(const line of String(cfg.regionManagers||'').split('\n')){const m=line.split(':');if(m.length<2)continue;cfgMap[m[0].trim()]=m.slice(1).join(':').trim();}
  const cols=[['Света и Лиля','Света и Лиля'],['Мои (Александр)','Александр'],['Олеся','Олеся'],['Общие (прочие)','Общий регион']];
  grid.replaceChildren();const areas=[];
  for(const [label,key] of cols){
    const cell=el('div','','regionCol');
    cell.append(el('div',label,'regionColTitle'));
    const ta=el('textarea');ta.rows=9;ta.placeholder='названия регионов (по строке или через запятую)';
    const codes=(cfgMap[key]!==undefined?cfgMap[key]:(base[key]||''));
    ta.value=rgNamesFromCodes(codes).join('\n');ta.dataset.key=key;ta.addEventListener('input',compose);
    const count=el('small','','regionCount');
    cell.append(ta,count);areas.push({ta,count});grid.append(cell);
  }
  function compose(){const lines=[];for(const a of areas){const toks=a.ta.value.split(/[\n,;]+/).map(t=>t.trim()).filter(Boolean);const codes=[],unknown=[];for(const t of toks){const c=rgCodeFromToken(t);if(c)codes.push(c);else unknown.push(t)}const uniq=[...new Set(codes)].sort();a.count.textContent=uniq.length?('регионов: '+uniq.length+(unknown.length?(' · не распознано: '+unknown.length):'')):'';if(uniq.length)lines.push(a.ta.dataset.key+': '+uniq.join(' '))}if(hidden)hidden.value=lines.join('\n')}
  compose();
}
function idNorm(v){return String(v||'').trim().replace(/^<|>$/g,'')}function rebuildReplies(){let next=new Set(Object.keys(store.localReplies||{}));for(let f of folders.filter(x=>isSent(x.path))){for(let m of [...(store.indexRows?.[f.path]||[]),...(store.rows?.[f.path]||[])]){let p=body(f.path,m.uid);let id=idNorm(m.inReplyTo||(p?.messageId===m.messageId?p.inReplyTo:''));if(id)next.add(id)}}replyIds=next}function render(){if(searchActive||composing())return;globalThis.__cliIdx=buildClientIndex();let q=$('search').value.toLowerCase();$('messages').replaceChildren();for(let m of rows.filter(m=>(m.subject+' '+m.from+' '+m.address+' '+(body(folder,m.uid)?.text||'')).toLowerCase().includes(q))){let d=el('div','','message'+(!m.seen?' unseen':'')+(selected===m.uid?' active':''));let date=new Date(m.date);d.append(el('small',m.date?(date.toDateString()===new Date().toDateString()?date.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):date.toLocaleDateString('ru-RU')):''),el('strong',isSent(folder)?(m.to||[]).join(', ')||'Без получателя':m.from),el('div',m.subject));if(isSent(folder))d.append(el('div','От: '+m.from,'preview'));let p=m.previewData||(store.previewScanned?.[key(folder,m.uid)]?.id===(m.messageId||key(folder,m.uid))?store.previewScanned[key(folder,m.uid)].data:null)||body(folder,m.uid);let t=p?.text||'';d.append(el('div',t.trim().slice(0,100)||'Предпросмотр ожидает загрузки','preview stablePreview'));if(p?.attachments?.length)d.append(mailMark('clip',String(p.attachments.length)));let hint=cfg.highlight&&crmEligible(folder)?mailRegion(m,p):null;if(hint){if(hint.own)d.classList.add('ownClient');d.append(el('div',hint.label,hint.own?'hint':'preview'));}else if(cfg.highlight&&crmEligible(folder))d.title='Клиент не определён — откройте письмо и в меню ✧ выберите «Определить клиента».';decorateMessage(d,m,folder);let marks=[...d.querySelectorAll(':scope > .mailMark')];if(marks.length){let line=d.querySelector(':scope > div');line.classList.add('mailSubject');let group=el('span','','mailInlineMarks');group.append(...marks);line.append(group)}d.dataset.uid=String(m.uid);d.onclick=()=>run(()=>read(m));$('messages').append(d)}}async function refresh(forceFull=false){if(busy||composing())return;busy=true;let f=folder;status('Обновление…');try{store.uidCursor??={};let cursor=forceFull?0:(store.uidCursor[f]||0);let data=await call('messages',f,false,cursor);enqueueRows(f,data);let merged;if(!cursor){merged=data}else{let map=new Map();for(let m of data.concat(store.rows[f]||[]))if(!map.has(m.uid))map.set(m.uid,m);merged=[...map.values()].sort((a,b)=>new Date(b.date)-new Date(a.date))}store.rows[f]=merged;store.indexRows[f]=merged;if(merged.length)store.uidCursor[f]=Math.max(cursor,...merged.map(m=>m.uid));if(isSent(f)){rebuildReplies();reconcileOwners();}applyPending(f,merged);if(folder===f){rows=merged;render();status('Писем: '+rows.length+' · '+new Date().toLocaleTimeString('ru-RU'))}await persist();scheduleWork()}finally{busy=false}}async function load(f){switchWorkspace('Почта');searchActive=false;searchSeq++;$('search').value='';document.querySelector('.history')?.remove();document.body.classList.remove('historyOpen');folder=f;localStorage.setItem('folder-'+accountId,f);selected=null;rev++;rows=store.rows?.[f]||[];$('reader').replaceChildren(el('div','Выберите письмо','empty'));$('folderTitle').textContent=folderName(f);render();for(let b of $('folders').querySelectorAll('button[data-path]'))b.classList.toggle('active',b.dataset.path===f);if(busy){status('Синхронизация занята; обновите папку');return}await refresh(true)}async function connect(){clearInterval(timer);if(!cacheReady)await initCache();folders=await call('folders');$('folders').replaceChildren();renderFolders();updateUnreadTotal();rebuildReplies();reconcileOwners();for(let sf of folders.filter(x=>isSent(x.path))){try{let list=await call('messages',sf.path);enqueueRows(sf.path,list);store.indexRows[sf.path]=list;store.rows[sf.path]=list}catch(e){status(e.message)}}rebuildReplies();reconcileOwners();await persist();await load(folders.some(x=>x.path===localStorage.getItem('folder-'+accountId))?localStorage.getItem('folder-'+accountId):'INBOX');seedQueue();scheduleWork();if(Number(cfg.interval)>0)timer=setInterval(()=>{syncStep().catch(e=>status(e.message))},Math.max(60,Number(cfg.interval))*1000)}function target(){let f=folders.find(x=>x.path===cfg.doneFolder)||folders.find(x=>x.name===cfg.doneFolder);if(!f)throw Error('Папка завершения не найдена');return f.path}async function move(o,t){await call('move',o.folder,o.uid,t);delete store.bodies[key(o.folder,o.uid)];if(store.rows[o.folder])store.rows[o.folder]=store.rows[o.folder].filter(x=>x.uid!==o.uid);await persist();if(store.indexRows?.[o.folder])store.indexRows[o.folder]=store.indexRows[o.folder].filter(x=>x.uid!==o.uid);if(folder===o.folder){rows=store.rows[folder]||rows.filter(x=>x.uid!==o.uid);selected=null;rev++;$('reader').replaceChildren(el('div','Письмо перемещено','empty'));render()}}function action(label,fn){let b=el('button',label);b.onclick=()=>run(fn);return b}function showHtml(a,p){if(!p.html){let parts=splitQuote(p.text);a.append(el('div',parts[0],'body'));if(parts[1]){let d=el('details','','quote');d.append(el('summary','Предыдущая переписка'),el('div',parts[1],'body'));a.append(d)}return}let doc=new DOMParser().parseFromString(p.html,'text/html');let allowed=new Set('P DIV SPAN BR TABLE TBODY THEAD TFOOT TR TD TH B STRONG I EM U UL OL LI BLOCKQUOTE PRE H1 H2 H3 H4 HR A'.split(' '));function clean(node){if(node.nodeType===3)return document.createTextNode(node.textContent);if(node.nodeType!==1||['SCRIPT','STYLE','IFRAME','OBJECT','IMG','SVG','FORM'].includes(node.tagName))return document.createDocumentFragment();let out=document.createElement(allowed.has(node.tagName)?node.tagName:'span');if(['TD','TH'].includes(node.tagName))for(let k of ['colspan','rowspan']){let n=Number(node.getAttribute(k));if(Number.isInteger(n)&&n>1&&n<=100)out.setAttribute(k,String(n))}if(node.tagName==='TABLE'&&(Number(node.getAttribute('border'))>0||node.querySelector('th')))out.classList.add('dataTable');for(let c of node.childNodes)out.append(clean(c));return out}let d=el('div','','body htmlbody');for(let c of doc.body.childNodes)d.append(clean(c));for(let q of [...d.querySelectorAll('blockquote')]){if(q.parentElement.closest('blockquote'))continue;let details=el('details','','quote');details.append(el('summary','Цитата предыдущего письма'));q.replaceWith(details);details.append(q)}a.append(d)}async function read(m,f=folder){if(f===folder){selected=m.uid;for(const d of $('messages').children)d.classList.toggle('active',d.dataset.uid===String(m.uid))}let token=++rev;status('Чтение…');let p=body(f,m.uid);if(!p)p=await call('cachedBody',key(f,m.uid));if(!p||(m.messageId&&p.messageId!==m.messageId))p=await call('read',f,m.uid);if(token!==rev)return;if(!m.seen)optimisticFlag(f,m,'\\Seen',true).catch(e=>status(e.message));if(body(f,m.uid)!==p)store.bodies[key(f,m.uid)]=p;savePreview(f,m,p);persist().catch(e=>status(e.message));let a=$('reader');a.replaceChildren(el('h2',p.subject||m.subject));let bubble=el('section','','bubble '+(isSent(f)?'outgoing':''));let meta=el('div','','mailmeta');meta.append(el('strong',p.from||m.from),el('small',new Date(m.date).toLocaleString('ru-RU')),el('div','Кому: '+(p.to||m.to?.join(', ')||'')+(p.cc?' · Копия: '+p.cc:''),'preview'));bubble.append(meta);let actions=el('div','','mailTools');let extra=el('details','','toolMenu');let moreSummary=el('summary','···');moreSummary.title='Другие действия';moreSummary.setAttribute('aria-label','Другие действия');extra.append(moreSummary);let menu=el('div','','toolDropdown');extra.append(menu);let o={folder:f,uid:m.uid};for(let [label,mode] of [['Ответить','reply'],['Ответить всем','all'],['Переслать','forward']])(mode==='reply'?actions:menu).append(action(label,()=>{let own=(cfg.email||cfg.user||'').toLowerCase();let recipients=[...new Set([p.reply,...(p.toAddresses||[]),...(p.ccAddresses||[])].filter(x=>x&&x.toLowerCase()!==own))];return compose({source:o,to:mode==='forward'?'':mode==='all'?recipients.join(', '):p.reply,subject:mode==='forward'?'Fwd: '+m.subject.replace(/^(?:Fwd:\s*)+/i,''):'Re: '+m.subject.replace(/^(?:Re:\s*)+/i,''),text:'\n\n'+(cfg.signature||''),quote:p.text,quoteHtml:p.html,mode,refs:p.references,reply:mode==='forward'?null:p.messageId,origin:mode==='forward'||isSent(f)?null:o})}));if(!cfg.mailOnly&&!isSent(f))actions.append(action('Завершить',async()=>{if(confirm('Переместить письмо в «Завершено»?'))await move(o,target())}));let sel=el('select');sel.append(new Option('Переместить…',''));for(let x of folders)if(x.path!==f)sel.append(new Option(x.name,x.path));sel.onchange=()=>run(async()=>{if(sel.value&&confirm('Переместить письмо?'))await move(o,sel.value)});menu.append(sel,action('Переместить в другой аккаунт…',()=>chooseTransfer({...o,messageId:m.messageId},false)),action('Копировать в другой аккаунт…',()=>chooseTransfer({...o,messageId:m.messageId},true)));actions.append(extra);let spacer=el('span','','toolSpacer');actions.append(spacer);let address=isSent(f)?m.to?.[0]:m.address;if(!cfg.mailOnly)actions.append(iconAction('client','Клиент',()=>clientContext(address,p)),iconAction('history','История',()=>history(a,address)));let ai=el('details','','toolMenu');let aiSummary=el('summary','✧');aiSummary.title='AI-анализ';aiSummary.setAttribute('aria-label','AI-анализ');let aiMenu=el('div','','toolDropdown');aiMenu.append(action('Eco',()=>analyze(m,p,f,false)),action('Pro',()=>analyze(m,p,f,true)),action('Определить клиента',()=>run(()=>classifyContactNow(m,p))));ai.append(aiSummary,aiMenu);if(!cfg.mailOnly)actions.append(ai);for(let b of actions.querySelectorAll(':scope > button')){if(b.textContent==='Ответить')decorateIcon(b,'reply','Ответить');if(b.textContent==='Завершить')decorateIcon(b,'done','Завершить')}a.prepend(actions);a.append(bubble);renderAttachmentList(bubble,p.attachments,o);showHtml(bubble,p);enqueueRows(f,[m]);scheduleWork();persist().catch(e=>status(e.message));status(m.seen?'Письмо прочитано':'Письмо открыто · статус не обновлен')}async function history(a,address){if(!address)throw Error('Адрес клиента не найден');let old=document.querySelector('.history');if(old){let same=old.dataset.address===address;old.remove();document.body.classList.remove('historyOpen');if(same)return;}let d=el('section','','history');d.dataset.address=address;d.append(el('h3','История по адресу '+address));d.append(action('✕',()=>{d.remove();document.body.classList.remove('historyOpen')}));document.body.append(d);document.body.classList.add('historyOpen');let matches=[];for(let f of folders.filter(x=>!excluded(x.path))){let rr=store.indexRows[f.path]||store.rows[f.path]||[];for(let m of rr)if(m.address.toLowerCase()===address.toLowerCase()||[...(m.to||[]),...(m.cc||[]),...(m.bcc||[])].some(x=>x.toLowerCase()===address.toLowerCase()))matches.push({...m,folder:f.path})}for(let m of Object.values(store.localSent||{}))if([...(m.to||[]),...(m.cc||[]),...(m.bcc||[])].some(x=>x.toLowerCase()===address.toLowerCase())&&!matches.some(x=>idNorm(x.messageId)===idNorm(m.messageId)))matches.push(m);{let byId=new Map();let adj=new Map();for(let f of folders.filter(x=>!excluded(x.path))){for(let m of (store.indexRows[f.path]||store.rows[f.path]||[])){let id=idNorm(m.messageId);if(id)byId.set(id,{...m,folder:f.path});let pid=idNorm(m.inReplyTo);if(pid){if(!adj.has(pid))adj.set(pid,[]);adj.get(pid).push(id)}}}let seed=new Set();for(let m of matches){let id=idNorm(m.messageId);if(id){seed.add(id);let p=body(m.folder,m.uid);if(p)for(let r of (p.references||[]))seed.add(idNorm(r))}}let seenIds=new Set(),queue=[...seed];while(queue.length){let id=queue.pop();if(!id||seenIds.has(id))continue;seenIds.add(id);for(let k of adj.get(id)||[])queue.push(k);let node=byId.get(id);if(node){if(node.inReplyTo)queue.push(idNorm(node.inReplyTo));let p=body(node.folder,node.uid);if(p)for(let r of (p.references||[]))queue.push(idNorm(r))}}for(let [id,node] of byId)if(seenIds.has(id)&&!matches.some(x=>x.folder===node.folder&&x.uid===node.uid))matches.push(node)}matches.sort((a,b)=>new Date(b.date)-new Date(a.date));let day='';for(let m of matches){let date=new Date(m.date), label=date.toLocaleDateString('ru-RU');if(label!==day){d.append(el('div',label,'historyDay'));day=label}let out=m.local||isSent(m.folder)||m.address.toLowerCase()===(cfg.email||cfg.user||'').toLowerCase();let b=action('',async()=>{d.querySelectorAll('.historyCard').forEach(x=>x.classList.remove('active'));b.classList.add('active');if(m.local){$('reader').replaceChildren(el('h2',m.subject),el('div',m.text,'body'));}else await read(m,m.folder)});b.className='historyCard '+(out?'historyOut':'historyIn');b.append(el('small',(out?'↗ Исходящее':'↙ Входящее')+' · '+date.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})),el('strong',m.from),el('div',m.subject),el('small',folderName(m.folder)));d.append(b)}if(!matches.length)d.append(el('p','Совпадений нет'));{let hasOut=matches.some(m=>m.local||isSent(m.folder));let needAnswer=matches.some(m=>m.answered);if(needAnswer&&!hasOut)d.append(el('p','Письмо помечено как отвеченное, но ответ не найден в этом профиле (возможно, отправлен из другого аккаунта).','preview'))}}let composeSource=null,composeMeta={};function compose(m={}){if($('compose').open){$('rich').focus();return}composeSource=m.source||m.origin||null;renderOriginal();let f=$('composeForm');f.elements.to.value=m.to||'';f.elements.subject.value=m.subject||'';f.elements.text.value=m.text??'\n\n'+(cfg.signature||'');$('rich').replaceChildren(...f.elements.text.value.split('\n').flatMap((line,i)=>i?[document.createElement('br'),document.createTextNode(line)]:[document.createTextNode(line)]));if(m.html)$('rich').innerHTML=m.html;f.elements.cc.value=m.cc||'';f.elements.bcc.value=m.bcc||'';composeMeta={quote:m.quote||'',quoteHtml:m.quoteHtml||'',mode:m.mode||'',refs:m.refs||[]};$('quoteBox').hidden=!composeMeta.quote;$('quoteBox').open=false;$('includeQuote').checked=m.includeQuote!==false;$('quotePreview').textContent=composeMeta.quote;files=m.files||[];reply=m.reply||null;origin=m.origin||null;$('identity').textContent='От: '+cfg.senderName+' <'+cfg.email+'>';$('sendDone').hidden=!origin||cfg.mailOnly;$('sendMenu').hidden=!origin||cfg.mailOnly;closeMenus();attached();$('compose').show();$('rich').focus();let r=document.createRange();r.selectNodeContents($('rich'));r.collapse(true);getSelection().removeAllRanges();getSelection().addRange(r)}function attached(){ $('inspect').hidden=!files.some(x=>/\.pdf$/i.test(x));$('inspection').replaceChildren();$('attached').replaceChildren();files.forEach((x,i)=>$('attached').append(action(x.split(/[\\/]/).pop()+' ×',()=>{files.splice(i,1);attached()})))}function draft(){let f=$('composeForm').elements;return {to:f.to.value,subject:f.subject.value,text:$('rich').innerText,html:$('rich').innerHTML,cc:f.cc.value,bcc:f.bcc.value,...composeMeta,includeQuote:$('includeQuote').checked,files,reply,origin,source:composeSource}}$('new').onclick=()=>compose();$('restore').onclick=()=>store.draft?compose(store.draft):status('Нет локального черновика');$('draft').onclick=()=>run(async()=>{store.draft=draft();await persist();$('compose').close()});$('cancel').onclick=()=>{store.draft=draft();persist().catch(e=>status(e.message));$('compose').close()};$('attach').onclick=()=>run(async()=>{files.push(...await call('pick'));attached();await inspectFiles()});$('composeForm').onsubmit=e=>{e.preventDefault();let done=e.submitter?.id==='sendDone';closeMenus();if(done&&!origin)return;if($('send').disabled)return;run(async()=>{let t=done?target():null;$('send').disabled=$('sendDone').disabled=$('cancel').disabled=true;try{let checked=await inspectFiles();let m=draft();store.draft=m;await persist();let r=await call('send',m);store.localSent??={};let addresses=v=>String(v||'').match(/[\w.+-]+@[\w.-]+\.[\w-]+/g)||[];store.localSent[r.messageId]={local:true,messageId:r.messageId,folder:folders.find(x=>isSent(x.path))?.path||'Sent',from:cfg.senderName,address:cfg.email||cfg.user,to:addresses(m.to),cc:addresses(m.cc),bcc:addresses(m.bcc),subject:m.subject,text:m.text,date:new Date().toISOString()};persist().catch(e=>status(e.message));if(reply&&origin&&composeMeta.mode!=='forward'){store.localReplies??={};store.localReplies[idNorm(reply)]=true;replyIds.add(idNorm(reply))}$('compose').close();render();toast(r.status);if(origin&&(reply||composeMeta.mode==='forward'))try{await call('flag',origin.folder,origin.uid,composeMeta.mode==='forward'?'$Forwarded':'\\Answered',true)}catch(e){r.status+=' · Не удалось отметить ответ: '+e.message}if(!cfg.mailOnly)registerInvoices(checked,{...m,from:cfg.senderName},r.messageId);delete store.draft;let warning='';try{await call('archiveSent',r.messageId);let sf=folders.find(x=>isSent(x.path));if(sf){let list=await call('messages',sf.path);enqueueRows(sf.path,list);store.rows[sf.path]=list;store.indexRows[sf.path]=list;rebuildReplies()}}catch(e){warning=' · Копия в отправленных не сохранена: '+e.message}try{if(done)await move(origin,t);await persist()}catch(e){warning='\nПисьмо отправлено, но завершение или сохранение не удалось: '+e.message+' Не отправляйте повторно.'}status(r.status+warning);if(warning||r.status!=='Отправлено')toast(r.status+warning,true)}finally{$('send').disabled=$('sendDone').disabled=$('cancel').disabled=false}})};$('search').oninput=render;$('refresh').onclick=()=>run(()=>refresh(true));$('config').onclick=()=>{let f=$('settingsForm');f.elements.password.value='';f.elements.password.required=!!cfg.credentialsError;f.elements.password.placeholder=cfg.credentialsError?'Введите пароль приложения заново':'Оставьте пустым, чтобы сохранить прежний';f.elements.aiKey.value='';f.elements.dadataToken.value='';for(let [k,v] of Object.entries(cfg)){let x=f.elements[k];if(x){if(x.type==='checkbox')x.checked=v;else x.value=v}}$('settings').showModal();showTab(0);renderRegionManagersGrid()};$('closeSettings').onclick=()=>$('settings').close();$('settingsForm').onsubmit=e=>{e.preventDefault();run(async()=>{let s=Object.fromEntries(new FormData(e.target));for(let k of ['itls','stls','highlight','dadataEnabled','aiClassify','shipEnabled'])s[k]=e.target.elements[k].checked;if(!s.itls)throw Error('Требуется IMAP TLS');if(cfg.user&&(s.user!==cfg.user||s.imap!==cfg.imap))throw Error('Для смены почтового аккаунта требуется отдельный профиль. Данные сохранены.');if(!cfg.mailOnly)await call('aiKey',s.aiKey);delete s.aiKey;await call('save',s);cfg=await call('settings');applyRegionManagers(cfg);theme();$('settings').close();await connect()})};run(async()=>{cfg=await call('settings');applyRegionManagers(cfg);if(cfg.mailOnly)document.body.classList.add('mailOnly');await initCache();updateDue();theme();if(store.cacheRecovery){delete store.cacheRecovery;toast('Старый кэш Mail.ru не расшифрован и сохранен отдельно. Почта будет загружена заново.',true)}if(cfg.credentialsError){$('config').click();toast('Введите пароль приложения заново: сохраненный пароль недоступен.',true)}else if(cfg.imap&&cfg.user){rows=store.rows.INBOX||[];render();await connect();document.getElementById('invoices').click()}else $('config').click()});

// Счётчики непрочитанного (0.6.6): локальная корректировка + итог по аккаунту.
function updateUnreadTotal(){let u=folders.reduce((a,f)=>a+(f.count||0),0);let ft=$('statusUnread');if(ft)ft.textContent=u?('Непрочитано: '+u):'';}
function bumpFolderCount(path,delta){let f0=folders.find(x=>x.path===path);if(!f0)return;f0.count=Math.max(0,(f0.count||0)+delta);updateUnreadTotal();renderFolders();}
// Навигация с возвратом (0.6.6): из письма в клиенты/карточку и обратно к тому же письму.
let navReturn=null;
async function backToMail(){const r=navReturn;if(!r)return;navReturn=null;switchWorkspace('Почта');await load(r.folder||folder);const m=(store.rows[r.folder]||[]).find(x=>x.uid===r.uid);if(m){selected=m.uid;await read(m);}}
// Оплаты: импорт отчёта ДС → сопоставление с моими счетами → «Оплачен».
function normNum(s){const m=String(s||'').match(/(?:УТ|UT)[ ]?[-]?[ ]?([0-9]{1,6})/i);return m?('УТ-'+Number(m[1])):String(s||'').trim().toUpperCase();}
function renderPayments(d){
  d.append(el('p','Загрузите отчёт о поступлениях (.xlsx/.xls или .pdf). Найденные ваши счета отмечаются «Оплачен» и уходят в отгрузку.','preview'));
  const toolbar=el('div','','clientToolbar');
  const loadBtn=el('button','Загрузить отчёт');loadBtn.type='button';
  const mineLabel=el('label');const mine=el('input');mine.type='checkbox';mine.checked=true;mineLabel.append(mine,document.createTextNode(' только мои счета'));
  toolbar.append(loadBtn,mineLabel);
  const host=el('div','','clientPanel');const list=el('div');const historyHost=el('div');host.append(list,historyHost);d.append(toolbar,host);
  let parsed=[];let lastFile='';
  const money=n=>Number(n||0).toLocaleString('ru-RU')+' ₽';
  const render=()=>{
    list.replaceChildren();
    if(!parsed.length){list.append(el('p','Нет данных. Нажмите «Загрузить отчёт».'));drawHistory();return}
    const invs=Object.values(store.invoices||{});
    const rows=[];let toShip=0;
    for(const p of parsed){
      let inv=null;
      for(const no of p.invoices||[]){const cand=invs.find(i=>invMatch(i.number,no));if(cand){inv=cand;break}}
      const mineOk=!!inv;const orgOk=inv?nameMatch(inv.buyer,p.contractor):false;
      const amtKnown=(p.amount&&Number(p.amount)>0)?true:false;const same=inv?(amtKnown?(Math.abs(Number(p.amount||0)-Number(inv.sum||0))<0.01):null):false;
      const already=!!inv&&inv.state!=='Ожидает оплаты'&&inv.state!=='Отложен';
      if(mine.checked&&!mineOk)continue;
      if(mineOk&&!already)toShip++;
      rows.push({p:p,inv:inv,same:same,already:already,orgOk:orgOk,amtKnown:(p.amount&&Number(p.amount)>0)?true:false,confident:(!!(inv&&(p.amount&&Number(p.amount)>0)&&same===true&&orgOk))});
    }
    list.append(el('p','Оплат в отчёте: '+parsed.length+' · ваших к отгрузке: '+toShip,'preview'));
    const table=el('table','','clientInvoiceTable');
    const head=el('tr');for(const t of ['Дата','Сумма','Контрагент','Счёт (назначение)','Статус','Менеджер'])head.append(el('th',t));table.append(head);
    for(const row of rows){
      const p=row.p,inv=row.inv;
      const st=(inv===null)?'не найден':(row.already?'оплачен ранее':(row.confident?'совпало':'оплачено (не точно)'));
      const tr=el('tr');
      tr.append(el('td',p.bankDate||''),el('td',row.amtKnown?money(p.amount):(inv?("≈ "+money(inv.sum)):"—")),el('td',p.contractor||''),el('td',(p.invoices||[]).join(', ')+(inv?(' · '+inv.number):'')),el('td',st),el('td',inv?ownerOf(inv):''));
      table.append(tr);
    }
    list.append(table);
    const incLabel=el('label');const incU=el('input');incU.type='checkbox';incU.checked=true;incLabel.append(incU,document.createTextNode(' включая «не точно»'));list.append(incLabel);const apply=el('button','Применить: отметить оплаченные');apply.type='button';apply.id='applyPay';
    apply.onclick=()=>run(async()=>{
      let n=0,skipped=0;
      for(const p of parsed){
        let inv=null;for(const no of p.invoices||[]){const cand=invs.find(i=>invMatch(i.number,no));if(cand){inv=cand;break}}
        if(inv===null)continue;
        const amtKnown=(p.amount&&Number(p.amount)>0)?true:false;const same=(amtKnown?(Math.abs(Number(p.amount)-Number(inv.sum||0))<0.01):null);const orgOk=nameMatch(inv.buyer,p.contractor);const confident=(amtKnown&&same===true&&orgOk);if(confident===false&&incU.checked===false){skipped++;continue;}
        if(inv.state!=='Ожидает оплаты'){skipped++;continue}
        inv.state='Оплачен';inv.paidAmount=(amtKnown?p.amount:inv.sum);inv.paidDate=p.bankDate||new Date().toISOString().slice(0,10);inv.paymentRef=p.contractor||'';inv.paidUncertain=(confident?false:true);inv.paidApplied=Date.now();store.paymentJournal??=[];store.paymentJournal.push({at:Date.now(),date:p.bankDate||"",amount:p.amount,contractor:p.contractor||"",invoice:inv.number});n++;
      }
      store.paymentsLog??=[];
      store.paymentsLog.unshift({at:Date.now(),file:lastFile,applied:n,total:parsed.length});const cut=Date.now()-370*86400000;if(store.paymentJournal)store.paymentJournal=store.paymentJournal.filter(function(x){return new Date(x.at).getTime()>cut});
      if(store.paymentsLog.length>50)store.paymentsLog.length=50;
      await persist();toast('Оплачено: '+n+(skipped?(' · пропущено (уже оплачены): '+skipped):''));if(typeof invoiceRedraw==='function')invoiceRedraw();render();
    });
    list.append(apply);
    drawHistory();
  };
  const drawHistory=()=>{
    const log=store.paymentsLog||[];
    const box=el('div','','panel');
    box.append(el('h3','История загрузок'));
    if(!log.length)box.append(el('p','Отчёты ещё не загружались.','preview'));
    for(const e of log){
      const row=el('div','','invoiceLine');
      const name=el('span');name.append(el('strong',new Date(e.at).toLocaleString('ru-RU')),el('small',(e.file?e.file+' · ':'')+'строк: '+e.total+' · отмечено оплачено: '+e.applied));
      row.append(name);
      box.append(row);
    }
    const jn=store.paymentJournal||[];if(jn.length){const by={};for(const x of jn){const k=(x.date||"").slice(0,7)||"—";if(by[k]===undefined)by[k]={c:0,s:0};by[k].c++;by[k].s+=Number(x.amount||0);}box.append(el("h3","Журнал оплат по месяцам"));for(const k of Object.keys(by).sort().reverse())box.append(el("div",k+": "+by[k].c+" шт "+Number(by[k].s).toLocaleString("ru-RU")+" ₽"));}const clear=el('button','Очистить историю');clear.type='button';
    clear.onclick=()=>run(async()=>{store.paymentsLog=[];await persist();render()});
    if(log.length)box.append(clear);
    historyHost.replaceChildren(box);
  };
  loadBtn.onclick=()=>run(async()=>{
    const paths=await call('pick');if(!paths||!paths[0])return;
    lastFile=String(paths[0]).split(/[\\/]/).pop();
    status('Разбор отчёта…');
    parsed=await call('paymentsParse',paths[0])||[];
    status('Строк: '+parsed.length);
    const invsAll=Object.values(store.invoices||{});let mc=0;for(const p of parsed){for(const no of p.invoices||[]){if(invsAll.find(i=>invMatch(i.number,no))){mc++;break}}}store.paymentsReports??=[];store.paymentsReports.unshift({at:Date.now(),file:lastFile,count:parsed.length,matched:mc});if(store.paymentsReports.length>30)store.paymentsReports.length=30;await persist();
    render();
    if(cfg.payAutoApply){const ap=document.getElementById('applyPay');if(ap)ap.click()}
  });
  mine.onchange=render;
  render();
}
{const payBtn=document.getElementById('payments');if(payBtn)payBtn.addEventListener('click',()=>run(()=>openPayments()));}
function openPayments(){const d=showBusiness('Оплаты');renderPayments(d)}
// Отгрузка счёта: приложить УПД, опционально отправить письмо клиенту по шаблону (с подтверждением в диалоге).
function openShipDialog(i,redraw){
  const d=el('dialog');d.className='compose-dialog';
  const merge=(t)=>String(t||'').split('{number}').join(i.number||'').split('{date}').join(new Date(i.sent).toLocaleDateString('ru-RU')).split('{sum}').join(Number(i.sum||0).toLocaleString('ru-RU')+' ₽').split('{client}').join(i.buyer||'').split('{sender}').join(cfg.senderName||'');
  const head=el('h2','Отгрузка счёта '+i.number);
  const updRow=el('div','','clientToolbar');
  const upd=el('input');upd.readOnly=true;upd.placeholder='УПД (файл)';upd.value=i.updFile||'';
  const pickUpd=el('button','Выбрать УПД');pickUpd.type='button';
  pickUpd.onclick=()=>run(async()=>{const ps=await call('pick');if(ps&&ps[0])upd.value=ps[0]});
  updRow.append(upd,pickUpd);
  const sendLabel=el('label');const sendChk=el('input');sendChk.type='checkbox';sendChk.checked=!!cfg.shipEnabled;sendLabel.append(sendChk,document.createTextNode(' отправить письмо клиенту'));
  const subjLabel=el('label','Тема');const subj=el('input');subj.value=merge(cfg.shipSubject||'Заказ отгружен');subjLabel.append(subj);
  const bodyLabel=el('label','Текст письма');const body=el('textarea');body.rows=6;body.value=merge(cfg.shipBody||'');bodyLabel.append(body);
  const actions=el('div','','actions');
  const go=el('button','Отгрузить','primary');go.type='button';
  const cancel=el('button','Отмена');cancel.type='button';cancel.onclick=()=>{d.close();d.remove()};
  actions.append(go,cancel);
  go.onclick=()=>run(async()=>{
    go.disabled=true;
    i.state='Отгружен';if(upd.value)i.updFile=upd.value;
    await persist();
    if(typeof redraw==='function')redraw();
    if(typeof updateDue==='function')updateDue();
    let warning='';
    if(sendChk.checked){
      const to=(String(i.to||'').split(/[,; ]+/).find(x=>x.indexOf('@')>0))||'';
      if(!to)warning=' · не найден адрес клиента';
      else{
        try{
          const res=await call('send',{to:to,subject:subj.value,text:body.value,files:upd.value?[upd.value]:[],includeQuote:false});
          toast(res&&res.status?res.status:'Письмо отправлено');
          window.dispatchEvent(new Event('mail-send-complete'));
        }catch(error){warning=' · письмо не отправлено: '+error.message}
      }
    }
    d.close();d.remove();
    toast('Счёт отмечен отгруженным'+warning,!!warning);
  });
  d.append(head,updRow,sendLabel,subjLabel,bodyLabel,actions);
  d.addEventListener('close',()=>d.remove());
  document.body.append(d);d.showModal();
}
// ИИ-выжимка по счёту: собирает переписку клиента и просит ИИ пересказать договорённости.
async function aiInvoiceSummary(i){
  const d=openContext('ИИ-выжимка · счёт '+i.number);
  d.append(el('p','Собираю переписку…'));
  try{
    const address=String((i.to&&i.to[0])||'').toLowerCase();
    const matches=[];
    for(const x of folders.filter(x=>!excluded(x.path))){
      const rr=store.rows[x.path]||await call('messages',x.path);
      for(const t of rr)if((t.address||'').toLowerCase()===address||(t.to||[]).some(a=>String(a).toLowerCase()===address))matches.push({...t,folder:x.path});
    }
    const history=[];
    for(const t of matches.sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,12)){
      const b=body(t.folder,t.uid)||await call('read',t.folder,t.uid);
      history.push({from:t.from,date:t.date,subject:t.subject,text:splitQuote(b.text)[0].slice(0,3000)});
    }
    const current={subject:'Счёт '+i.number+' · '+(i.buyer||''),text:'Задача: кратко перескажи договорённости по этому счёту (сроки, условия доставки, оплата) и что нужно сделать дальше. Сумма '+Number(i.sum||0).toLocaleString('ru-RU')+' ₽.'};
    const result=await call('analyze',{current,history,regions:cfg.regions},false);
    d.querySelectorAll(':scope > p').forEach(x=>x.remove());
    d.append(el('div',result,'body'));
  }catch(error){d.querySelectorAll(':scope > p').forEach(x=>x.remove());d.append(el('p','Ошибка AI: '+error.message))}
}
// Отложить отгрузку до даты: счёт уходит в статус «Отложен», напоминание — в нужный день.
function openSnoozeDialog(i,redraw){
  const d=el('dialog');d.className='compose-dialog';
  const head=el('h2','Отложить отгрузку · счёт '+i.number);
  const dateLabel=el('label','Отгрузить не раньше');const date=el('input');date.type='date';
  const base=i.snoozeUntil?new Date(i.snoozeUntil):new Date(Date.now()+86400000);
  date.value=base.toLocaleDateString('sv-SE');dateLabel.append(date);
  const noteLabel=el('label','Причина / заметка');const note=el('textarea');note.rows=2;note.value=i.snoozeNote||'';noteLabel.append(note);
  const actions=el('div','','actions');
  const go=el('button','Отложить','primary');go.type='button';
  const cancel=el('button','Отмена');cancel.type='button';cancel.onclick=()=>{d.close();d.remove()};
  actions.append(go,cancel);
  go.onclick=()=>run(async()=>{
    const ts=Date.parse(date.value+'T09:00:00');
    if(!ts)throw Error('Укажите дату');
    i.state='Отложен';i.snoozeUntil=ts;i.snoozeNote=note.value.trim();
    await persist();if(typeof redraw==='function')redraw();if(typeof updateDue==='function')updateDue();
    d.close();d.remove();
    toast('Отгрузка отложена до '+new Date(ts).toLocaleDateString('ru-RU'));
  });
  d.append(head,dateLabel,noteLabel,actions);
  d.addEventListener('close',()=>d.remove());
  document.body.append(d);d.showModal();date.focus();
}
// Клиент писал после выставления счёта? (по кэшу строк всех папок)
function clientRepliedSince(i){
  const addr=String((i.to&&i.to[0])||'').toLowerCase();if(!addr)return true;
  for(const f of Object.keys(store.rows||{})){
    for(const m of store.rows[f]||[])if(String(m.address||'').toLowerCase()===addr&&new Date(m.date).getTime()>Number(i.sent))return true;
  }
  return false;
}
function clearClarify(pred){store.pendingClarify=(store.pendingClarify||[]).filter(z=>!pred(z));}
function chooseInn(email,inn){store.clients??={};let c=Object.values(store.clients).find(z=>(z.contacts||[]).includes(email)&&z.needInn)||Object.values(store.clients).find(z=>(z.contacts||[]).includes(email));if(!c)return;let oldKey=Object.keys(store.clients).find(k=>store.clients[k]===c);c.inn=inn;c.needInn=false;delete c.innOptions;if(oldKey&&oldKey.indexOf('x:')===0){if(store.clients[inn]){let ex=store.clients[inn];ex.contacts=[...new Set([...(ex.contacts||[]),...(c.contacts||[])])];ex.contactNames={...(c.contactNames||{}),...(ex.contactNames||{})};if(!ex.contactPerson)ex.contactPerson=c.contactPerson;delete store.clients[oldKey];}else{store.clients[inn]=c;delete store.clients[oldKey];}}clearClarify(z=>z.type==='inn'&&z.email===email);}
function createOrgFromInvoice(email,inn,name){store.clients??={};let c=store.clients[inn]??={inn,name:name||('ИНН '+inn),contacts:[]};if(!(c.contacts||[]).includes(email))(c.contacts??=[]).push(email);clearClarify(z=>z.type==='createOrg'&&z.email===email);}
function completenessLabel(c){const miss=[];if(!c.inn)miss.push('ИНН');if(!c.kpp)miss.push('КПП');if(!c.region)miss.push('Регион');if(!(c.contacts||[]).length)miss.push('Email');if(!c.contactPerson)miss.push('Контактное лицо');return miss.length?'Не хватает: '+miss.join(', '):'Данные заполнены полностью';}
// Стартовый экран «Сегодня»: оплаты → отгрузки → напоминания.
function renderToday(d){
  const now=new Date();
  d.append(el('h2',now.toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long',year:'numeric'})));
  const invs=Object.values(store.invoices||{});
  const mine=i=>ownerOf(i)==='Александр';
  const money=n=>Number(n||0).toLocaleString('ru-RU')+' ₽';
  const remindDays=Number(cfg.remindDays||3);
  const paid=invs.filter(i=>i.state==='Оплачен'&&mine(i)).sort((a,b)=>b.sent-a.sent);
  const unpaid=invs.filter(i=>i.state==='Ожидает оплаты'&&mine(i)&&(Date.now()-Number(i.sent))>remindDays*86400000).sort((a,b)=>a.sent-b.sent);
  const overdue=invs.filter(i=>i.state==='Ожидает оплаты'&&mine(i)&&i.due&&i.due<=Date.now());
  const snoozed=invs.filter(i=>i.state==='Отложен'&&mine(i)).sort((a,b)=>(a.snoozeUntil||0)-(b.snoozeUntil||0));
  const noReplyDays=Number(cfg.noReplyDays||5);
  const noReply=invs.filter(i=>i.state==='Ожидает оплаты'&&mine(i)&&(Date.now()-Number(i.sent))>noReplyDays*86400000&&!clientRepliedSince(i)).sort((a,b)=>a.sent-b.sent);
  const payRow=el('div','','clientToolbar');
  const payBtn=el('button','Загрузить оплаты','primary');payBtn.type='button';
  payBtn.onclick=()=>run(()=>openPayments());
  payRow.append(payBtn);
  d.append(payRow);
  const block=(title,items,makeRow)=>{
    const box=el('div','','panel');
    box.append(el('h3',title+' · '+items.length));
    if(!items.length)box.append(el('p','Нет','preview'));
    const cap=6;for(const i of items.slice(0,cap))box.append(makeRow(i));if(items.length>cap)box.append(el('p','и ещё '+(items.length-cap)+'…','preview'));
    return box;
  };
  d.append(block('К отгрузке (оплачено)',paid,(i)=>{
    const row=el('div','','invoiceLine');
    const name=el('span');name.append(el('strong',i.number),el('small',(i.buyer||'')+' · '+money(i.sum)));
    const go=el('button','Отгрузить');go.type='button';go.onclick=()=>openShipDialog(i,()=>openToday());
    const chat=el('button','Переписка');chat.type='button';chat.onclick=()=>invoiceSearch(i);
    row.append(name,go,chat);return row;
  }));
  d.append(block('Отложенные отгрузки',snoozed,(i)=>{
    const row=el('div','','invoiceLine');
    const due=i.snoozeUntil&&i.snoozeUntil<=Date.now();
    const name=el('span');name.append(el('strong',i.number+(due?' ⏰':'')),el('small',(i.buyer||'')+' · '+money(i.sum)+' · до '+new Date(i.snoozeUntil||Date.now()).toLocaleDateString('ru-RU')+(i.snoozeNote?' · '+i.snoozeNote:'')));
    const go=el('button','Отгрузить');go.type='button';go.onclick=()=>openShipDialog(i,()=>openToday());
    const again=el('button','Изменить дату');again.type='button';again.onclick=()=>openSnoozeDialog(i,()=>openToday());
    row.append(name,go,again);return row;
  }));
  d.append(block('Нет ответа клиента · '+noReplyDays+' дн.',noReply,(i)=>{
    const row=el('div','','invoiceLine');
    const name=el('span');name.append(el('strong',i.number),el('small',(i.buyer||'')+' · '+money(i.sum)+' · выставлен '+new Date(i.sent).toLocaleDateString('ru-RU')));
    const chat=el('button','Переписка');chat.type='button';chat.onclick=()=>invoiceSearch(i);
    const mail=el('button','Написать');mail.type='button';mail.onclick=()=>{navReturn=null;const addr=(i.to&&i.to[0])||'';if(typeof compose==='function')compose({to:addr,subject:'Re: счёт '+i.number});};
    row.append(name,chat,mail);return row;
  }));
  d.append(block('Требует уточнения',store.pendingClarify||[],(z)=>{
    const row=el('div','','invoiceLine');
    const name=el('span');
    if(z.type==='inn'){
      name.append(el('strong','Несколько ИНН · '),el('small',z.email+' · '+(z.options||[]).join(', ')));
      row.append(name);
      for(const inn of z.options||[]){const b=el('button','ИНН '+inn);b.type='button';b.onclick=()=>run(async()=>{chooseInn(z.email,inn);await persist();openToday()});row.append(b)}
    }else{
      name.append(el('strong','Нет организации · '),el('small',z.email+' · счёт '+(z.name||'')+' · ИНН '+(z.inn||'—')));
      row.append(name);
      if(z.inn){const mk=el('button','Создать организацию');mk.type='button';mk.onclick=()=>run(async()=>{createOrgFromInvoice(z.email,z.inn,z.name);await persist();toast('Организация создана, контакт привязан');openToday()});row.append(mk)}
    }
    const skip=el('button','Пропустить');skip.type='button';skip.onclick=()=>run(async()=>{clearClarify(q=>q.email===z.email&&q.type===z.type);await persist();openToday()});row.append(skip);
    return row;
  }));
  const seen=new Set();
  const reminder=[];
  for(const i of snoozed){if(i.snoozeUntil&&i.snoozeUntil<=Date.now()&&!seen.has(i)){seen.add(i);reminder.push(i)}}
  for(const i of overdue){if(!seen.has(i)){seen.add(i);reminder.push(i)}}
  for(const i of unpaid){if(!seen.has(i)){seen.add(i);reminder.push(i)}}
  d.append(block('Напоминания: просрочено / не оплачено',reminder,(i)=>{
    const row=el('div','','invoiceLine');
    const name=el('span');name.append(el('strong',i.number),el('small',(i.buyer||'')+' · '+money(i.sum)+' · выставлен '+new Date(i.sent).toLocaleDateString('ru-RU')));
    const chat=el('button','Переписка');chat.type='button';chat.onclick=()=>invoiceSearch(i);
    row.append(name,chat);return row;
  }));
}
function openToday(){const d=showBusiness('Сегодня');renderToday(d)}
{const tb=document.getElementById('today');if(tb)tb.addEventListener('click',()=>run(()=>openToday()));}
{const cb=document.getElementById('calendar');if(cb)cb.addEventListener('click',()=>run(()=>openCalendar()));}
function openCalendar(){
  const d=showBusiness('Календарь');
  const now=new Date();
  let cursor=new Date(now.getFullYear(),now.getMonth(),1);
  const head=el('div','','clientToolbar');
  const prev=el('button','←');prev.type='button';
  const next=el('button','→');next.type='button';
  const label=el('strong');
  head.append(prev,label,next);
  const grid=el('div','','calGrid');
  d.append(el('p','Черновой раздел: напоминания по счетам и отгрузкам отображаются в календаре.','preview'),head,grid);
  const draw=()=>{
    label.textContent=cursor.toLocaleDateString('ru-RU',{month:'long',year:'numeric'});
    grid.replaceChildren();
    for(const w of ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'])grid.append(el('div',w,'calDow'));
    const first=new Date(cursor.getFullYear(),cursor.getMonth(),1);
    const start=(first.getDay()+6)%7;
    const days=new Date(cursor.getFullYear(),cursor.getMonth()+1,0).getDate();
    const invs=Object.values(store.invoices||{});
    for(let i=0;i<start;i++)grid.append(el('div','','calDay'));
    for(let day=1;day<=days;day++){
      const date=new Date(cursor.getFullYear(),cursor.getMonth(),day);
      const cell=el('div','','calDay');
      if(date.toDateString()===now.toDateString())cell.classList.add('today');
      cell.append(el('span',String(day),'calNum'));
      for(const i of invs){
        let kind='';
        if(i.snoozeUntil&&new Date(i.snoozeUntil).toDateString()===date.toDateString())kind='Отгрузка';
        else if(i.due&&new Date(i.due).toDateString()===date.toDateString()&&i.state==='Ожидает оплаты')kind='Оплата';
        if(kind){const t=el('button','','calEvent');t.type='button';t.textContent=kind+' · '+i.number;t.onclick=()=>run(()=>invoiceSearch(i));cell.append(t)}
      }
      grid.append(cell);
    }
  };
  prev.onclick=()=>{cursor=new Date(cursor.getFullYear(),cursor.getMonth()-1,1);draw()};
  next.onclick=()=>{cursor=new Date(cursor.getFullYear(),cursor.getMonth()+1,1);draw()};
  draw();
}

function splitQuote(t){let lines=(t||'').split('\n');let i=lines.findIndex(x=>/^\s*>|^\s*---\s*Исходное письмо|^.{0,150}(пишет:|wrote:)\s*$/i.test(x));return i>0?[lines.slice(0,i).join('\n'),lines.slice(i).join('\n')]:[t,'']}
function isSent(f){return folders.some(x=>x.path===f&&(x.specialUse==='\\Sent'||/^(sent(?: items| messages)?|отправленные)$/i.test(x.name||'')))}
function folderIcon(f){let s=f.specialUse;if(s==='\\Sent')return '↗';if(s==='\\Drafts')return '✎';if(s==='\\Trash')return '🗑';if(s==='\\Junk')return '⚠';if(s==='\\Archive')return '▣';if(f.path==='INBOX')return '▤';return '🗀'}
function folderName(f){let x=folders.find(x=>x.path===f);return f==='INBOX'?'Входящие':({'\\Sent':'Отправленные','\\Drafts':'Черновики','\\Trash':'Корзина','\\Junk':'Спам','\\Archive':'Архив'}[x?.specialUse]||x?.name||f)}
function renderFolders(){let nav=$('folders');nav.replaceChildren();let groups=new Map();for(let f of folders){let parent=f.path.slice(0,f.path.lastIndexOf('/'));let list=groups.get(parent)||[];list.push(f);groups.set(parent,list)}const makeBtn=(f)=>{let b=el('button');b.dataset.path=f.path;enableDrop(b,f.path);b.onclick=()=>run(()=>load(f.path));b.append(el('span',folderIcon(f),'folderIcon'),el('span',folderName(f.path),'folderName'));if(f.count){let badge=el('span',String(f.count),'folderCount');b.append(badge);}return b};const personal=(cfg.personalFolder||'').trim();const pinned=folders.filter(f=>f.path==='INBOX'||(personal&&(f.name===personal||f.path===personal||f.path.endsWith('/'+personal))));const pinnedPaths=new Set(pinned.map(f=>f.path));for(const f of pinned)nav.append(makeBtn(f));{let b=el('button');b.dataset.lite='1';b.title='Лёгкий второй ящик: просмотр и перенос в Sales';b.onclick=()=>run(()=>openLite());b.append(el('span','✉','folderIcon'),el('span','Входящие (etk2001)','folderName'));nav.append(b)}const rest=folders.filter(f=>!pinnedPaths.has(f.path)&&f.path!=='INBOX');if(rest.length){let d=el('details','','foldergroup');d.open=localStorage.getItem('folders-rest-open')!=='0';d.addEventListener('toggle',()=>localStorage.setItem('folders-rest-open',d.open?'1':'0'));d.append(el('summary','Ещё папки'));let sub=el('div','','subfolders');let seen=new Set();function add(f,host){if(seen.has(f.path))return;seen.add(f.path);let children=(groups.get(f.path)||[]).filter(c=>!pinnedPaths.has(c.path));let b=makeBtn(f);if(children.length&&f.path!=='INBOX'){let dd=el('details','','foldergroup');dd.open=true;let summary=el('summary','');summary.append(b);dd.append(summary);let s2=el('div','','subfolders');for(let c of children)add(c,s2);dd.append(s2);host.append(dd)}else{host.append(b)}}for(let f of rest)if(!folders.some(x=>x.path===f.path.slice(0,f.path.lastIndexOf('/'))))add(f,sub);for(let f of rest)add(f,sub);d.append(sub);nav.append(d)}}
const sections=[['Почта',['user','email','password','imap','ip','itls','smtp','sp','stls','days','interval','analyze','analyzeDays']],['Профиль',['senderName','personalFolder','doneFolder','signature']],['Клиенты',['excluded','regions','regionManagers','highlight','aiClassify']],['Оформление',['theme']],['AI',['aiUrl','aiModel','aiPro','ecoIn','ecoOut','proIn','proOut','dayLimit','monthLimit','aiKey','aiPrompt']],['CRM / DaData',['dadataEnabled','dadataToken','dadataLimit','uiScale']],['Счета',['ruleCodes','ruleNames','remindDays','noReplyDays','payAutoApply']],['Отгрузка',['shipEnabled','shipSubject','shipBody']],['Инвойсы',['invoiceCustomization']]];function showTab(i){for(let label of document.querySelectorAll('#settings .fields label')){let ns=sections[i][1];let has=ns.some(n=>label.querySelector('[name="'+n+'"]'))||(label.querySelector('#catalog')&&ns.includes('aiModel'));label.hidden=!has}{let invSec=document.getElementById('invoiceSection');if(invSec)invSec.hidden=sections[i][0]!=='Инвойсы'}for(let [j,b] of [...$('tabs').children].entries())b.classList.toggle('active',i===j)}for(let [i,section] of sections.entries())$('tabs').append(action(section[0],()=>showTab(i)));for(let b of $('tabs').children)b.type='button';
for(let [id,prop,min,max] of [['resize1','--side',150,340],['resize2','--list',240,600]]){let h=$(id);let saved=Number(localStorage.getItem(prop));if(saved>=min&&saved<=max)document.documentElement.style.setProperty(prop,saved+'px');h.onpointerdown=e=>{let start=e.clientX,w=h.previousElementSibling.getBoundingClientRect().width;h.setPointerCapture(e.pointerId);h.onpointermove=v=>{let n=Math.max(min,Math.min(max,w+v.clientX-start));document.documentElement.style.setProperty(prop,n+'px');localStorage.setItem(prop,n)};h.onpointerup=h.onpointercancel=()=>{h.onpointermove=null}}}
const lines=s=>(s||'').split('\n').map(x=>x.trim().toLowerCase()).filter(Boolean);
async function inspectFiles(){let result=await call('inspect',files);let host=$('inspection');host.replaceChildren();for(let x of result){let i=x.invoice;x.hits=i?i.items.filter(t=>lines(cfg.ruleCodes).includes(t.code.toLowerCase())||lines(cfg.ruleNames).some(n=>t.name.toLowerCase().includes(n))):[];host.append(el('div',x.file+' · '+(x.error|| (i?i.number+' · '+i.buyer+' · '+i.sum.toLocaleString('ru-RU')+' ₽':'Не распознан как счет'))));if(x.marked?.length)host.append(el('div','ЧЗ: предупреждение будет добавлено в письмо','warning'));if(x.hits.length)host.append(el('div','Необходимо заключить договор: '+x.hits.map(t=>t.code+' '+t.name).join('; '),'warning'))}return result}
$('inspect').onclick=()=>run(inspectFiles);
function invoiceOwner(name){let n=String(name||'').toLowerCase().replace(/ё/g,'е');if(/шевченко/.test(n))return 'Александр';if(/олеся/.test(n))return 'Олеся';if(/светлана|света|лилия|лиля/.test(n))return 'Света и Лиля';return 'Не определен'}
function ownerOf(i){return i.managerOverride||i.manager||'Не определен'}
function reconcileOwners(){let map=new Map();for(let f of folders.filter(x=>isSent(x.path)))for(let m of [...(store.indexRows[f.path]||[]),...(store.rows[f.path]||[])])if(m.messageId)map.set(idNorm(m.messageId),invoiceOwner(m.from));for(let i of Object.values(store.invoices||{})){let owner=map.get(idNorm(i.messageId));if(owner&&owner!=='Не определен'&&(!i.manager||i.manager==='Не определен'))i.manager=owner}updateDue()}
function registerInvoices(result,m,messageId){
  store.invoices??={};
  for(const x of result){
    const i=x.invoice; if(!i) continue;
    const k=JSON.stringify([i.inn,i.number,i.date]);
    const old=store.invoices[k];
    let versions=old?.versions||[];
    let v=versions.find(v=>v.hash===i.hash);
    if(!v){v={...i,letters:[]};versions.push(v)}
    v.letters??=[];
    const sent=m.sent||Date.now();
    if(!v.letters.some(l=>l.messageId===messageId))v.letters.push({messageId,to:m.to,sent,manager:invoiceOwner(m.from)});
    if(old&&old.sent>sent){old.versions=versions;continue}
    store.invoices[k]={...i,marked:x.marked||[],versions,messageId,to:m.to,sent,manager:invoiceOwner(m.from),managerOverride:old?.managerOverride,state:old?.state||'Ожидает оплаты',due:old?.hash===i.hash?old.due:sent+Math.max(1,Number(cfg.remindDays)||3)*86400000};
    if(i.inn){
      store.clients??={};
      const cl=store.clients[i.inn]??={inn:i.inn,name:i.buyer||('ИНН '+i.inn),contacts:[]};
      if(i.buyer&&(!cl.name||cl.name==='Название не определено'||/^ИНН /.test(cl.name)))cl.name=i.buyer;
      store.invoices[k].clientKey=i.inn;
      const recip=String(m.to||'').split(/[,;]/).map(z=>z.trim().toLowerCase()).filter(Boolean)[0];
      if(recip){
        const has=(cl.contacts||[]).includes(recip)||Object.values(store.clients).some(z=>(z.contacts||[]).includes(recip));
        if(!has){
          store.pendingClarify??=[];
          if(!store.pendingClarify.some(z=>z.type==='createOrg'&&z.email===recip))store.pendingClarify.push({type:'createOrg',email:recip,inn:i.inn,name:i.buyer,at:Date.now()});
        }
      }
    }
  }
  enrichInvoices();updateDue();if(activeWorkspace==='Счета')invoiceRedraw?.();
}
function updateDue(){let n=Object.values(store.invoices||{}).filter(i=>ownerOf(i)==='Александр'&&i.state==='Ожидает оплаты'&&i.due<=Date.now()).length;$('due').textContent=n?'· '+n:''}
setInterval(updateDue,60000);
const panels=new Map();let activeWorkspace='Почта';
function switchWorkspace(title){if($('compose').open){store.draft=draft();persist().catch(e=>status(e.message));$('compose').close()}activeWorkspace=title;document.body.classList.toggle('businessOpen',title!=='Почта');$('workspaces').hidden=title==='Почта';for(let [name,p] of panels)p.hidden=name!==title;for(let [id,name] of [['today','Сегодня'],['mail','Почта'],['clients','Клиенты'],['invoices','Счета'],['calendar','Календарь'],['usage','Расходы AI']]){let b=$(id);if(b)b.classList.toggle('active',name===title)}}
$('business').close=()=>switchWorkspace('Почта');$('mail').onclick=()=>switchWorkspace('Почта');
function showBusiness(title){let d=panels.get(title);if(!d){d=el('section','','workspacePanel');panels.set(title,d);$('workspaces').append(d)}d.replaceChildren(el('h2',title));switchWorkspace(title);return d}
let invoiceOwnerFilter='Александр';let invoiceFilter='',invoiceGroup='День',invoiceState='Все',invoiceRedraw=null;
$('invoices').onclick=()=>{let d=showBusiness('Счета');let toolbar=el('div','','invoiceToolbar'),q=el('input'),g=el('select'),st=el('select'),from=el('input'),to=el('input');q.placeholder='Номер счета, клиент, ИНН';q.value=invoiceFilter;for(let v of ['День','Неделя','Месяц','Клиент'])g.append(new Option(v,v));g.value=invoiceGroup;for(let v of ['Все','Ожидает оплаты','Оплачен','Отложен','Отгружен','Отменен','Проверить оплату'])st.append(new Option(v,v));st.value=invoiceState;from.type=to.type='date';from.title='С даты';to.title='По дату';let totals=el('div','','invoiceSummary'),layout=el('div','','invoiceLayout'),host=el('div','','invoiceRows'),detail=el('section','','invoiceDetail');detail.hidden=true;layout.append(host,detail);let period=el('details','','toolMenu filterMenu'),filters=el('details','','toolMenu filterMenu');let pd=el('div','','toolDropdown'),fd=el('div','','toolDropdown');period.append(el('summary','Период'),pd);filters.append(el('summary','Фильтры'),fd);pd.append(action('Весь период',()=>{from.value=to.value='';draw()}),el('label','С даты'),from,el('label','По дату'),to);fd.append(el('label','Группировка'),g,el('label','Статус'),st,action('Раскрыть все',()=>host.querySelectorAll('details').forEach(x=>x.open=true)),action('Свернуть все',()=>host.querySelectorAll('details').forEach(x=>x.open=false)));let owners=el('select');for(let [label,value] of [['Мои счета','Александр'],['Все счета','Все'],['Олеся','Олеся'],['Света и Лиля','Света и Лиля'],['Не определен','Не определен']])owners.append(new Option(label,value));owners.value=invoiceOwnerFilter;owners.onchange=()=>{invoiceOwnerFilter=owners.value;chosen=null;detail.hidden=true;draw()};toolbar.append(q,owners,period,filters);try{q.title="Поиск: номер счёта, клиент, ИНН";owners.title="Менеджер"}catch(e){}{let ob=el('button','Просроченные');ob.onclick=()=>{invoiceState=invoiceState==='Проверить оплату'?'Все':'Проверить оплату';st.value=invoiceState;ob.classList.toggle('active',invoiceState==='Проверить оплату');draw()};toolbar.append(ob);}{let sb=el('button','К отгрузке');sb.onclick=()=>{invoiceState=invoiceState==='К отгрузке'?'Все':'К отгрузке';st.value=invoiceState;sb.classList.toggle('active',invoiceState==='К отгрузке');draw()};toolbar.append(sb);}{let exportBtn=el('button','Экспорт CSV');exportBtn.onclick=()=>run(async()=>{let all=Object.values(store.invoices||{}).sort((a,b)=>b.sent-a.sent);let esc=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"';let list=[['Счет','Клиент','ИНН','Сумма','Статус','Дата','Менеджер'].map(esc).join(';')];for(let i of all)list.push([i.number,i.buyer,i.inn,i.sum,i.state,new Date(i.sent).toLocaleDateString('ru-RU'),ownerOf(i)].map(esc).join(';'));if(await call('invoiceExportCsv',list.join(String.fromCharCode(10))))status('Реестр счетов сохранён в CSV');});toolbar.append(exportBtn);}let progress=el('div','','invoiceProgress');d.append(totals,toolbar,progress,layout);const invTabs=el('div','','invTabs');const bO=el('button','Обзор','active'),bL=el('button','Список'),bP=el('button','Оплаты');[bO,bL,bP].forEach(b=>b.type='button');invTabs.append(bO,bL,bP);{let h2=d.querySelector('h2');if(h2)h2.after(invTabs);else d.append(invTabs)}const crumbs=el('div','','crumbs');invTabs.after(crumbs);const ovPane=el('div','','invOverview');const payPane=el('div');payPane.hidden=true;d.append(ovPane,payPane);function drawOverview(){ovPane.replaceChildren();const all=Object.values(store.invoices||{});const sum=function(a){return a.reduce(function(s,i){return s+Number(i.sum||0)},0)};const m2=function(n){return Number(n||0).toLocaleString('ru-RU')+' ₽'};const map={'Выставлено':'Все','Ожидает оплаты':'Ожидает оплаты','Оплачено':'Оплачен','К отгрузке':'К отгрузке','Отложено':'Отложен','Отгружено':'Отгружен','Просрочено':'Проверить оплату'};const defs=[['Выставлено',all],['Ожидает оплаты',all.filter(function(i){return i.state==='Ожидает оплаты'})],['Оплачено',all.filter(function(i){return i.state==='Оплачен'})],['К отгрузке',all.filter(function(i){return i.state==='Оплачен'})],['Отложено',all.filter(function(i){return i.state==='Отложен'})],['Отгружено',all.filter(function(i){return i.state==='Отгружен'})],['Просрочено',all.filter(function(i){return i.state==='Ожидает оплаты'&&i.due&&i.due<=Date.now()})]];ovPane.append(el('p','Нажмите карточку статуса, чтобы открыть список','preview'));const grid=el('div','','invCards');for(const it of defs){const label=it[0],arr=it[1];const card=el('button','','invCard');card.type='button';card.append(el('div',label,'invCardLabel'),el('div',m2(sum(arr)),'invCardSum'),el('div',arr.length+' счетов','invCardCount'));card.onclick=function(){invoiceState=map[label];try{st.value=invoiceState}catch(e){}showPane('list')};grid.append(card)}ovPane.append(grid)}const showPane=function(w){try{crumbs.textContent=((w==="ov")?"Счета · Обзор":((w==="list")?("Счета · Список · "+invoiceState):"Счета · Оплаты"))}catch(e){}[bO,bL,bP].forEach(function(b){b.classList.remove('active')});[totals,toolbar,progress,layout].forEach(function(nd){nd.hidden=(w==='list')?false:true});ovPane.hidden=(w==='ov')?false:true;payPane.hidden=(w==='pay')?false:true;if(w==='ov'){bO.classList.add('active');drawOverview()}else if(w==='list'){bL.classList.add('active')}else{bP.classList.add('active');payPane.replaceChildren();renderPayments(payPane)}};bO.onclick=function(){showPane('ov')};bL.onclick=function(){showPane('list')};bP.onclick=function(){showPane('pay')};
function progressDraw(){progress.textContent=invoiceProgress;}progressDraw();invoiceProgressNode=progress;let money=n=>Number(n||0).toLocaleString('ru-RU')+' ₽';let chosen=null;function show(i){chosen=i;detail.hidden=false;detail.replaceChildren();let top=el('div','','detailTop');top.append(el('h3',i.number),action('×',()=>{detail.hidden=true;chosen=null}));detail.append(top,el('strong',i.buyer),el('h2',money(i.sum)),el('small','Отправлен '+new Date(i.sent).toLocaleString('ru-RU')+' · '+i.to));if(i.paidDate||i.paidAmount)detail.append(el("small","Оплата: "+(i.paidDate||"—")+" · "+money(i.paidAmount||0)+(i.paidUncertain?' (не точно)':'')));let manager=el('select');for(let v of ['Александр','Олеся','Света и Лиля','Не определен'])manager.append(new Option(v,v));manager.value=ownerOf(i);manager.onchange=()=>run(async()=>{i.managerOverride=manager.value;await persist();updateDue();draw()});detail.append(el('small','Менеджер счета'),manager);let state=el('select');for(let v of ['Ожидает оплаты','Оплачен','Отложен','Отгружен','Отменен'])state.append(new Option(v,v));state.value=i.state;state.onchange=()=>run(async()=>{i.state=state.value;await persist();updateDue();draw()});detail.append(state,action('Отгружен',()=>openShipDialog(i,draw)),action('Отложить',()=>openSnoozeDialog(i,draw)),action('Карточка клиента',async()=>{navReturn=navReturn||{folder,uid:selected};await $('clients').onclick();let p=panels.get('Клиенты');let q=p.querySelector('.clientToolbar input');q.value=i.inn;q.dispatchEvent(new Event('input'))}),action('Найти переписку',()=>invoiceSearch(i)),action('ИИ-выжимка',()=>aiInvoiceSummary(i)),el('h3','Редакции и номенклатура'));for(let v of i.versions||[]){detail.append(el('strong',money(v.sum)));let table=el('table','','compactItems');for(let t of v.items||[]){let tr=el('tr'),name=el('td',t.name);name.append(el('small',t.code));tr.append(name,el('td',String(t.qty)));table.append(tr)}detail.append(table);for(let l of v.letters||[])detail.append(action('Письмо · '+new Date(l.sent).toLocaleString('ru-RU'),()=>invoiceSearch({...i,messageId:l.messageId})))}}let invSortKey='sent',invSortDir=-1;
function draw(){
  const all=Object.values(store.invoices||{});
  const q=invoiceFilter.toLowerCase();
  let list=all.filter(function(i){const day=new Date(i.sent).toLocaleDateString('sv-SE');return (invoiceOwnerFilter==='Все'||ownerOf(i)===invoiceOwnerFilter)&&((i.number+' '+i.buyer+' '+i.inn).toLowerCase().indexOf(q)>=0)&&((from.value==='')||day>=from.value)&&((to.value==='')||day<=to.value)});
  list=list.filter(function(i){return invoiceState==='Все'||i.state===invoiceState||(invoiceState==='Проверить оплату'&&i.state==='Ожидает оплаты'&&i.due&&i.due<=Date.now())||(invoiceState==='К отгрузке'&&i.state==='Оплачен')});
  const sum=function(a){return a.reduce(function(s,i){return s+Number(i.sum||0)},0)};
  const gt=function(i){return new Date(i.sent).getTime()};
  const kf={num:function(i){return i.number||''},buyer:function(i){return (i.buyer||'').toLowerCase()},sum:function(i){return Number(i.sum||0)},state:function(i){return i.state||''},mgr:function(i){return ownerOf(i)},sent:gt};
  list.sort(function(a,b){const f=kf[invSortKey]||gt;const av=f(a),bv=f(b);return invSortDir*(av<bv?-1:(av>bv?1:0))});
  host.replaceChildren();totals.replaceChildren();
  const tl=function(label,items,cls){const b=el('div','',cls||'');b.append(el('small',label+' · '+items.length),el('strong',money(sum(items))));totals.append(b)};
  tl('Выставлено',all);tl('Оплачено',all.filter(function(i){return i.state==='Оплачен'||i.state==='Отгружен'}),'paid');tl('К отгрузке',all.filter(function(i){return i.state==='Оплачен'}));tl('Ожидают оплаты',all.filter(function(i){return i.state==='Ожидает оплаты'}),'warning');tl('Просрочено',all.filter(function(i){return i.state==='Ожидает оплаты'&&i.due&&i.due<=Date.now()}));
  if (invoiceGroup === 'День') {
    // Группировка по дням - отображаем каждый счет отдельно
    const table=el('div','','invTable');
    const head=el('div','','invRow invHead');
    const cols=[['num','№ счёта'],['buyer','Клиент'],['sum','Сумма'],['state','Статус'],['mgr','Менеджер'],['sent','Дата']];
    for(const c of cols){const h=el('span',c[1]+(invSortKey===c[0]?(invSortDir>0?' ▲':' ▼'):''));h.onclick=function(){if(invSortKey===c[0])invSortDir=-invSortDir;else{invSortKey=c[0];invSortDir=1}draw()};head.append(h)}
    head.append(el('span','Действия'));table.append(head);
    for(const i of list){
      const row=el('div','','invRow');
      row.append(el('span',i.number||'','strong'),el('span',i.buyer||''),el('span',money(i.sum)),el('span',i.state,'st '+(i.state==='Оплачен'?'paid':(i.state==='Отменен'?'muted':'warning'))),el('span',ownerOf(i)),el('span',new Date(i.sent).toLocaleDateString('ru-RU')));
      const acts=el('span','','invActs');
      const b1=el('button','Отгрузить');b1.type='button';b1.onclick=function(e){e.stopPropagation();openShipDialog(i,draw)};acts.append(b1);
      const b2=el('button','Отложить');b2.type='button';b2.onclick=function(e){e.stopPropagation();openSnoozeDialog(i,draw)};acts.append(b2);
      const b3=el('button','Переписка');b3.type='button';b3.onclick=function(e){e.stopPropagation();invoiceSearch(i)};acts.append(b3);
      row.append(acts);
      row.onclick=function(){show(i)};
      table.append(row);
    }
    if(list.length===0)host.append(el('p','Нет счетов по выбранным условиям','preview'));
    host.append(table);
  } else {
    // Группировка по неделям, месяцам или клиентам
    const groups = {};
    const groupKey = (i) => {
      if (invoiceGroup === 'Неделя') {
        const d = new Date(i.sent);
        d.setDate(d.getDate() - (d.getDay() + 6) % 7);
        const end = new Date(d);
        end.setDate(end.getDate() + 6);
        return d.toLocaleDateString('ru-RU') + ' — ' + end.toLocaleDateString('ru-RU');
      } else if (invoiceGroup === 'Месяц') {
        const d = new Date(i.sent);
        return d.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
      } else if (invoiceGroup === 'Клиент') {
        return i.buyer || 'Без клиента';
      }
      return 'Другое';
    };

    // Создаем группы
    for (const i of list) {
      const key = groupKey(i);
      if (!groups[key]) {
        groups[key] = [];
      }
      groups[key].push(i);
    }

    // Сортировка групп для отображения
    const groupNames = Object.keys(groups).sort((a, b) => {
      if (invoiceGroup === 'Неделя') {
        const d1 = new Date(a.split(' — ')[0]);
        const d2 = new Date(b.split(' — ')[0]);
        return d1 - d2;
      } else if (invoiceGroup === 'Месяц') {
        // Сортировка по году и месяцу
        const [month1, year1] = a.split(' ');
        const [month2, year2] = b.split(' ');
        const monthNames = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
        const m1 = monthNames.indexOf(month1);
        const m2 = monthNames.indexOf(month2);
        if (year1 !== year2) return year1 - year2;
        return m1 - m2;
      } else if (invoiceGroup === 'Клиент') {
        return a.localeCompare(b);
      }
      return 0;
    });

    // Отображаем группы
    for (const groupName of groupNames) {
      const groupList = groups[groupName];
      const groupContainer = el('details', '', 'invoiceGroup');
      groupContainer.open = true;
      
      const summary = el('summary', `${groupName} (${groupList.length} счетов)`, 'invoiceGroupSummary');
      groupContainer.append(summary);
      
      const groupTable = el('div', '', 'invTable');
      const groupHead = el('div', '', 'invRow invHead');
      const cols=[['num','№ счёта'],['buyer','Клиент'],['sum','Сумма'],['state','Статус'],['mgr','Менеджер'],['sent','Дата']];
      for(const c of cols){
        const h=el('span',c[1]+(invSortKey===c[0]?(invSortDir>0?' ▲':' ▼'):''));
        h.onclick=function(){
          if(invSortKey===c[0])invSortDir=-invSortDir;
          else{
            invSortKey=c[0];
            invSortDir=1
          }
          draw()
        };
        groupHead.append(h)
      }
      groupHead.append(el('span','Действия'));
      groupTable.append(groupHead);
      
      for(const i of groupList){
        const row=el('div','','invRow');
        row.append(
          el('span',i.number||'','strong'),
          el('span',i.buyer||''),
          el('span',money(i.sum)),
          el('span',i.state,'st '+(i.state==='Оплачен'?'paid':(i.state==='Отменен'?'muted':'warning'))),
          el('span',ownerOf(i)),
          el('span',new Date(i.sent).toLocaleDateString('ru-RU'))
        );
        const acts=el('span','','invActs');
        const b1=el('button','Отгрузить');b1.type='button';b1.onclick=function(e){
          e.stopPropagation();
          openShipDialog(i,draw)
        };
        acts.append(b1);
        const b2=el('button','Отложить');b2.type='button';b2.onclick=function(e){
          e.stopPropagation();
          openSnoozeDialog(i,draw)
        };
        acts.append(b2);
        const b3=el('button','Переписка');b3.type='button';b3.onclick=function(e){
          e.stopPropagation();
          invoiceSearch(i)
        };
        acts.append(b3);
        row.append(acts);
        row.onclick=function(){show(i)};
        groupTable.append(row);
      }
      groupContainer.append(groupTable);
      host.append(groupContainer);
    }
  }
  host.append(table);
  if(chosen&&all.indexOf(chosen)>=0)show(chosen);else{chosen=null;detail.hidden=true}
}
q.oninput=()=>{invoiceFilter=q.value;draw()};g.onchange=()=>{invoiceGroup=g.value;draw()};st.onchange=()=>{invoiceState=st.value;draw()};from.onchange=to.onchange=draw;invoiceRedraw=draw;draw()};
async function analyze(m,p,f,pro=false){if(!cfg.aiUrl||!cfg.aiModel)throw Error('Укажите URL и модель в настройках AI');let url=new URL(cfg.aiUrl);if(url.origin!=='https://api.provod.ai'||url.pathname!=='/v1/chat/completions')throw Error('Проверьте URL Provod.ai в настройках');let address=isSent(f)?m.to?.[0]:m.address;if(!address)throw Error('Нет адреса клиента');if(!confirm((pro?'Pro: платный расширенный анализ. ':'Eco: ')+'Передать текст письма и до 12 связанных писем в настроенный AI API? Вложения не передаются.'))return;let d=openContext('AI · анализ клиента');d.append(el('p','Загрузка истории…'));try{let matches=[];for(let x of folders.filter(x=>!excluded(x.path))){let rr=store.rows[x.path]||await call('messages',x.path);for(let t of rr)if((t.address||'').toLowerCase()===address.toLowerCase()||(t.to||[]).some(a=>a.toLowerCase()===address.toLowerCase()))matches.push({...t,folder:x.path})}let history=[];for(let t of matches.sort((a,b)=>new Date(b.date)-new Date(a.date)).filter(t=>t.folder!==f||t.uid!==m.uid).slice(0,12)){let b=body(t.folder,t.uid)||await call('read',t.folder,t.uid);history.push({from:t.from,date:t.date,subject:t.subject,text:splitQuote(b.text)[0].slice(0,3500)})}let result=await call('analyze',{current:{subject:m.subject,text:splitQuote(p.text)[0]},history,regions:cfg.regions},pro);d.querySelectorAll(':scope > p').forEach(x=>x.remove());d.append(el('div',result,'body'));}catch(e){d.querySelectorAll(':scope > p').forEach(x=>x.remove());d.append(el('p','Ошибка AI: '+e.message));}}
$('catalog').onclick=()=>run(async()=>{let models=await call('catalog');$('models').replaceChildren(...models.map(m=>new Option(m.name+' · '+m.price.join(' / ')+' ₽/млн',m.id)));$('catalogStatus').textContent='Доступно: '+models.length+' (совместимые с лимитом генерации)'});
$('usage').onclick=()=>run(async()=>{let d=showBusiness('Расходы AI');let entries=await call('usage');if(!Array.isArray(entries))entries=[];let day=new Date().toLocaleDateString('sv-SE');for(let [label,prefix,cap] of [['Сегодня',day,cfg.dayLimit],['Месяц',day.slice(0,7),cfg.monthLimit]])d.append(el('p',label+': '+entries.filter(e=>e.day.startsWith(prefix)).reduce((a,e)=>a+e.cost,0).toFixed(4)+' / '+cap+' ₽'));d.append(el('h3','Всего: '+entries.reduce((a,e)=>a+e.cost,0).toFixed(4)+' ₽'));for(let e of entries.reverse())d.append(el('p',e.day+' · '+e.model+' · '+e.cost.toFixed(4)+' ₽ · '+e.state+' · '+(e.input??'—')+'/'+(e.output??'—')))});
$('clients').onclick=()=>run(async()=>{let d=showBusiness('Клиенты');{let h=d.querySelector('h2');if(h)h.textContent='Организации'}store.clients??={};store.deletedClients??={};enrichInvoices();for(let i of Object.values(store.invoices||{})){if(!i.inn||store.deletedClients[i.inn])continue;let c=store.clients[i.inn]??={inn:i.inn,name:i.buyer,region:'',contacts:[]};c.pending??=[];for(let a of (i.to||'').split(/[,;]/).map(x=>x.trim()).filter(Boolean))if(!c.contacts.includes(a)&&!c.pending.includes(a)&&!(c.rejected||[]).includes(a))c.pending.push(a)}let toolbar=el('div','','clientToolbar'),q=el('input');q.placeholder='Поиск по ИНН, названию, региону';let archived=el('select');archived.append(new Option('Активные','active'),new Option('Архив','archive'),new Option('Все','all'));let grid=el('div','','clientGrid'),list=el('div','','clientList'),detail=el('div','','clientDetail');grid.append(list,detail);if(navReturn)toolbar.append(action('← К письму',()=>run(backToMail)));toolbar.append(q,archived,action('Добавить предприятие',()=>edit()));d.append(toolbar,grid);let owner=el('select');for(let v of ['Все менеджеры','Александр','Света и Лиля','Олеся','Общий регион','Не определен'])owner.append(new Option(v,v));toolbar.insertBefore(owner,archived);owner.onchange=()=>selectFirst();const onlyInnLabel=el('label');const onlyInn=el('input');onlyInn.type='checkbox';onlyInn.checked=true;onlyInnLabel.append(onlyInn,document.createTextNode(' только с ИНН'));toolbar.append(onlyInnLabel);onlyInn.onchange=()=>selectFirst();let current=null;function visible(){return Object.values(store.clients).filter(c=>(archived.value==='all'||!!c.archived===(archived.value==='archive'))&&(owner.value==='Все менеджеры'||assignedManager(c)===owner.value)&&(!onlyInn.checked||!!c.inn)&&JSON.stringify(c).toLowerCase().includes(q.value.toLowerCase()))}function selectFirst(){let first=visible()[0];current=first?.inn||null;draw();if(first)view(first);else detail.replaceChildren(el('p','Нет предприятий'))}function draw(){list.replaceChildren();{let hd=el('div','','orgHead');for(let t of ['Организация','ИНН','КПП','Регион','Менеджер','Счета'])hd.append(el('span',t));list.append(hd)}const invs=Object.values(store.invoices||{});const orgAll=visible();const orgShown=orgAll.slice(0,400);for(let c of orgShown){const cnt=invs.filter(i=>i.inn&&i.inn===c.inn).length;let b=action('',()=>{current=c.inn;draw();view(c)});b.className='clientRow orgRow'+(current===c.inn?' active':'');b.append(el('span',c.name||'','orgName'),el('span',c.inn||''),el('span',c.kpp||'—'),el('span',c.region||'—'),el('span',assignedManager(c)),el('span',cnt?String(cnt):''));list.append(b)}if(orgShown.length===0)list.append(el('p','Нет организаций','preview'));else list.append(el('p','Показано '+orgShown.length+' из '+orgAll.length+' (уточните поиск или снимите фильтр «только с ИНН»)','preview'))}function view(c,tab='Общие'){detail.replaceChildren(el('h2',c.name),el('p','ИНН '+(c.inn||'не определён')+' · КПП '+(c.kpp||'—')+' · '+(c.region||'Регион не определен')+' · '+(c.contactPerson||'контактное лицо не определено')),el('p',completenessLabel(c),'preview'),action('Изменить',()=>edit(c)));let ownership=el('select');for(let v of ['По региону','Александр','Света и Лиля','Олеся','Общий регион','Не определен'])ownership.append(new Option(v,v));ownership.value=c.assignedManager||'По региону';ownership.title='Ответственный менеджер';ownership.onchange=()=>run(async()=>{c.assignedManager=ownership.value==='По региону'?'':ownership.value;await persist();draw();view(c,tab)});detail.append(el('small','Ответственный: '+assignedManager(c)),ownership);let menu=el('details','','clientMenu');menu.append(el('summary','⋯'),action(c.archived?'Восстановить':'Архивировать',async()=>{c.archived=!c.archived;try{await persist()}catch(e){c.archived=!c.archived;throw e}selectFirst()}));let del=action('Удалить клиента',async()=>{if(!confirm('Удалить '+c.name+' из базы клиентов? Счета и письма сохранятся.'))return;let prior=store.deletedClients[c.inn];store.deletedClients[c.inn]=true;delete store.clients[c.inn];try{await persist()}catch(e){store.clients[c.inn]=c;if(prior)store.deletedClients[c.inn]=prior;else delete store.deletedClients[c.inn];throw e}selectFirst()});del.className='clientDelete';menu.append(del);detail.append(menu);let invoices=Object.values(store.invoices||{}).filter(i=>i.inn===c.inn).sort((a,b)=>b.sent-a.sent);let tabs=el('div','','clientTabs');for(let t of ['Общие','Контакты','Филиалы','Счета','Переписка']){let b=action(t+(t==='Счета'?' ('+invoices.length+')':t==='Контакты'?' ('+(c.contacts||[]).length+')':t==='Филиалы'?' ('+(c.branches||[]).length+')':''),()=>view(c,t));b.classList.toggle('active',t===tab);tabs.append(b)}let panel=el('section','','clientPanel');detail.append(tabs,panel);if(tab==='Общие'){let dates=[];let addresses=new Set(c.contacts||[]);for(let [f,rr] of Object.entries({...store.indexRows,...store.rows}))if(!excluded(f))for(let m of rr)if([m.address,...(m.to||[])].some(a=>addresses.has(String(a||'').toLowerCase()))){let t=Date.parse(m.date);if(Number.isFinite(t))dates.push(t)}if(dates.length)panel.append(el('p','Первый контакт в индексе: '+new Date(Math.min(...dates)).toLocaleDateString('ru-RU')),el('p','Последний контакт: '+new Date(Math.max(...dates)).toLocaleDateString('ru-RU')));if(invoices.length)panel.append(el('p','Последний счет: '+invoices[0].number+' · '+new Date(invoices[0].sent).toLocaleDateString('ru-RU')));for(let [k,label] of [['kpp','КПП'],['ogrn','ОГРН'],['address','Адрес'],['phone','Телефон'],['sites','Сайты'],['edo','ЭДО'],['okved','ОКВЭД'],['registryStatus','Статус реестра'],['manager','Руководитель']])if(c[k])panel.append(el('p',label+': '+c[k]+' · '+(c.sources?.[k]?.source||'Ранее сохранено')));panel.append(el('small','Название: '+(c.sources?.name?.source||'Ранее сохранено')+' · Регион: '+(c.sources?.region?.source||'Ранее сохранено')));if(cfg.dadataEnabled)panel.append(action('Дополнить из DaData',async()=>{await enrichDaData(c);view(c)}));for(let doc of c.documents||[])panel.append(el('small','Документ: '+doc));panel.append(el('h3','Заметки'),el('p',c.notes||'Нет заметок'),el('p','Счетов: '+invoices.length));return}if(tab==='Контакты'){for(let a of c.contacts||[])panel.append(el('p',((c.contactNames||{})[a]||'')+' '+a));for(let a of c.pending||[]){let line=el('div','','clientToolbar');line.append(el('span',a),action('Подтвердить',async()=>{c.contacts.push(a);c.pending=c.pending.filter(x=>x!==a);await persist();view(c,'Контакты')}),action('Отклонить',async()=>{c.rejected??=[];c.rejected.push(a);c.pending=c.pending.filter(x=>x!==a);await persist();view(c,'Контакты')}));panel.append(line)}if(!(c.contacts||[]).length&&!(c.pending||[]).length)panel.append(el('p','Нет контактов'));return}if(tab==='Филиалы'){for(let b of c.branches||[])panel.append(el('p','КПП '+b.kpp+' · '+(b.address||'')));if(!c.branches?.length)panel.append(el('p','Нет филиалов'));return}if(tab==='Переписка'){let addresses=new Set((c.contacts||[]).map(x=>x.toLowerCase()));let matches=[];for(let [f,rr] of Object.entries({...store.rows,...store.indexRows})){if(excluded(f))continue;for(let m of rr)if([m.address,...(m.to||[])].some(x=>addresses.has((x||'').toLowerCase())))matches.push({...m,folder:f})}matches.sort((a,b)=>new Date(b.date)-new Date(a.date));let filter=el('input');filter.placeholder='Поиск по теме или отправителю';panel.append(filter);let host=el('div');panel.append(host);function drawMail(){host.replaceChildren();for(let m of matches.filter(m=>(m.subject+' '+m.from).toLowerCase().includes(filter.value.toLowerCase()))){let b=action('',async()=>{switchWorkspace('Почта');if(m.local){$('reader').replaceChildren(el('h2',m.subject),el('div',m.text,'body'));}else await read(m,m.folder)});b.className='clientRow';b.append(el('small',(isSent(m.folder)?'↗ Исходящее':'↙ Входящее')+' · '+new Date(m.date).toLocaleString('ru-RU')),el('strong',m.subject),el('small',m.from));host.append(b)}if(!host.children.length)host.append(el('p','Нет совпадений в локальном индексе'))}filter.oninput=drawMail;drawMail();return}let money=n=>Number(n||0).toLocaleString('ru-RU')+' ₽';let summary=el('div','','invoiceSummary');for(let [label,items] of [['Всего выставлено',invoices],['Оплачено',invoices.filter(i=>i.state==='Оплачен')],['Ожидают оплаты',invoices.filter(i=>i.state==='Ожидает оплаты')]]){let x=el('div');x.append(el('small',label+' · '+items.length),el('strong',money(items.reduce((a,i)=>a+Number(i.sum||0),0))));summary.append(x)}panel.append(summary);let tools=el('div','','clientToolbar'),q=el('input'),state=el('select'),group=el('select'),from=el('input'),to=el('input');q.placeholder='Номер счета';for(let v of ['Все','Ожидает оплаты','Оплачен','Отменен','Проверить оплату'])state.append(new Option(v,v));for(let v of ['Месяц','Неделя','Год','Без группировки'])group.append(new Option(v,v));from.type=to.type='date';from.title='С даты';to.title='По дату';let dates=el('div','','clientDates');dates.append(el('span','С'),from,el('span','По'),to);tools.append(q,state,group,dates);panel.append(tools);let host=el('div','','clientInvoiceScroll'),pager=el('div','','clientToolbar');panel.append(host,pager);let page=0;function drawInvoices(){host.replaceChildren();pager.replaceChildren();let filtered=invoices.filter(i=>{let day=new Date(i.sent).toLocaleDateString('sv-SE');return String(i.number).toLowerCase().includes(q.value.toLowerCase())&&(state.value==='Все'||i.state===state.value||(state.value==='Проверить оплату'&&i.state==='Ожидает оплаты'&&i.due<=Date.now()))&&(!from.value||day>=from.value)&&(!to.value||day<=to.value)});let pages=Math.max(1,Math.ceil(filtered.length/20));page=Math.min(page,pages-1);let table=el('table','','clientInvoiceTable');let head=el('tr');for(let t of ['Номер / дата','Сумма','Статус',''])head.append(el('th',t));table.append(head);let last=null;for(let i of filtered.slice(page*20,page*20+20)){let date=new Date(i.sent),k=group.value==='Неделя'?weekLabel(i.sent):group.value==='Год'?String(date.getFullYear()):group.value==='Месяц'?date.toLocaleDateString('ru-RU',{month:'long',year:'numeric'}):'';if(k&&k!==last){let tr=el('tr','','invoiceGroupRow'),td=el('td',k);td.colSpan=4;tr.append(td);table.append(tr);last=k}let tr=el('tr'),num=el('td'),act=el('td');num.append(el('strong',i.number),el('small',date.toLocaleDateString('ru-RU')));act.append(action('Переписка',()=>invoiceSearch(i)));tr.append(num,el('td',money(i.sum)),el('td',i.state,i.state==='Оплачен'?'paid':i.state==='Ожидает оплаты'?'warning':'muted'),act);table.append(tr)}if(filtered.length)host.append(table);else host.append(el('p','Нет счетов по выбранным условиям'));let prev=action('←',()=>{page--;drawInvoices()}),next=action('→',()=>{page++;drawInvoices()});prev.disabled=page===0;next.disabled=page>=pages-1;pager.append(prev,el('span','Страница '+(page+1)+' из '+pages+' · '+filtered.length+' счетов'),next)}for(let x of [q,state,group,from,to])x.oninput=()=>{page=0;drawInvoices()};drawInvoices()}function edit(c){detail.replaceChildren(el('h2',c?'Редактирование':'Новое предприятие'));let form=el('form','','clientForm'),fields={};for(let [k,label] of [['inn','ИНН'],['name','Название'],['kpp','КПП'],['region','Регион'],['contactPerson','Контактное лицо'],['contacts','Email (по одному на строку)'],['notes','Заметки']]){let l=el('label',label),v=el(k==='contacts'||k==='notes'?'textarea':'input');v.value=k==='contacts'?(c?.contacts||[]).join('\n'):c?.[k]||'';v.required=k==='name';v.readOnly=k==='inn'&&!!c&&!!c.inn;l.append(v);form.append(l);fields[k]=v}let suggestions=el('div','','regionSuggestions');fields.region.parentElement.append(suggestions);function suggest(){let q=fields.region.value.toLowerCase().trim();suggestions.replaceChildren();if(!q)return;let matches=Object.entries(regionNames).filter(([code,name])=>name.toLowerCase().includes(q)||code.startsWith(q)||regionLookup(fields.region.value)===name);for(let [code,name] of matches.slice(0,8)){let b=action(code+' · '+name,()=>{fields.region.value=name;suggestions.replaceChildren()});b.type='button';suggestions.append(b)}}fields.region.oninput=suggest;fields.region.onchange=()=>{fields.region.value=regionLookup(fields.region.value)};let hint=el('small');fields.inn.parentElement.append(hint);function infer(){let n=regionNames[fields.inn.value.slice(0,2)];hint.textContent=n?'По ИНН: '+n+' (предварительно)':'';if(n&&!fields.region.value)fields.region.value=n}fields.inn.onchange=infer;infer();let save=el('button','Сохранить','primary');save.type='submit';let cancel=action('Отмена',()=>c?view(c):detail.replaceChildren());cancel.type='button';let buttons=el('div','','clientToolbar');buttons.append(save,cancel);form.append(buttons);detail.append(form);form.onsubmit=e=>{e.preventDefault();run(async()=>{let inn=fields.inn.value.trim();if(inn&&!/^\d{10}(\d{2})?$/.test(inn))throw Error('ИНН должен содержать 10 или 12 цифр');let contacts=[...new Set(fields.contacts.value.split(/[,;\n]/).map(x=>x.trim().toLowerCase()).filter(Boolean))];if(contacts.some(x=>!/^\S+@\S+\.\S+$/.test(x)))throw Error('Проверьте адреса email');let key=inn||('x:'+(contacts[0]||('c'+Date.now())));if(!c&&store.clients[key])throw Error('Предприятие уже существует');let rejected=[...new Set([...(c?.rejected||[]),...(c?.contacts||[]).filter(x=>!contacts.includes(x))])].filter(x=>!contacts.includes(x));let updated={...c,inn,name:fields.name.value.trim()||'Название не определено',kpp:fields.kpp.value.trim(),contactPerson:fields.contactPerson.value.trim(),region:regionLookup(fields.region.value),notes:fields.notes.value,contacts,rejected,pending:(c?.pending||[]).filter(x=>!contacts.includes(x)&&!rejected.includes(x))};updated.sources={...updated.sources};for(let k of ['name','region','kpp','contactPerson'])if(!c||updated[k]!==c[k])updated.sources[k]={source:'Вручную',date:new Date().toISOString()};let prior=store.deletedClients[inn];if(prior&&!confirm('Восстановить ранее удаленное предприятие?'))return;let oldKey=c?Object.keys(store.clients).find(k=>store.clients[k]===c):null;store.clients[key]=updated;if(oldKey&&oldKey!==key)delete store.clients[oldKey];if(inn)delete store.deletedClients[inn];try{await persist()}catch(e){delete store.clients[key];if(oldKey)store.clients[oldKey]=c;if(prior)store.deletedClients[inn]=prior;throw e}archived.value=updated.archived?'archive':'active';current=key;draw();view(updated)})};fields.name.focus()}q.oninput=selectFirst;archived.onchange=selectFirst;selectFirst();await persist()});

function weekLabel(t){let d=new Date(t);d.setDate(d.getDate()-(d.getDay()+6)%7);let e=new Date(d);e.setDate(e.getDate()+6);return d.toLocaleDateString('ru-RU')+' — '+e.toLocaleDateString('ru-RU')}
let searchSeq=0,searchActive=false;
async function globalSearch(q,invoice=null){switchWorkspace('Почта');searchActive=true;let seq=++searchSeq;status('Поиск по папкам…');let host=$('messages');host.replaceChildren(el('p','Поиск…'));let number=/^(?:[А-ЯA-Z]+[- ]?)?\d+$/i.test(q);let local=[];for(let [f,rr] of Object.entries(store.rows||{})){if(excluded(f))continue;for(let m of rr){let p=body(f,m.uid);let text=[m.subject,m.from,m.address,p?.text,...(p?.attachments||[]).map(a=>a.name)].join(' ');if(text.toLowerCase().includes(q.toLowerCase())||(number&&text.toLowerCase().replace(/[- ]/g,'').includes(q.toLowerCase().replace(/[- ]/g,''))))local.push({...m,folder:f})}}let result;try{result=await call('searchMail',q,number,invoice?.messageId||null)}catch(e){result={rows:[],errors:[e.message]}}if(seq!==searchSeq)return;let map=new Map([...local,...result.rows].map(m=>[key(m.folder,m.uid),m]));let found=[...map.values()].sort((a,b)=>Number(b.messageId===invoice?.messageId&&!!invoice?.messageId)-Number(a.messageId===invoice?.messageId&&!!invoice?.messageId)||new Date(b.date)-new Date(a.date));host.replaceChildren();$('folderTitle').textContent='Поиск: '+q;for(let m of found){let b=el('div','','message');b.append(el('strong',m.subject),el('div',isSent(m.folder)?'Кому: '+(m.to||[]).join(', '):m.from),el('small',folderName(m.folder)+' · '+new Date(m.date).toLocaleString('ru-RU')));b.onclick=()=>run(async()=>{if(m.local){$('reader').replaceChildren(el('h2',m.subject),el('div',m.text,'body'));}else await read(m,m.folder);if(seq===searchSeq)drawResults()});host.append(b)}function drawResults(){/* read() calls render; restore the search list */host.replaceChildren(...saved)}let saved=[...host.children];if(!found.length)host.append(el('p','Совпадений нет'));status('Найдено: '+found.length+' · Проверено заголовков: '+(result.scanned||0)+(result.errors.length?' · Ошибки: '+result.errors.join('; '):''));if(result.errors.length)host.append(el('small',result.errors.join('; ')))}
function invoiceSearch(i){switchWorkspace('Почта');$('search').value=i.number;return globalSearch(i.number,i)}
$('search').oninput=()=>{searchActive=false;searchSeq++;render()};$('search').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();let q=$('search').value.trim();if(q)run(()=>globalSearch(q));}};
$('backup').onclick=()=>run(async()=>{await persist();if(await call('backup'))status('Зашифрованная резервная копия сохранена')});

for(let [id,title] of [['clients','Клиенты'],['invoices','Счета'],['usage','Расходы AI']]){let build=$(id).onclick;$(id).onclick=()=>{if(panels.has(title)&&id!=='clients'){switchWorkspace(title);if(id==='invoices')invoiceRedraw?.()}else build()}}

const iconPaths={reply:'M9 10 4 15l5 5 M4 15h10a6 6 0 0 0 0-12',done:'M5 12l4 4L19 6',client:'M4 21V5h16v16 M8 9h2 M14 9h2 M8 13h2 M14 13h2 M10 21v-4h4v4',history:'M3 12a9 9 0 1 1 3 7 M3 5v7h7 M12 7v5l4 2',mail:'M3 6h18v12H3z M3 7l9 6 9-6',invoice:'M6 2h9l4 4v16H6z M9 12h6 M9 16h6 M9 8h3',calendar:'M4 5h16v15H4z M4 9h16 M8 3v4 M16 3v4',more:'M6 12h.01 M12 12h.01 M18 12h.01'};
function decorateIcon(b,k,label){b.textContent='';let svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','19');svg.setAttribute('height','19');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.6');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');let path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',iconPaths[k]);svg.append(path);b.append(svg);b.title=label;b.setAttribute('aria-label',label);b.classList.add('iconButton');return b}function iconAction(k,label,fn){return decorateIcon(action('',fn),k,label)}
function openContext(title){document.querySelector('.history')?.remove();let d=el('section','','history contextPanel');let top=el('div','','detailTop');top.append(el('h3',title),action('×',()=>{d.remove();document.body.classList.remove('historyOpen')}));d.append(top);document.body.append(d);document.body.classList.add('historyOpen');return d}function clientContext(address,p){
  let d=openContext('Клиент');
  store.clients??={};
  let matches=Object.values(store.clients).filter(c=>[...(c.contacts||[]),...(c.pending||[])].some(a=>a.toLowerCase()===(address||'').toLowerCase()));
  let x=p?CRM.extract(p):{inns:[],fields:{}};
  let req=((p&&p.requisites)||[]).map(r0=>r0.fields).find(r0=>r0&&r0.isCard)||null;
  let inns=x.inns.length?x.inns:(req&&req.inn?[req.inn]:[]);
  if(!matches.length&&inns.length){for(const inn of inns){if(store.clients[inn])matches.push(store.clients[inn])}}
  if(!matches.length)d.append(el('p','Предприятие не определено'),el('small',address||''));
  if(!matches.length){
    if(inns.length===1){
      d.append(action('Создать предприятие (ИНН '+inns[0]+')',()=>run(async()=>{
        const inn=inns[0];
        const c=store.clients[inn]??={inn:inn,name:(req&&req.name)||('ИНН '+inn),region:'',contacts:[]};
        c.sources??={};
        if(req&&req.name){c.name=req.name;c.sources.name={source:'Карточка',date:new Date().toISOString()}}
        if(req&&req.kpp)c.kpp=req.kpp;
        if(req&&req.ogrn)c.ogrn=req.ogrn;
        if(req&&req.address)c.address=req.address;
        if(!c.region){c.region=(req&&req.address&&regionFromAddress(req.address))||regionNames[String(inn||'').slice(0,2)]||'';c.sources.region={source:'Карточка',date:new Date().toISOString()}}
        if(address&&!(c.contacts||[]).includes(address))(c.contacts??=[]).push(address);
        await persist();toast('Предприятие создано: '+c.name);clientContext(address,p);
      })));
    }else{
      d.append(el('small',inns.length?('Найдено несколько ИНН: '+inns.join(', ')+' — выберите вручную'):'ИНН в письме/карточке не найден — добавьте предприятие в «Клиентах».'));
    }
  }
  for(const c of matches){
    d.append(el('h3',c.name),el('p','ИНН: '+c.inn),el('p',c.region||'Регион не указан'));
    for(const a of c.contacts||[])d.append(el('small',a));
    if(address&&!(c.contacts||[]).includes(address))d.append(action('Связать этот адрес',()=>run(async()=>{(c.contacts??=[]).push(address);await persist();toast('Адрес привязан');clientContext(address,p)})));
    for(const i of Object.values(store.invoices||{}).filter(i=>i.inn===c.inn))d.append(action(i.number+' · '+i.sum.toLocaleString('ru-RU')+' ₽',()=>invoiceSearch(i)));
  }
  const m=(store.rows[folder]||[]).find(r0=>r0.uid===selected);
  if(m)d.append(action('Прочитать карточку',()=>run(async()=>{const p2=await call('read',folder,m.uid);const ok=enrichClient(p2,m,folder);await persist();toast(ok?'Клиент обновлён по карточке':'ИНН не найден в карточке');clientContext(address,p2)})));
  d.append(action('Клиентская база',()=>{navReturn=navReturn||{folder:folder,uid:selected};const focus=matches[0]?(matches[0].inn||matches[0].name):'';$('clients').click();setTimeout(()=>{const p2=panels.get('Клиенты');const inp=p2&&p2.querySelector('.clientToolbar input');if(inp&&focus){inp.value=focus;inp.dispatchEvent(new Event('input'))}},80)}));
}
function renderOriginal(){let pane=$('originalPane'),host=$('originalContent');host.replaceChildren();pane.hidden=!composeSource;$('showOriginal').hidden=true;$('composeTitle').textContent=composeSource?'Ответ / пересылка':'Новое письмо';if(!composeSource)return;let source=composeSource;function display(p){if(composeSource!==source||!p)return;host.replaceChildren(el('h3',p.subject),el('div',p.from,'originalSender'));renderAttachmentList(host,p.attachments,source);showHtml(host,p)}let cached=body(source.folder,source.uid);if(cached)display(cached);else call('read',source.folder,source.uid).then(display).catch(e=>host.append(el('p',e.message)))}
$('hideOriginal').onclick=()=>{$('originalPane').hidden=true;$('showOriginal').hidden=false};$('showOriginal').onclick=()=>{$('originalPane').hidden=false;$('showOriginal').hidden=true};
let draftTimer; $('composeForm').addEventListener('input',()=>{clearTimeout(draftTimer);draftTimer=setTimeout(()=>{if($('compose').open){store.draft=draft();persist(true).catch(e=>status(e.message))}},1200)});document.addEventListener('keydown',e=>{if(e.metaKey&&e.key==='k'){e.preventDefault();openPalette()}if(e.metaKey&&e.key==='n'&&!$('compose').open){e.preventDefault();$('new').click()}});

Object.assign(iconPaths,{mail:'M3 5h18v14H3z M3 6l9 7 9-7',invoice:'M6 3h12v18H6z M9 8h6 M9 12h6 M9 16h6',users:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-4',draft:'M5 3h10l4 4v14H5z M8 12h8 M8 16h6'});for(let [id,k,label] of [['mail','mail','Почта'],['invoices','invoice','Счета'],['clients','users','Клиенты']])decorateIcon($(id),k,label);
function closeMenus(except){closeSendMenu();for(let d of document.querySelectorAll('.toolMenu[open]'))if(d!==except)d.open=false}document.addEventListener('click',e=>{if(e.target.closest('#sendMenu'))return;let d=e.target.closest('.toolMenu');closeMenus(d);if(d&&e.target.closest('button'))d.open=false});document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenus()});document.addEventListener('toggle',e=>{let d=e.target;if(!d.matches?.('.toolMenu')||!d.open)return;closeMenus(d);let box=d.querySelector('.toolDropdown'),r=d.getBoundingClientRect();if(!box)return;box.style.position='fixed';box.style.left=Math.max(8,Math.min(r.left,innerWidth-box.offsetWidth-8))+'px';box.style.right='auto';box.style.top=Math.max(8,Math.min(r.bottom+4+box.offsetHeight>innerHeight-8?r.top-box.offsetHeight-4:r.bottom+4,innerHeight-box.offsetHeight-8))+'px'},true);window.addEventListener('resize',()=>closeMenus());document.addEventListener('scroll',e=>{if(!e.target.closest?.('.toolDropdown'))closeMenus()},true);
for(let [label,cmd,arg] of [['B','bold'],['I','italic'],['U','underline'],['S','strikeThrough'],['•','insertUnorderedList'],['1.','insertOrderedList'],['↶','undo'],['↷','redo'],['Aa','removeFormat'],['≡','justifyLeft'],['↔','justifyCenter']]){let b=el('button',label);b.type='button';b.title=cmd;b.onmousedown=e=>e.preventDefault();b.onclick=()=>{document.execCommand(cmd,false,arg);$('rich').dispatchEvent(new Event('input',{bubbles:true}))};$('formatBar').append(b)}
$('rich').addEventListener('paste',e=>{e.preventDefault();let html=e.clipboardData.getData('text/html');if(!html){document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));return}let doc=new DOMParser().parseFromString(html,'text/html');for(let x of doc.querySelectorAll('script,style,iframe,object,img,svg,form,link,meta'))x.remove();for(let x of doc.body.querySelectorAll('*'))for(let a of [...x.attributes])if(!['colspan','rowspan'].includes(a.name))x.removeAttribute(a.name);document.execCommand('insertHTML',false,doc.body.innerHTML)});

async function attachmentAction(button,source,i,mode){if(button.disabled)return;button.disabled=true;let old=button.title;button.title='Загрузка…';button.classList.add('attachmentLoading');status('Загрузка вложения…');try{await call('attachment',source.folder,source.uid,i,mode,body(source.folder,source.uid)?.messageId||'');status('Готово')}finally{button.disabled=false;button.title=old;button.classList.remove('attachmentLoading')}}
function renderAttachmentList(host,items,source){if(!items?.length)return;let list=el('section','','attachmentList');list.append(el('div','Вложения · '+items.length,'attachmentLabel'));for(let [i,v] of items.entries()){let row=el('div','','attachmentRow');let b=action('',()=>attachmentAction(b,source,i,'open'));b.type='button';b.className='attachmentOpen';b.title='Открыть '+v.name;b.setAttribute('aria-label',b.title);let info=el('span','','attachmentInfo');info.append(el('span',v.name,'attachmentName'),el('small',Math.ceil((v.size||0)/1024)+' КБ'));b.append(mailMark('clip',''),info,mailMark('external',''));let save=action('',()=>attachmentAction(save,source,i,'save'));save.type='button';save.className='attachmentSave';save.title='Скачать '+v.name;save.setAttribute('aria-label',save.title);save.append(mailMark('download',''));row.append(b,save);list.append(row)}host.append(list)}
$('compose').addEventListener('close',()=>closeMenus());

function closeSendMenu(){const box=$('sendOptions');box.hidden=true;$('sendToggle').setAttribute('aria-expanded','false')}
$('sendToggle').addEventListener('click',()=>{const box=$('sendOptions'),trigger=$('sendToggle'),wasOpen=!box.hidden;closeMenus();if(wasOpen||$('send').disabled)return;box.hidden=false;const r=trigger.getBoundingClientRect(),w=box.offsetWidth,h=box.offsetHeight;box.style.left=Math.max(8,Math.min(r.right-w,innerWidth-w-8))+'px';box.style.right='auto';box.style.top=Math.max(8,r.top-h-8)+'px';trigger.setAttribute('aria-expanded','true')});

function enrichInvoices(){store.clients??={};for(let i of Object.values(store.invoices||{})){if(!i.inn||store.deletedClients?.[i.inn])continue;let c=store.clients[i.inn]??={inn:i.inn,name:i.buyer,contacts:[]};if(CRM.weakName(c.name,c.inn)&&i.buyer&&!CRM.weakName(i.buyer,c.inn)&&c.sources?.name?.source!=='Вручную'){c.name=i.buyer;c.sources??={};c.sources.name={source:'Счет',date:new Date(i.sent).toISOString()}}if(!c.region){c.region=regionNames[i.inn.slice(0,2)]||'';c.sources??={};c.sources.region={source:'По ИНН (предварительно)'}}}}
function enrichClient(p,m,f){if(!crmEligible(f)||isSent(f))return;store.clients??={};let a=(p.contact?.address||m.address||'').toLowerCase();if(!a||a===(cfg.email||cfg.user||'').toLowerCase()||/^(no.?reply|mailer-daemon|postmaster)@/i.test(a))return;let x=CRM.extract(p),known=Object.values(store.clients).filter(c=>(c.contacts||[]).includes(a));let req=(p.requisites||[]).map(r0=>r0.fields).find(r0=>r0&&r0.isCard)||null;let allInns=[...new Set([...(x.inns||[]),...((req&&req.inn&&CRM.validInn(req.inn))?[req.inn]:[])])];let inn=allInns.length?allInns[0]:((x.inns||[]).length===0&&known.length===1?known[0].inn:null);let personName=(req&&req.name)||p.contact?.name||m.from||'';let c;if(inn){if(store.deletedClients?.[inn])return;c=store.clients[inn]??={inn,name:'ИНН '+inn,contacts:[]};}else if(known.length){c=known[0];}else{c=store.clients['x:'+a]??={inn:'',name:'Название не определено',contacts:[],synthetic:true};}let src={source:'Письмо',date:m.date,folder:f,uid:m.uid};c.sources??={};for(let [k,v] of Object.entries(x.fields)){if(v&&c.sources?.[k]?.source!=='Вручную'&&(!c[k]||(k==='name'&&CRM.weakName(c[k],inn)&&c.sources?.name?.source!=='Вручную'))){c[k]=v;c.sources[k]=src}}let addressRegion=regionFromAddress(x.fields.address);if(addressRegion&&(!c.region||c.sources.region?.source==='По ИНН (предварительно)')){c.region=addressRegion;c.sources.region={...src,source:'Юридический адрес'}}if(!c.region){c.region=regionNames[String(inn||'').slice(0,2)]||'';c.sources.region={...src,source:'По ИНН (предварительно)'}}c.contacts??=[];if(!(c.rejected||[]).includes(a)&&!c.contacts.includes(a))c.contacts.push(a);c.contactNames??={};if(p.contact?.name&&!c.contactNames[a])c.contactNames[a]=p.contact.name;c.contactSources??={};c.contactSources[a]??=src;c.pending=(c.pending||[]).filter(v=>v!==a);if(store.prospects)delete store.prospects[a];c.documents=[...new Set([...(c.documents||[]),...(p.requisites||[]).map(d=>d.name)])];if(x.fields.kpp&&c.kpp!==x.fields.kpp){c.branches??=[];if(!c.branches.some(b=>b.kpp===x.fields.kpp))c.branches.push({kpp:x.fields.kpp})}if(req){if(req.name&&(!c.name||CRM.weakName(c.name,inn)))c.name=req.name;if(req.kpp&&!c.kpp)c.kpp=req.kpp;if(req.ogrn&&!c.ogrn)c.ogrn=req.ogrn;if(req.address&&!c.address){c.address=req.address;if(!c.region)c.region=regionFromAddress(req.address)||c.region}}if(personName&&(!c.contactPerson||c.contactPerson==='Контактное лицо не определено'))c.contactPerson=personName;if(allInns.length>1){c.innOptions=allInns;c.needInn=true;store.pendingClarify??=[];if(!store.pendingClarify.some(z=>z.type==='inn'&&z.email===a))store.pendingClarify.push({type:'inn',email:a,options:allInns,at:Date.now()})}return true}
function crmEligible(f){if(cfg.mailOnly)return false;let a=folders.find(x=>x.path===f);return !excluded(f)&&!['\\Sent','\\Drafts','\\Trash','\\Junk'].includes(a?.specialUse)&&!/(^|[/.])(спам|корзина|черновики|junk|trash|spam|drafts)$/i.test(f)}
async function enrichDaData(c){let data=await call('dadata',c.inn);c.dadataAt=Date.now();c.sources??={};for(let [k,v] of Object.entries(data||{})){if(v&&c.sources?.[k]?.source!=='Вручную'&&(!c[k]||(k==='name'&&CRM.weakName(c.name,c.inn)&&c.sources?.name?.source!=='Вручную')||(k==='region'&&(c.sources.region?.source==='По ИНН (предварительно)'||(!c.sources.region&&c.region===regionNames[c.inn.slice(0,2)]))))){c[k]=v;c.sources[k]={source:'DaData',date:new Date().toISOString()}}}await persist()}

let draggedMail=null;function mailMark(k,t){let e=el('span','','mailMark mark-'+k);let svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.7');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');let p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',({clip:'M21 11.5l-8.5 8.5a5 5 0 0 1-7-7L15 3.5a3 3 0 0 1 4.2 4.2l-9 9a1 1 0 0 1-1.4-1.4l8-8',external:'M7 17 17 7 M7 7h10v10',download:'M12 3v12 M7 10l5 5 5-5 M4 16v4h16v-4',forward:'M15 5l6 6-6 6 M21 11H10a6 6 0 0 0-6 6',star:'m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z'})[k]||iconPaths[k]);svg.append(p);e.append(svg,document.createTextNode(t));return e}function decorateMessage(d,m,f){d.draggable=true;d.ondragstart=e=>{draggedMail={folder:f,uid:m.uid,messageId:m.messageId};e.dataTransfer.setData('text/plain','SalesDesk mail');e.dataTransfer.effectAllowed='move'};d.ondragend=()=>{draggedMail=null};let answered=m.answered||(!isSent(f)&&replyIds.has(idNorm(m.messageId)));if(answered||m.flagged||m.forwarded)d.append(...[answered&&mailMark('reply','Отвечено'),m.forwarded&&mailMark('forward',''),m.flagged&&mailMark('star','')].filter(Boolean));d.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();document.querySelector('.mailContext')?.remove();let menu=el('div','','mailContext');for(let [label,flag,on] of [[m.seen?'Пометить непрочитанным':'Пометить прочитанным','\\Seen',!m.seen],[m.flagged?'Снять отметку важности':'Отметить важным','\\Flagged',!m.flagged]])menu.append(action(label,async()=>{menu.remove();await optimisticFlag(f,m,flag,on)}));menu.append(action('Переместить в другой аккаунт…',()=>chooseTransfer({folder:f,uid:m.uid,messageId:m.messageId},false)),action('Копировать в другой аккаунт…',()=>chooseTransfer({folder:f,uid:m.uid,messageId:m.messageId},true)));document.body.append(menu);menu.style.left=Math.min(e.clientX,innerWidth-menu.offsetWidth-8)+'px';menu.style.top=Math.min(e.clientY,innerHeight-menu.offsetHeight-8)+'px'}}
function enableDrop(b,t){b.ondragover=e=>{if(!draggedMail||draggedMail.folder===t)return;e.preventDefault();b.classList.add('dropTarget');e.dataTransfer.dropEffect='move'};b.ondragleave=()=>b.classList.remove('dropTarget');b.ondrop=e=>{e.preventDefault();b.classList.remove('dropTarget');let o=draggedMail;draggedMail=null;if(!o||o.folder===t)return;if(!confirm('Переместить письмо в «'+folderName(t)+'» на сервере?'))return;run(()=>move(o,t))}}document.addEventListener('click',e=>{if(!e.target.closest('.mailContext'))document.querySelector('.mailContext')?.remove()});document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelector('.mailContext')?.remove()});

if(navigator.platform.startsWith('Win'))document.documentElement.classList.add('windows');$('attach').replaceChildren(mailMark('clip',''));

$('prospects').onclick=()=>run(async()=>{store.prospects??={};const d=showBusiness('Предварительные контакты');d.append(el('p','Контакты без подтверждённого предприятия. Создайте предприятие (если найден один ИНН) или скройте.','preview'));const draw=()=>{d.querySelectorAll('.prospectRow').forEach(x=>x.remove());const items=Object.entries(store.prospects||{});if(!items.length){d.append(el('p','Нет предварительных контактов','prospectRow'));return}for(const [addr,p] of items){const row=el('div','','clientRow prospectRow');row.append(el('strong',(p.name?p.name+' ':'')+addr),el('small',(p.phones||[]).join(', ')));const inns=p.inns||[];if(inns.length===1){const make=el('button','Создать предприятие');make.type='button';make.onclick=()=>run(async()=>{const inn=inns[0];store.clients??={};const c=store.clients[inn]??={inn,name:(p.name||('ИНН '+inn)),region:'',contacts:[]};if(!(c.contacts||[]).includes(addr))(c.contacts??=[]).push(addr);if(!c.region)c.region=regionNames[String(inn||'').slice(0,2)]||'';delete store.prospects[addr];await persist();$('clients').onclick();setTimeout(()=>{const pnl=panels.get('Клиенты');const inp=pnl&&pnl.querySelector('.clientToolbar input');if(inp){inp.value=inn;inp.dispatchEvent(new Event('input'))}},60)});row.append(make)}else{row.append(el('small',inns.length?('Несколько ИНН: '+inns.join(', ')):'ИНН не найден'))}const hide=el('button','Скрыть');hide.type='button';hide.onclick=()=>run(async()=>{delete store.prospects[addr];await persist();draw()});row.append(hide);d.append(row)}};draw()});

function buildClientIndex(){const m=new Map();for(const c of Object.values(store.clients||{})){for(const a of (c.contacts||[]))m.set(String(a).toLowerCase(),c);}return m}
function regionFromAddress(a){let t=String(a||'').toLowerCase().replace(/ё/g,'е');if(/(?:^|[^а-я])омск(?:[^а-я]|$)/i.test(t))return regionNames['55'];return Object.values(regionNames).find(r=>t.includes(r.toLowerCase().replace(/ё/g,'е')))||''}function mailRegion(m,p){if(cfg.mailOnly)return null;let idx=globalThis.__cliIdx||(globalThis.__cliIdx=buildClientIndex());let mc=idx.get(String(m.address||'').toLowerCase());let matches=(mc&&mc.archived)?[]:(mc?[mc]:[]);let inns=p?.inns||(p?CRM.extract(p).inns:[]);let c=inns.length===1?(store.clients?.[inns[0]]||{inn:inns[0],region:regionNames[inns[0].slice(0,2)]}):matches.length===1?matches[0]:null;let inn=c?.inn||(inns.length===1?inns[0]:'');let innTag=inn?' · ИНН '+inn:'';if(!c){let ai=store.aiRegions&&store.aiRegions[String(m.address||'').toLowerCase()];if(ai&&ai.region){let mgr=assignedManager({region:ai.region});return {label:(mgr==='Александр'?'Моё':'Не моё · '+mgr)+' · '+ai.region+innTag+' (ИИ)',own:mgr==='Александр'}}let r=region(p);if(r)return {label:'Возможно моё · в письме регион '+r,own:true};if(inns.length>1)return {label:'Несколько ИНН · уточнить',own:false};if(inns.length===1)return {label:'ИНН '+inns[0]+' · нет в базе',own:false};return null}let manager=assignedManager(c);if(!c.region)return {label:'Регион не определён'+(inn?(' · ИНН '+inn):''),own:false};if(manager==='Александр')return {label:(store.clients?.[c.inn]?'Моё · ':'Возможно моё · клиент по адресу · ')+c.region+innTag,own:true};return {label:'Не моё · '+manager+' · '+c.region+innTag,own:false}}
function toast(message,error=false){let t=el('div',message,'toast49');if(error)t.classList.add('error');document.body.append(t);setTimeout(()=>t.remove(),error?12000:5000)}


const accountId=new URLSearchParams(location.search).get('account')==='mail'?'mail':'sales';
const otherId=accountId==='sales'?'mail':'sales';
const accountButton=id=>$(id==='sales'?'salesAccount':'mailAccount');
accountButton(accountId).classList.add('active');
accountButton(otherId).onclick=()=>run(async()=>{if($('send').disabled)throw Error('Дождитесь отправки письма');if($('compose').open){store.draft=draft();await persist();$('compose').close()}await call('switchAccount',otherId)});
let transferBusy=false;
async function transferMail(o,t,copy){if(transferBusy)return;transferBusy=true;try{let r=await call('transfer',o.folder,o.uid,t,o.messageId,copy);if(r.moved){delete store.bodies[key(o.folder,o.uid)];for(let group of [store.rows,store.indexRows])if(group?.[o.folder])group[o.folder]=group[o.folder].filter(x=>x.uid!==o.uid);if(folder===o.folder){rows=store.rows[folder]||[];selected=null;rev++;$('reader').replaceChildren(el('div','Письмо перемещено','empty'));render()}await persist()}toast(r.warning||(r.moved?'Письмо перемещено':'Письмо скопировано'),!!r.warning);await refresh()}finally{transferBusy=false}}
async function chooseTransfer(o,copy){document.querySelector('.mailContext')?.remove();let d=openContext((copy?'Копировать':'Переместить')+' в '+(otherId==='sales'?'Sales':'Mail.ru'));let ff=await call('otherFolders');for(let f of ff)d.append(action(f.path,async()=>{if(!copy&&!confirm('Переместить письмо на другой сервер?'))return;await transferMail(o,f.path,copy);d.remove();document.body.classList.remove('historyOpen')}))}
let targetLoading=false;accountButton(otherId).ondragover=e=>{if(!draggedMail)return;e.preventDefault();if(targetLoading||!$('accountTargets').hidden)return;targetLoading=true;call('otherFolders').then(ff=>{if(!draggedMail)return;let host=$('accountTargets');host.replaceChildren(el('small','Перенести в '+(otherId==='sales'?'Sales':'Mail.ru')));for(let f of ff){let b=el('button',f.path);b.ondragover=e=>{e.preventDefault();b.classList.add('dropTarget')};b.ondragleave=()=>b.classList.remove('dropTarget');b.ondrop=e=>{e.preventDefault();let o=draggedMail;draggedMail=null;host.hidden=true;if(o&&confirm('Переместить письмо на другой сервер?'))run(()=>transferMail(o,f.path,false))};host.append(b)}host.hidden=false}).catch(e=>toast(e.message,true)).finally(()=>targetLoading=false)};
document.addEventListener('dragend',()=>{$('accountTargets').hidden=true});

 
const pendingFlags=new Map();function applyPending(f,list){for(const m of list)for(const prop of ['seen','flagged']){let v=pendingFlags.get(JSON.stringify([f,m.uid,prop]));if(v)m[prop]=v.on;}}async function optimisticFlag(f,m,flag,on){let prop=flag==='\\Seen'?'seen':'flagged',k=JSON.stringify([f,m.uid,prop]),old=m[prop],previous=pendingFlags.get(k);function update(v){if(prop==='seen'&&m[prop]!==v)bumpFolderCount(f,v?-1:1);m[prop]=v;for(let g of [store.rows,store.indexRows])if(g[f]){for(let x of g[f])if(x.uid===m.uid)x[prop]=v;g[f]=g[f]}if(folder===f)render()}let entry={on};pendingFlags.set(k,entry);update(on);persist().catch(e=>status(e.message));entry.task=(previous?.task||Promise.resolve()).catch(()=>{}).then(()=>call('flag',f,m.uid,flag,on)).then(ok=>{if(!ok)throw Error('Сервер не подтвердил статус')});try{await entry.task}catch(e){if(pendingFlags.get(k)===entry)update(old);throw e}finally{if(pendingFlags.get(k)===entry)pendingFlags.delete(k);persist().catch(e=>status(e.message))}}function invoiceStatus(t){invoiceProgress=t;if(invoiceProgressNode)invoiceProgressNode.textContent=t;let q=$('statusQueue');if(q)q.textContent=t}
// One background job at a time; completed analysis is durable.
let workTimer,working=false,syncing=false,folderCursor=0;const work=new Map();
function enqueueRows(f,list){if(excluded(f))return;store.crmScanned??={};store.invoiceScanned??={};store.previewScanned??={};for(const m of list){let id=m.messageId||key(f,m.uid);let k=key(f,m.uid);if(!m.previewData&&store.previewScanned[k]?.id===id)m.previewData=store.previewScanned[k].data;let crm=!cfg.mailOnly&&crmEligible(f)&&!isSent(f)&&!store.crmScanned[id];let invoice=!cfg.mailOnly&&isSent(f)&&store.invoiceScanned[id]!==true;if(((crm||invoice)&&shouldAnalyze(f,m))||(!m.previewData&&f===folder))work.set(k,{f,m,id});}}
function savePreview(f,m,p){let k=key(f,m.uid),id=m.messageId||k;store.previewScanned??={};let data={text:(p.text||'').slice(0,500),attachments:p.attachments||[],messageId:p.messageId,inns:cfg.mailOnly?[]:CRM.extract(p).inns};m.previewData=data;store.previewScanned[k]={id,data};for(let g of [store.rows,store.indexRows])if(g[f]){let row=g[f].find(x=>x.uid===m.uid);if(row)row.previewData=data;g[f]=g[f]}return data}
function seedQueue(){for(let [f,list] of Object.entries({...store.indexRows,...store.rows}))enqueueRows(f,list)}
function scheduleWork(){if(queuePaused)return;if(workTimer||working||!work.size)return;workTimer=setTimeout(()=>{workTimer=null;processOne().catch(e=>status(e.message))},1500)}
async function processOne(){if(working)return;if(queuePaused){return}if(document.hidden){scheduleWork();return}if(composing()||busy||syncing||$('send').disabled){scheduleWork();return}let item=[...work.entries()].reduce((best,x)=>!best||new Date(x[1].m.date)>new Date(best[1].m.date)?x:best,null);if(!item)return;let [k,{f,m,id}]=item;work.delete(k);working=true;try{let p=body(f,m.uid)||await call('cachedBody',k);if(!p||m.messageId&&p.messageId!==m.messageId)p=await call('read',f,m.uid);let data=savePreview(f,m,p);if(!cfg.mailOnly&&crmEligible(f)&&!isSent(f)&&!store.crmScanned[id]){let ok=enrichClient(p,m,f);store.crmTries??={};store.crmTries[id]=(store.crmTries[id]||0)+1;if(ok||store.crmTries[id]>=3)store.crmScanned[id]=true;}if(!cfg.mailOnly&&cfg.aiClassify&&crmEligible(f)&&!isSent(f))enqueueAiClassify(m,p,id);if(!cfg.mailOnly&&isSent(f)&&store.invoiceScanned[id]!==true){let result=p.attachments?.some(a=>/\.pdf$/i.test(a.name))?await call('scanInvoices',f,m.uid,m.messageId):[];registerInvoices(result,{from:m.from,to:(m.to||[]).join(', '),sent:new Date(m.date).getTime()||Date.now()},m.messageId||id);if(!result.some(x=>x.error))store.invoiceScanned[id]=true;else invoiceStatus('Ошибка PDF; повтор при следующей синхронизации');}if(!cfg.mailOnly&&cfg.dadataEnabled){let c=Object.values(store.clients||{}).find(c=>c.contacts?.includes(m.address)&&CRM.validInn(c.inn)&&!c.archived&&!c.dadataAt);if(c)try{await enrichDaData(c)}catch(e){status(e.message)}}store.bodies[k]=p;for(let group of [store.rows,store.indexRows])if(group[f]){let row=group[f].find(x=>x.uid===m.uid);if(row)row.previewData=data;group[f]=group[f];}await persist();if(folder===f&&!composing())throttledRender();}finally{working=false;invoiceStatus('Очередь анализа: '+work.size);scheduleWork()}}
async function syncStep(){if(syncing||working||busy||composing()||$('send').disabled)return;syncing=true;{var ss=document.getElementById("statusSync");if(ss)ss.classList.add("on")}try{await refresh();let sent=(Date.now()-(store.__sentSync||0)<300000)?[]:folders.filter(x=>isSent(x.path)&&x.path!==folder);store.__sentSync=Date.now();for(let x of sent){let list=await call('messages',x.path);enqueueRows(x.path,list);store.indexRows[x.path]=list;store.rows[x.path]=list;}if(sent.length){rebuildReplies();reconcileOwners();if(activeWorkspace==='Счета')invoiceRedraw?.();}let targets=folders.filter(x=>x.path!==folder&&!excluded(x.path)&&!isSent(x.path));if(targets.length){let f=targets[folderCursor++%targets.length].path;let list=await call('messages',f);store.indexRows[f]=list;enqueueRows(f,list);if(isSent(f))rebuildReplies();await persist();}try{folders=await call('folders');renderFolders();updateUnreadTotal();}catch{}let iq=$('statusQueue');if(iq)iq.textContent='Очередь: '+work.size;}finally{syncing=false;{var ss=document.getElementById("statusSync");if(ss)ss.classList.remove("on")}scheduleWork()}}



window.addEventListener("error",e=>{try{console.error("SDERR",e.message,e.error&&e.error.stack)}catch{}});

{const mb=document.getElementById('railMoreBtn'),mp=document.getElementById('railMore');if(mb&&mp){mb.addEventListener('click',e=>{e.stopPropagation();mp.hidden=!mp.hidden});document.addEventListener('click',e=>{if(!mp.hidden&&!e.target.closest('#railMore,#railMoreBtn'))mp.hidden=true});document.addEventListener('keydown',e=>{if(e.key==='Escape')mp.hidden=true})}}

{const sb=document.getElementById('saveRegionManagers'),rb=document.getElementById('resetRegionManagers');if(sb)sb.addEventListener('click',()=>run(async()=>{const v=(document.getElementById('regionManagersValue')||{}).value||'';await call('save',Object.assign({},cfg,{regionManagers:v}));cfg=await call('settings');applyRegionManagers(cfg);const st=document.getElementById('regionManagersStatus');if(st)st.textContent='Сохранено '+new Date().toLocaleTimeString('ru-RU');toast('Регионы сохранены')}));if(rb)rb.addEventListener('click',()=>renderRegionManagersGrid())}

{const rm=[['mail','mail','Почта'],['invoices','invoice','Счета'],['clients','client','Организации'],['calendar','calendar','Календарь'],['railMoreBtn','more','Ещё']];for(const [id,k,label] of rm){const b=document.getElementById(id);if(b&&typeof decorateIcon==='function'&&iconPaths[k])decorateIcon(b,k,label)}}
let renderTimer=null;function throttledRender(){if(renderTimer)return;renderTimer=setTimeout(()=>{renderTimer=null;try{render()}catch(e){}},800)}
try{if(window.mailEvents&&window.mailEvents.on){window.mailEvents.on(function(){if(document.hidden)return;if(typeof composing==="function"&&composing())return;if(busy||syncing){scheduleWork()}else{refresh()}})}}catch(e){}
function shouldAnalyze(f,m){if(cfg.analyze==="all")return true;
if(cfg.analyze==="days"){const d=Number(cfg.analyzeDays||30)*86400000;return (Date.now()-new Date(m.date).getTime())<d;}
store.analyzeBase??={};const base=store.analyzeBase[f];
if(base===undefined){const arr=(store.rows[f]||[]).map(function(x){return x.uid});store.analyzeBase[f]=Math.max(0,...arr);return false;}
return m.uid>base;}
function buildClientIndex(){const m=new Map();for(const c of Object.values(store.clients||{})){for(const a of (c.contacts||[]))m.set(String(a).toLowerCase(),c);}return m}
function persist(onlyDraft=false){if(onlyDraft)return persistNow(true);clearTimeout(globalThis.__pT);globalThis.__pT=setTimeout(function(){try{persistNow(false)}catch(e){}},1200);return saveQueue}
let queuePaused=false;
try{const pq=document.getElementById("pauseQueue");if(pq)pq.addEventListener("click",function(){queuePaused=(queuePaused===false);pq.textContent=queuePaused?"Продолжить очередь":"Пауза очереди";status(queuePaused?"Очередь на паузе":"Очередь возобновлена")})}catch(e){}
try{const rf=document.getElementById("reanalyzeFolder");if(rf)rf.addEventListener("click",function(){run(async function(){const f=folder;const rows=store.rows[f]||[];store.crmScanned??={};store.invoiceScanned??={};for(const m of rows){const id=m.messageId||key(f,m.uid);delete store.crmScanned[id];delete store.invoiceScanned[id]}enqueueRows(f,rows);await persist();status("Переанализ папки: "+rows.length)})})}catch(e){}
try{const ep=document.getElementById("exportPayments");if(ep)ep.addEventListener("click",function(){run(async function(){const jn=store.paymentJournal||[];const rows=[["Дата","Сумма","Контрагент","Счёт"].join(";")];for(const x of jn)rows.push([String(x.date||""),String(x.amount||""),String(x.contractor||""),String(x.invoice||"")].join(";"));const ok=await call("invoiceExportCsv",rows.join(String.fromCharCode(10)));if(ok)status("Оплаты сохранены в CSV")})})}catch(e){}
try{window.addEventListener("beforeunload",function(){try{persistNow(false)}catch(e){}});document.addEventListener("visibilitychange",function(){if(document.hidden){try{persistNow(false)}catch(e){}}})}catch(e){}
function invLastNum(s){const m=String(s||"").match(/[0-9]+/g);return m?String(Number(m[m.length-1])):""}
function invMatch(a,b){const ka=invLastNum(a),kb=invLastNum(b);return !!(ka&&kb&&ka===kb)}
function normName(s){return String(s||"").toLowerCase().replace(/[^0-9a-zа-я]+/g," ").replace(/\b(ooo|ооо|ao|ао|оао|зао|пао|ип|llc|ltd)\b/g," ").replace(/\s+/g," ").trim()}
function nameMatch(a,b){const x=normName(a),y=normName(b);if(x.length===0||y.length===0)return false;return (x.indexOf(y)>=0)||(y.indexOf(x)>=0)}
