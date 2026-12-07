// UI настроек счетов и фоновая ИИ-классификация контакта.
// Глобальные функции; подключается перед renderer.js, используется из renderer.js.
// ---- Настройки инвойсов: правила «номенклатура → текст + вложение» ----
async function loadInvoiceCustomizations(){
  try{const list=await call('invoiceCustomizationList');return Array.isArray(list)?list:[]}
  catch(error){console.error('Загрузка настроек инвойсов:',error);return []}
}
async function saveInvoiceCustomization(item){
  try{return await call('invoiceCustomizationSave',item)}
  catch(error){console.error('Сохранение правила счёта:',error);throw error}
}
async function deleteInvoiceCustomization(id){
  try{return await call('invoiceCustomizationDelete',id)}
  catch(error){console.error('Удаление правила счёта:',error);throw error}
}
function renderInvoiceCustomizationSettings(){
  const container=document.getElementById('invoiceCustomizationList');
  if(!container)return;
  const status=document.getElementById('invoiceCustomizationStatus');
  loadInvoiceCustomizations().then(list=>{
    container.replaceChildren();
    if(!Array.isArray(list)||!list.length){
      container.append(el('p','Правил пока нет. Нажмите «Добавить правило».'));
      if(status)status.textContent='';
      return;
    }
    list.forEach((setting,index)=>{
      const card=el('div','','invoice-customization-item');
      card.append(el('h4','Правило #'+(index+1)+(setting.enabled===false?' · выключено':'')));
      card.append(el('p','Номенклатура: '+(setting.itemNames||'не задана')));
      card.append(el('p','Текст: '+(setting.insertionText||'не задан')));
      card.append(el('p','Вложение: '+(setting.attachmentFile||'не выбрано')));
      const edit=el('button','Изменить');edit.type='button';
      edit.onclick=()=>openInvoiceSettingDialog(setting);
      const del=el('button','Удалить');del.type='button';
      del.onclick=()=>{if(!confirm('Удалить правило?'))return;deleteInvoiceCustomization(setting.id).then(()=>{toast('Правило удалено');renderInvoiceCustomizationSettings()}).catch(e=>toast(e.message,true))};
      card.append(edit,del);
      container.append(card);
    });
    if(status)status.textContent='Всего правил: '+list.length;
  }).catch(error=>{
    container.replaceChildren(el('p','Ошибка загрузки настроек: '+error.message));
  });
}
function openInvoiceSettingDialog(setting){
  const item=setting?{...setting}:{id:null,enabled:true,itemNames:'',insertionText:'',attachmentFile:''};
  const d=el('dialog');d.id='invoiceSettingDialog';
  const form=el('form','','invoice-customization-form');
  const enabledLabel=el('label');const enabled=el('input');enabled.type='checkbox';enabled.checked=item.enabled!==false;
  enabledLabel.append(enabled,document.createTextNode(' Включить правило'));
  const namesLabel=el('label','Номенклатура (построково или через запятую)');
  const names=el('textarea');names.rows=4;names.value=item.itemNames||'';names.placeholder='Например: КВТ-1,14-2,5/160; ВК49-160А У3 220В ЭТК';
  namesLabel.append(names);
  const textLabel=el('label','Текст, добавляемый в письмо');
  const text=el('textarea');text.rows=4;text.value=item.insertionText||'';textLabel.append(text);
  const fileLabel=el('label','Прикрепляемый файл');
  const fileRow=el('div','','clientToolbar');
  const file=el('input');file.type='text';file.value=item.attachmentFile||'';file.placeholder='Путь к документу';
  const pick=el('button','Выбрать…');pick.type='button';
  pick.onclick=async()=>{try{const paths=await call('pick');if(paths&&paths[0])file.value=paths[0]}catch(error){toast(error.message,true)}};
  fileRow.append(file,pick);fileLabel.append(fileRow);
  const testLabel=el('label','Проверка по образцу счёта');
  const testArea=el('textarea');testArea.rows=3;testArea.placeholder='Вставьте фрагмент счёта или список позиций';
  const testBtn=el('button','Проверить');testBtn.type='button';
  const testOut=el('p');testOut.className='preview';
  testBtn.onclick=()=>{testOut.textContent=checkInvoiceSample(testArea.value,names.value)?'Совпадение: письмо получит текст и вложение':'Совпадений нет'};
  testLabel.append(testArea,testBtn,testOut);
  const actions=el('div','','actions');
  const save=el('button','Сохранить','primary');save.type='submit';
  const cancel=el('button','Отмена');cancel.type='button';cancel.onclick=()=>{d.close();d.remove()};
  actions.append(save,cancel);
  form.append(enabledLabel,namesLabel,textLabel,fileLabel,testLabel,actions);
  form.onsubmit=async(event)=>{event.preventDefault();save.disabled=true;try{
    await saveInvoiceCustomization({id:item.id,enabled:enabled.checked,itemNames:names.value.trim(),insertionText:text.value.trim(),attachmentFile:file.value.trim()});
    d.close();d.remove();toast('Правило сохранено');renderInvoiceCustomizationSettings();
  }catch(error){toast('Ошибка: '+error.message,true);save.disabled=false}};
  d.append(el('h3','Правило для счёта'),form);
  d.addEventListener('close',()=>d.remove());
  document.body.append(d);d.showModal();names.focus();
}
const invoiceAddButton=document.getElementById('addInvoiceSetting');
if(invoiceAddButton)invoiceAddButton.addEventListener('click',()=>openInvoiceSettingDialog(null));
const invoiceConfigButton=document.getElementById('config');
if(invoiceConfigButton)invoiceConfigButton.addEventListener('click',()=>{setTimeout(renderInvoiceCustomizationSettings,60)});

// ---- Фоновая ИИ-классификация контакта (по выжимке локального парсера, без истории) ----
window.addEventListener('error',event=>{try{toast('Ошибка: '+((event&&event.message)||'сбой'),true)}catch{}});
function validRegionName(value){let t=String(value||'').toLowerCase().replace(/ё/g,'е');t=t.replace(/^(республика|респ|г|обл|край)[ .]*/,'');t=t.replace(/[ ]*(республика|область|край|ао)$/,'');t=t.trim();if(!t)return '';for(const name of Object.values(regionNames)){let n=name.toLowerCase().replace(/ё/g,'е');n=n.replace(/^(республика|респ|г|обл|край)[ .]*/,'');n=n.replace(/[ ]*(республика|область|край|ао)$/,'');n=n.trim();if(n===t)return name}return ''}
function buildContactDigest(m,p){let x=CRM.extract(p);let text=String((p&&p.text)||'').split(String.fromCharCode(10)).join(' ').split(String.fromCharCode(13)).join(' ').split(String.fromCharCode(9)).join(' ').replace(/ +/g,' ').trim().slice(0,900);return {from:(p&&p.contact&&p.contact.name)||m.from||'',address:m.address||'',subject:m.subject||'',company:(x.fields&&x.fields.name)||'',addr:(x.fields&&x.fields.address)||'',inns:x.inns||[],phones:x.phones||[],docs:((p&&p.requisites)||[]).map(d=>d.name).filter(Boolean).slice(0,5),body:text}}
function applyAiClassification(m,p,res){if(!res||res.skip)return;let region=validRegionName(res.region);if(!region)return;let addr=String(m.address||'').toLowerCase();let x=CRM.extract(p);let inn=(x.inns.length===1?x.inns[0]:(CRM.validInn(String(res.inn||''))?String(res.inn):''));store.aiRegions??={};store.clients??={};if(inn){let c=store.clients[inn]??={inn,name:res.company||('ИНН '+inn),contacts:[]};if(!c.region){c.region=region;c.sources??={};c.sources.region={source:'AI',date:new Date().toISOString()}}if(addr&&!(c.contacts||[]).includes(addr))(c.contacts??=[]).push(addr);if(res.company&&CRM.weakName(c.name,inn))c.name=res.company}if(addr)store.aiRegions[addr]={region,company:res.company||'',inn,at:Date.now()};persist().catch(()=>{})}
async function aiFallbackForMessage(m,p,id){store.aiClassified??={};store.aiRegions??={};if(store.aiClassified[id])return;let x=CRM.extract(p);let inn=x.inns.length===1?x.inns[0]:'';let known=inn?store.clients?.[inn]:null;let addr=String(m.address||'').toLowerCase();let ai=store.aiRegions[addr];if((known&&known.region)||(ai&&ai.region)){store.aiClassified[id]=true;return}let res;try{res=await Promise.race([call('aiClassifyContact',buildContactDigest(m,p)),new Promise((_,reject)=>setTimeout(()=>reject(Error('таймаут')),25000))])}catch(error){console.warn('AI classify:',error.message);return}store.aiClassified[id]=true;if(res&&!res.skip)applyAiClassification(m,p,res)}

// Ручной запуск ИИ-определения клиента для открытого письма.
async function classifyContactNow(m,p){
  try{
    const res=await call('aiClassifyContact',buildContactDigest(m,p));
    if(!res||res.skip){toast('ИИ: '+((res&&res.reason)||'недоступно'),true);return}
    applyAiClassification(m,p,res);
    if(typeof render==='function')render();
    toast('Клиент определён через ИИ');
  }catch(error){toast('Ошибка ИИ: '+error.message,true)}
}

// Низкоприоритетная очередь ИИ-классификации — не блокирует разбор почты.
const aiQueue=[];
let aiRunning=false;
function enqueueAiClassify(m,p,id){aiQueue.push({m,p,id});scheduleAi();}
function scheduleAi(){if(aiRunning||!aiQueue.length)return;setTimeout(runAiOne,1500);}
async function runAiOne(){
  if(aiRunning)return;
  const item=aiQueue.shift();
  if(!item)return;
  aiRunning=true;
  try{
    if(typeof composing==='function'&&composing()){aiQueue.unshift(item);return}
    await aiFallbackForMessage(item.m,item.p,item.id);
  }catch(error){console.warn('AI queue:',error.message)}
  finally{aiRunning=false;if(aiQueue.length)scheduleAi()}
}

// Командная палитра (Ctrl/Cmd+K): быстрые действия + поиск по всем папкам.
let paletteEl=null;
function closePalette(){if(paletteEl){paletteEl.remove();paletteEl=null}}
function openPalette(){
  if(paletteEl){closePalette();return}
  paletteEl=el('div','','palette');
  const input=el('input');input.className='palette-input';input.placeholder='Команда или поиск…';
  const list=el('div','','palette-list');
  paletteEl.append(input,list);
  const actions=[
    ['Написать письмо',()=>compose()],
    ['Входящие',()=>load('INBOX')],
    ['Счета',()=>$('invoices').onclick()],
    ['Организации',()=>$('clients').onclick()],
    ['Настройки',()=>$('config').onclick()],
    ['Расходы AI',()=>$('usage').onclick()],
    ['Предварительные контакты',()=>$('prospects').onclick()]
  ];
  const draw=()=>{
    list.replaceChildren();
    const q=input.value.trim();
    const ql=q.toLowerCase();
    const items=actions.filter(a=>!ql||a[0].toLowerCase().includes(ql));
    if(!items.length&&!q)items.push(['—',()=>{}]);
    for(const [label,fn] of items){const b=el('button',label);b.type='button';b.onclick=()=>{closePalette();run(()=>fn())};list.append(b)}
    if(q){const b=el('button','Искать «'+q+'» во всех папках');b.type='button';b.onclick=()=>{closePalette();$('search').value=q;run(()=>globalSearch(q))};list.append(b)}
  };
  input.oninput=draw;
  input.onkeydown=(e)=>{if(e.key==='Escape')closePalette();if(e.key==='Enter'){const first=list.querySelector('button');if(first)first.click()}};
  paletteEl.onclick=(e)=>{if(e.target===paletteEl)closePalette()};
  document.body.append(paletteEl);
  draw();input.focus();
}

// Напоминания по счетам (просроченные «Ожидает оплаты»).
function renderReminders(d){
  const now=Date.now();
  const items=Object.values(store.invoices||{}).filter(i=>i.state==='Ожидает оплаты'&&i.due&&i.due<=now).sort((a,b)=>a.due-b.due);
  d.append(el('p','Просрочено счетов: '+items.length,'preview'));
  if(!items.length)d.append(el('p','Просроченных счетов нет'));
  for(const i of items){
    const row=el('div','','clientRow');
    row.append(el('strong',i.number+' · '+i.buyer),el('small','Сумма: '+Number(i.sum||0).toLocaleString('ru-RU')+' ₽ · напоминание с '+new Date(i.due).toLocaleDateString('ru-RU')+' · '+ownerOf(i)));
    const b=el('button','Переписка');b.type='button';b.onclick=()=>{if(typeof invoiceSearch==='function')invoiceSearch(i)};
    row.append(b);
    d.append(row);
  }
}
function openReminders(){const d=showBusiness('Напоминания по счетам');renderReminders(d)}
{const btn=document.getElementById('reminders');if(btn)btn.addEventListener('click',()=>run(()=>openReminders()));}

// Сопоставление образца счёта со списком номенклатуры правила (для предпросмотра).
function checkInvoiceSample(text,itemNames){
  const hay=String(text||'').toLowerCase();
  if(!hay)return false;
  return String(itemNames||'').split(String.fromCharCode(10)).join(',').split(/[,;]+/).map(s=>s.trim()).filter(Boolean).some(n=>hay.includes(n.toLowerCase()));
}

// Лёгкий второй ящик (etk2001): только приём/чтение/перенос в Sales.
function openLite(){
  const d=showBusiness('Второй ящик (etk2001)');
  d.append(el('p','Только приём (без обработки). Переносите нужные письма в Sales — там они индексируются и анализируются.','preview'));
  const toolbar=el('div','','clientToolbar');
  const folderSel=el('select');
  const reload=el('button','Обновить');reload.type='button';
  const list=el('div','','clientList');
  const detail=el('div','','clientDetail');
  const grid=el('div','','clientGrid');grid.append(list,detail);
  toolbar.append(folderSel,reload);
  d.append(toolbar,grid);
  const load=async()=>{
    list.replaceChildren(el('p','Загрузка…'));
    try{
      const ms=await call('liteMessages',folderSel.value);
      list.replaceChildren();
      if(!ms.length)list.append(el('p','Нет писем'));
      for(const m of ms){
        const b=el('button','','clientRow');b.type='button';
        b.append(el('strong',m.subject||'(Без темы)'),el('small',(m.from||'')+' · '+(m.date?new Date(m.date).toLocaleString('ru-RU'):'')));
        b.onclick=()=>show(m);
        list.append(b);
      }
    }catch(error){list.replaceChildren(el('p',error.message))}
  };
  const show=async(m)=>{
    detail.replaceChildren(el('p','Загрузка…'));
    try{
      const p=await call('liteRead',folderSel.value,m.uid);
      const pre=el('pre');pre.textContent=p.text||'';
      const mv=el('button','→ Переместить в Sales');mv.type='button';
      mv.onclick=()=>run(async()=>{await call('liteMoveToSales',folderSel.value,m.uid,'INBOX');toast('Письмо перенесено в Sales (Входящие)');detail.replaceChildren(el('p','Перенесено'));await load()});
      detail.replaceChildren(el('h3',p.subject||m.subject||''),el('p','От: '+(p.from||m.from||'')),mv,pre);
    }catch(error){detail.replaceChildren(el('p',error.message))}
  };
  folderSel.onchange=load;
  reload.onclick=()=>run(load);
  call('liteFolders').then(fs=>{
    folderSel.replaceChildren(...fs.map(f=>new Option(f.name||f.path,f.path)));
    const inbox=fs.find(f=>/inbox|входящ/i.test((f.name||'')+' '+(f.path||'')));
    if(inbox)folderSel.value=inbox.path;
    return load();
  }).catch(error=>{list.replaceChildren(el('p',error.message))});
}
{const b=document.getElementById('litemail');if(b)b.addEventListener('click',()=>run(()=>openLite()));}
