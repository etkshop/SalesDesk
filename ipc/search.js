// IPC-домен: серверный поиск по папкам.
module.exports = function installSearch({ handle, settings, imap, matches, sameId }) {
handle('searchMail',async(query,number=false,messageId=null)=>imap(async c=>{
 let s=settings(),out=[],errors=[],scanned=0;let excluded=(s.excluded||'').split('\n').map(x=>x.trim()).filter(Boolean);
 let folders=(await c.list()).sort((a,b)=>Number(b.specialUse==='\\Sent')-Number(a.specialUse==='\\Sent'));
 for(let f of folders){if(f.flags?.has('\\Noselect')||excluded.some(x=>f.path===x||f.path.endsWith((f.delimiter||'/')+x)))continue;let lock;
 try{lock=await c.getMailboxLock(f.path,{readOnly:true});let base={all:true};let ids=new Set();
 if(number){for(let uid of await c.search(base,{uid:true})||[])ids.add(uid)}else{for(let term of [query])for(let uid of await c.search({...base,or:[{subject:term},{body:term}]},{uid:true})||[])ids.add(uid)}
 if(messageId){try{for(let uid of await c.search({header:{'message-id':messageId}},{uid:true})||[])ids.add(uid)}catch(e){errors.push(f.path+': '+e.message)}}
 let list=[...ids];for(let j=0;j<list.length;j+=200){for await(let x of c.fetch(list.slice(j,j+200),{uid:true,envelope:true,flags:true,bodyStructure:number},{uid:true})){scanned++;let e=x.envelope||{};let names=[];function walk(p){if(!p)return;for(let v of [p.parameters?.name,p.dispositionParameters?.filename])if(v)names.push(v);for(let child of p.childNodes||[])walk(child)}walk(x.bodyStructure);if(number&&!sameId(e.messageId,messageId)&&!matches(query,[e.subject,...names].join(' '),true))continue;out.push({folder:f.path,uid:x.uid,messageId:e.messageId,subject:e.subject||'(Без темы)',from:e.from?.[0]?.name||e.from?.[0]?.address||'',address:e.from?.[0]?.address||'',to:(e.to||[]).map(a=>a.address).filter(Boolean),date:e.date,seen:x.flags?.has('\\Seen')||false})}}
 if(number){try{let term=query.match(/\d+$/)?.[0]||query;let hits=await c.search({...base,body:term},{uid:true});if(hits?.length)for await(let x of c.fetch(hits,{uid:true,envelope:true,flags:true},{uid:true})){if(out.some(r=>r.folder===f.path&&r.uid===x.uid))continue;let e=x.envelope||{};out.push({folder:f.path,uid:x.uid,messageId:e.messageId,subject:e.subject||'(Без темы)',from:e.from?.[0]?.name||e.from?.[0]?.address||'',address:e.from?.[0]?.address||'',to:(e.to||[]).map(a=>a.address).filter(Boolean),date:e.date,seen:x.flags?.has('\\Seen')||false})}}catch(e){errors.push(f.path+': '+e.message)}}
 }catch(e){errors.push(f.path+': '+e.message)}finally{lock?.release()}}
 return {rows:out.sort((a,b)=>new Date(b.date)-new Date(a.date)),errors,scanned}}));
};
