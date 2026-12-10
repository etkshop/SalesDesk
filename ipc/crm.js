// IPC-домен: CRM/DaData и резервная копия.
module.exports = function installCrm({ handle, db, dialog, safeStorage, fs, path, profileDir, settings, getWin }) {
  handle('backup',async()=>{let r=await dialog.showSaveDialog(getWin(),{defaultPath:'SalesDesk-backup-'+new Date().toISOString().slice(0,10)+'.json'});if(r.canceled)return false;fs.writeFileSync(r.filePath,safeStorage.encryptString(JSON.stringify(db().load())),{mode:0o600});return true});
  handle('restoreBackup',async()=>{
    let r=await dialog.showOpenDialog(getWin(),{properties:['openFile'],filters:[{name:'JSON',extensions:['json']}]});
    if(r.canceled)return false;
    let data=JSON.parse(safeStorage.decryptString(fs.readFileSync(r.filePaths[0])));
    db().patch(data);
    return true;
  });
  let ddBusy=false;handle('dadata',async inn=>{if(!require('../crm').validInn(inn))throw Error('Некорректный ИНН');let s=settings();if(!s.dadataEnabled||!s.dadataSecret)throw Error('Подключите DaData в настройках');if(ddBusy)throw Error('Запрос уже выполняется');ddBusy=true;try{let fp=path.join(profileDir(),'dadata-usage.json'),day=new Date().toLocaleDateString('sv-SE'),u={day,count:0};try{let old=JSON.parse(fs.readFileSync(fp));if(old.day===day)u=old}catch{}let cap=Math.max(1,Math.min(1000,Number(s.dadataLimit)||100));if(u.count>=cap)throw Error('Дневной лимит DaData');u.count++;fs.writeFileSync(fp,JSON.stringify(u));let r=await fetch('https://suggestions.dadata.ru/suggestions/api/4_1/rs/findById/party',{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),headers:{Authorization:'Token '+safeStorage.decryptString(Buffer.from(s.dadataSecret,'base64')),'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({query:inn,branch_type:'MAIN'})});if(!r.ok)throw Error('HTTP '+r.status);let d=(await r.json()).suggestions?.find(x=>x.data?.inn===inn)?.data;if(!d)return {};return {name:d.name?.short_with_opf||d.name?.full_with_opf,kpp:d.kpp,ogrn:d.ogrn,address:d.address?.value,region:d.address?.data?.region_with_type,manager:d.management?.name,okved:d.okved,registryStatus:d.state?.status}}finally{ddBusy=false}});
};