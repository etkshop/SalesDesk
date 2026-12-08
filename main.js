const {app,BrowserWindow,ipcMain,safeStorage,dialog,Menu,shell}=require('electron');const fs=require('fs');const path=require('path');const {ImapFlow}=require('imapflow');const {simpleParser}=require('mailparser');const nodemailer=require('nodemailer');
const {AsyncLocalStorage}=require('node:async_hooks');const accountContext=new AsyncLocalStorage();const account=()=>accountContext.getStore()||'sales';const secondary=()=>account()==='mail';const profileDir=()=>app.getPath('userData')+(secondary()?'-mail-only':'');let win; const defaults={aiUrl:"https://api.provod.ai/v1/chat/completions",aiModel:"gpt-5-nano",aiPro:"gpt-5-mini",ecoIn:4000,ecoOut:1000,proIn:12000,proOut:3000,dayLimit:5,monthLimit:100,remindDays:3,noReplyDays:5,senderName:"Шевченко Александр",personalFolder:"Шевченко",doneFolder:"Завершено",excluded:"Ордера",regions:"Санкт-Петербург\nЛенинградская область\nКрасноярский край\nСвердловская область\nХМАО\nКрым\nКировская область",interval:60,analyze:"new",analyzeDays:30,payAutoApply:false,highlight:true,aiClassify:true,shipEnabled:false,shipSubject:'Заказ отгружен',shipBody:'Здравствуйте! Ваш заказ по счёту № {number} отгружен, УПД во вложении.',regionManagers:''}; const file=()=>path.join(profileDir(),'settings.json');
function settings(){try{let s=JSON.parse(fs.readFileSync(file()));try{s.password=safeStorage.decryptString(Buffer.from(s.secret,'base64'))}catch{s.password='';s.credentialsError=true}delete s.secret;return {...defaults,...s}}catch{return secondary()?{...defaults,senderName:'',personalFolder:'',doneFolder:'',imap:'imap.mail.ru',ip:993,itls:true,smtp:'smtp.mail.ru',sp:465,stls:true,days:14}: {...defaults}}}

const mailClientFactory=require('./lib/mail-client');
const mailClient=mailClientFactory.create({ImapFlow,getSettings:settings,accountKey:account,maxConnections:2});const imap=mailClient.imap;
function liteSettings(){try{const p=path.join(app.getPath('userData')+'-mail-only','settings.json');const s=JSON.parse(fs.readFileSync(p));s.password=safeStorage.decryptString(Buffer.from(s.secret,'base64'));return s}catch{return null}}
const liteClient=mailClientFactory.create({ImapFlow,getSettings:()=>{const s=liteSettings();if(!s||!s.user)throw Error('Второй ящик не настроен (настройте Mail.ru в отдельном профиле)');return {imap:s.imap,ip:s.ip,itls:s.itls,user:s.user,password:s.password}},accountKey:()=>'__lite',maxConnections:1});

const handle=(n,f)=>ipcMain.handle(n,async(e,id,...a)=>{if(!['sales','mail'].includes(id))return {error:'Неизвестный аккаунт'};return accountContext.run(id,async()=>{try{return {data:await f(...a)}}catch(e){return {error:e.message}}})});
const cacheFile=()=>path.join(profileDir(),'cache-v2.json');
function cache(){try{return JSON.parse(safeStorage.decryptString(fs.readFileSync(cacheFile())))}catch{return {}}}
const databases=new Map();function db(){let dir=profileDir();fs.mkdirSync(dir,{recursive:true});if(!databases.has(dir))databases.set(dir,require('./database').openDatabase(dir,safeStorage,secondary()));return databases.get(dir)}
// Fetch under a read-only lock; release the connection before opening a dialog or application.
const attachmentJobs=new Map();const attachments=require('./lib/attachments').create({root:()=>path.join(profileDir(),'attachment-cache-v1'),tempDir:()=>app.getPath('temp')});







app.whenReady().then(()=>{attachments.cleanAttachmentViews();win=new BrowserWindow({width:1400,height:850,minWidth:900,minHeight:600,title:'SalesDesk',webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true}});win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault());win.webContents.session.setSpellCheckerLanguages(['ru','en-US'].filter(x=>win.webContents.session.availableSpellCheckerLanguages.includes(x)));win.webContents.on('context-menu',(_e,p)=>{let items=[];if(p.isEditable){for(let word of p.dictionarySuggestions||[])items.push({label:word,click:()=>win.webContents.replaceMisspelling(word)});items.push({role:'undo',label:'Отменить'},{role:'redo',label:'Повторить'},{type:'separator'},{role:'cut',label:'Вырезать',enabled:p.editFlags.canCut})}if(p.selectionText||p.isEditable)items.push({role:'copy',label:'Копировать',enabled:p.editFlags.canCopy});if(p.isEditable)items.push({role:'paste',label:'Вставить',enabled:p.editFlags.canPaste},{role:'pasteAndMatchStyle',label:'Вставить без форматирования'});if(items.length){items.push({role:'selectAll',label:'Выделить всё'});Menu.buildFromTemplate(items).popup({window:win})}});if(process.platform==='win32')win.setMenuBarVisibility(false);win.loadFile('index.html')});app.on('window-all-closed',()=>app.quit());
const {execFile}=require('child_process');const {inspectInvoices}=require('./lib/invoice-scan');const {escapeMail,attachmentName}=require('./lib/util');

const crypto=require('crypto');const aiFile=()=>path.join(profileDir(),'ai-key');const {ledger,saveLedger}=require('./lib/ai-ledger').create({profileDir,safeStorage,fs});require('./ipc/ai')({handle,settings,safeStorage,fs,crypto,ledger,saveLedger,aiFile,prices:require('./prices.json')});

const {matches,sameId}=require('./search');require('./ipc/search')({handle,settings,imap,matches,sameId});





const invoiceCustomization=require('./invoice-customization');require('./ipc/invoices')({handle,db,invoiceCustomization,dialog,getWin:()=>win,fs});
require('./ipc/mail-actions')({handle,imap,accountContext,secondary});
require('./ipc/mail-read')({handle,imap,attachments,settings,secondary});
require('./ipc/mail-ops')({handle,imap,attachments,attachmentJobs,inspectInvoices,settings,secondary,account,accountContext,profileDir,safeStorage,dialog,shell,fs,path,nodemailer,getWin:()=>win,escapeMail,attachmentName,app});
require('./ipc/cache')({handle,db});
require('./ipc/settings')({handle,settings,safeStorage,fs,profileDir,file,secondary});
require('./ipc/crm')({handle,db,dialog,safeStorage,fs,path,profileDir,settings,getWin:()=>win});
require('./ipc/misc')({handle,inspectInvoices});
require('./ipc/lite')({handle,lite:{client:liteClient.imap,configured:()=>{try{const s=liteSettings();return !!(s&&s.user)}catch{return false}}},imap});
require('./ipc/payments')({handle});function startIdle(){if(secondary())return;const s=settings();if(s.user&&s.password){}else{return}
const c=new ImapFlow({host:s.imap,port:Number(s.ip),secure:s.itls,auth:{user:s.user,pass:s.password},logger:false,connectionTimeout:20000,greetingTimeout:15000,socketTimeout:0});let done=false;
c.on("error",function(){});c.on("close",function(){if(done===false)setTimeout(startIdle,20000)});
(async function(){try{await c.connect();await c.mailboxOpen("INBOX");c.on("exists",function(d){try{if(win&&win.isDestroyed()===false)win.webContents.send("mail:new",{folder:"INBOX",count:(d&&d.count)||0})}catch(e){}})}catch(e){try{c.close()}catch(_){}setTimeout(startIdle,20000)}})()}
app.whenReady().then(function(){setTimeout(startIdle,4000)});
