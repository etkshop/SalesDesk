const {app,BrowserWindow,ipcMain,safeStorage,dialog,Menu,shell}=require('electron');const fs=require('fs');const path=require('path');const {ImapFlow}=require('imapflow');const {simpleParser}=require('mailparser');const nodemailer=require('nodemailer');
const {AsyncLocalStorage}=require('node:async_hooks');const accountContext=new AsyncLocalStorage();const account=()=>accountContext.getStore()||'sales';const secondary=()=>account()==='mail';const profileDir=()=>app.getPath('userData')+(secondary()?'-mail-only':'');let win; const defaults={aiUrl:"https://api.provod.ai/v1/chat/completions",aiModel:"gpt-5-nano",aiPro:"gpt-5-mini",ecoIn:4000,ecoOut:1000,proIn:12000,proOut:3000,dayLimit:5,monthLimit:100,remindDays:3,senderName:"Шевченко Александр",personalFolder:"Шевченко",doneFolder:"Завершено",excluded:"Ордера",regions:"Санкт-Петербург\nЛенинградская область\nКрасноярский край\nСвердловская область\nХМАО\nКрым\nКировская область",interval:60,highlight:true,aiClassify:true}; const file=()=>path.join(profileDir(),'settings.json');
function settings(){try{let s=JSON.parse(fs.readFileSync(file()));try{s.password=safeStorage.decryptString(Buffer.from(s.secret,'base64'))}catch{s.password='';s.credentialsError=true}delete s.secret;return {...defaults,...s}}catch{return secondary()?{...defaults,senderName:'',personalFolder:'',doneFolder:'',imap:'imap.mail.ru',ip:993,itls:true,smtp:'smtp.mail.ru',sp:465,stls:true,days:14}: {...defaults}}}

const mailClient=require('./lib/mail-client').create({ImapFlow,getSettings:settings,accountKey:account,maxConnections:2});const imap=mailClient.imap;

const handle=(n,f)=>ipcMain.handle(n,async(e,id,...a)=>{if(!['sales','mail'].includes(id))return {error:'Неизвестный аккаунт'};return accountContext.run(id,async()=>{try{return {data:await f(...a)}}catch(e){return {error:e.message}}})});
const cacheFile=()=>path.join(profileDir(),'cache-v2.json');
function cache(){try{return JSON.parse(safeStorage.decryptString(fs.readFileSync(cacheFile())))}catch{return {}}}
const databases=new Map();function db(){let dir=profileDir();fs.mkdirSync(dir,{recursive:true});if(!databases.has(dir))databases.set(dir,require('./database').openDatabase(dir,safeStorage,secondary()));return databases.get(dir)}
handle('cacheGet',()=>db().load());handle('cachedBody',k=>db().body(k));handle('cachePut',data=>{db().patch(data);return true});
handle('settings' ,()=>{let s=settings();delete s.password;delete s.dadataSecret;s.mailOnly=secondary();return s});handle('save',s=>{if(!safeStorage.isEncryptionAvailable())throw Error('Шифрование недоступно');fs.mkdirSync(profileDir(),{recursive:true});let old=settings();let password=s.password||old.password;if(!password)throw Error('Введите пароль');delete s.password;delete s.credentialsError;let prev=JSON.parse(fs.existsSync(file())?fs.readFileSync(file(),'utf8'):'{}');if(s.dadataToken)s.dadataSecret=safeStorage.encryptString(s.dadataToken).toString('base64');else if(prev.dadataSecret)s.dadataSecret=prev.dadataSecret;delete s.dadataToken;s.secret=safeStorage.encryptString(password).toString('base64');fs.writeFileSync(file(),JSON.stringify(s));return true});
// Fetch under a read-only lock; release the connection before opening a dialog or application.
const attachmentJobs=new Map();const attachments=require('./lib/attachments').create({root:()=>path.join(profileDir(),'attachment-cache-v1'),tempDir:()=>app.getPath('temp')});







app.whenReady().then(()=>{attachments.cleanAttachmentViews();win=new BrowserWindow({width:1400,height:850,minWidth:900,minHeight:600,title:'SalesDesk',webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true}});win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault());win.webContents.session.setSpellCheckerLanguages(['ru','en-US'].filter(x=>win.webContents.session.availableSpellCheckerLanguages.includes(x)));win.webContents.on('context-menu',(_e,p)=>{let items=[];if(p.isEditable){for(let word of p.dictionarySuggestions||[])items.push({label:word,click:()=>win.webContents.replaceMisspelling(word)});items.push({role:'undo',label:'Отменить'},{role:'redo',label:'Повторить'},{type:'separator'},{role:'cut',label:'Вырезать',enabled:p.editFlags.canCut})}if(p.selectionText||p.isEditable)items.push({role:'copy',label:'Копировать',enabled:p.editFlags.canCopy});if(p.isEditable)items.push({role:'paste',label:'Вставить',enabled:p.editFlags.canPaste},{role:'pasteAndMatchStyle',label:'Вставить без форматирования'});if(items.length){items.push({role:'selectAll',label:'Выделить всё'});Menu.buildFromTemplate(items).popup({window:win})}});if(process.platform==='win32')win.setMenuBarVisibility(false);win.loadFile('index.html')});app.on('window-all-closed',()=>app.quit());
const {execFile}=require('child_process');const {inspectInvoices}=require('./lib/invoice-scan');const {escapeMail,attachmentName}=require('./lib/util');

handle('inspect',inspectInvoices);
const crypto=require('crypto');const aiFile=()=>path.join(profileDir(),'ai-key');const {ledger,saveLedger}=require('./lib/ai-ledger').create({profileDir,safeStorage,fs});require('./ipc/ai')({handle,settings,safeStorage,fs,crypto,ledger,saveLedger,aiFile,prices:require('./prices.json')});

const {matches,sameId}=require('./search');require('./ipc/search')({handle,settings,imap,matches,sameId});
handle('backup',async()=>{let r=await dialog.showSaveDialog(win,{defaultPath:'SalesDesk-backup-'+new Date().toISOString().slice(0,10)+'.json'});if(r.canceled)return false;fs.writeFileSync(r.filePath,safeStorage.encryptString(JSON.stringify(db().load())),{mode:0o600});return true});




let ddBusy=false;handle('dadata',async inn=>{if(!require('./crm').validInn(inn))throw Error('Некорректный ИНН');let s=settings();if(!s.dadataEnabled||!s.dadataSecret)throw Error('Подключите DaData в настройках');if(ddBusy)throw Error('Запрос уже выполняется');ddBusy=true;try{let fp=path.join(profileDir(),'dadata-usage.json'),day=new Date().toLocaleDateString('sv-SE'),u={day,count:0};try{let old=JSON.parse(fs.readFileSync(fp));if(old.day===day)u=old}catch{}let cap=Math.max(1,Math.min(1000,Number(s.dadataLimit)||100));if(u.count>=cap)throw Error('Дневной лимит DaData');u.count++;fs.writeFileSync(fp,JSON.stringify(u));let r=await fetch('https://suggestions.dadata.ru/suggestions/api/4_1/rs/findById/party',{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),headers:{Authorization:'Token '+safeStorage.decryptString(Buffer.from(s.dadataSecret,'base64')),'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({query:inn,branch_type:'MAIN'})});if(!r.ok)throw Error('HTTP '+r.status);let d=(await r.json()).suggestions?.find(x=>x.data?.inn===inn)?.data;if(!d)return {};return {name:d.name?.short_with_opf||d.name?.full_with_opf,kpp:d.kpp,ogrn:d.ogrn,address:d.address?.value,region:d.address?.data?.region_with_type,manager:d.management?.name,okved:d.okved,registryStatus:d.state?.status}}finally{ddBusy=false}});

const invoiceCustomization=require('./invoice-customization');require('./ipc/invoices')({handle,db,invoiceCustomization});
require('./ipc/mail-actions')({handle,imap,accountContext,secondary});
require('./ipc/mail-read')({handle,imap,attachments,settings,secondary});
require('./ipc/mail-ops')({handle,imap,attachments,attachmentJobs,inspectInvoices,settings,secondary,account,accountContext,profileDir,safeStorage,dialog,shell,fs,path,nodemailer,getWin:()=>win,escapeMail,attachmentName,app});