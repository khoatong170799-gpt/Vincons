function dataURL(blob){
 return new Promise((resolve,reject)=>{
  const reader=new FileReader()
  reader.onload=()=>resolve(reader.result)
  reader.onerror=()=>reject(reader.error)
  reader.readAsDataURL(blob)
 })
}
async function saveFile(blob,name,folder=false){
 if(window.VinconsFiles?.begin){
  if(!VinconsFiles.begin())throw Error('Hãy hoàn tất lần lưu trước.')
  try{
   for(let i=0;i<blob.size;i+=393216){
    const data=await dataURL(blob.slice(i,i+393216))
    if(!VinconsFiles.append(data.slice(data.indexOf(',')+1)))throw Error('Không thể ghi tệp.')
   }
   if(folder){
    const saved=await new Promise(resolve=>{
     window.reportWritten=resolve
     if(!VinconsFiles.writeReport(name,blob.size))resolve(false)
    })
    if(!saved)throw Error('Không thể ghi vào thư mục đã chọn.')
   }else if(!VinconsFiles.finish(name,blob.size))throw Error('Không thể lưu tệp.')
  }catch(e){VinconsFiles.cancel();throw e}
 }else if(window.VinconsFiles){
  const data=await dataURL(blob)
  if(!VinconsFiles.save(name,data.slice(data.indexOf(',')+1)))throw Error('Chưa thể lưu. Hãy thử lại.')
 }else{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download=name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 }
}
const teamBaseKey=k=>['team.members','team.contacts.v1','team.assignments.v1','team.ranks','team.overtime.v1',productionBaseKey].includes(k)||
 /^(team\.work|team\.v1\.[a-zA-Z0-9-]+)\.\d{4}-\d{2}-\d{2}$/.test(k)
const scopedRecord=k=>k.match(/^vincons\.team\.([a-f0-9-]{36})\.(.+)$/)
function validKey(k,catalog=teams()){
 const scoped=scopedRecord(k)
 if(scoped)return catalog.some(team=>team.id===scoped[1])&&teamBaseKey(scoped[2])
 return teamBaseKey(k)||[personalOTKey,'personal.reconcile.v1'].includes(k)||/^soCong\.v1\.\d{4}-\d{2}-\d{2}$/.test(k)
}
async function fundRecords(write,id=activeTeam){
 const db=await openFunds(id)
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('rounds',write?'readwrite':'readonly')
  const store=tx.objectStore('rounds')
  const req=store.getAll()
  if(write)req.onsuccess=()=>write(store)
  tx.oncomplete=()=>resolve(req.result)
  tx.onabort=()=>reject(tx.error)
 })
}
async function exportBook(){
 const catalog=teams()
 if(catalog.some(team=>JSON.parse(localStorage.getItem(teamKey('team.members',team.id))||'[]').some(p=>p.identity))&&!confirm('Bản sao lưu chứa thông tin CCCD chưa mã hóa. Chỉ lưu ở nơi riêng tư. Tiếp tục?'))return
 const notes=await notesRequest('readonly',s=>s.getAll())
 const funds=await fundRecords(null,firstTeam)
 const teamFunds=await Promise.all(catalog.slice(1).map(async team=>[team.id,await fundRecords(null,team.id)]))
 const records=Object.keys(localStorage).filter(k=>validKey(k,catalog)).map(key=>[key,localStorage.getItem(key)])
 for(const n of notes)n.images=await Promise.all((n.images||[]).map(dataURL))
 for(const group of [funds,...teamFunds.map(([,items])=>items)])for(const r of group)for(const b of r.bills)if(b.photo)b.photo=await dataURL(b.photo)
 const proofs=await proofStore('readonly',s=>s.getAll())
 for(const p of proofs)p.image=await dataURL(p.image)
 const content=JSON.stringify({format:'VINCONS-1',records,notes,funds,proofs,personalProfile:myProfile(),teams:catalog,teamFunds})
 await saveFile(new Blob([content],{type:'application/json'}),'VINCONS-'+today+'.json')
}
function decodePhoto(data){
 const [header,body]=data.split(',')
 if(!/^data:image\/[a-z0-9.+-]+;base64$/i.test(header))throw Error('Ảnh không hợp lệ.')
 const bytes=atob(body)
 return new Blob([Uint8Array.from(bytes,c=>c.charCodeAt(0))],{type:header.slice(5,-7)})
}
async function importBook(file){
 const {format,records,notes,funds,proofs=[],personalProfile=null,teams:catalog=[initialTeam],teamFunds=[]}=JSON.parse(await file.text())
 const invalid=()=>{throw Error('Tệp không đúng định dạng VINCONS.')}
 if(!validTeams(catalog)||!Array.isArray(teamFunds)||teamFunds.some(entry=>!Array.isArray(entry)||
  !catalog.slice(1).some(team=>team.id===entry[0])||!Array.isArray(entry[1]))||
  new Set(teamFunds.map(([id])=>id)).size!==teamFunds.length)invalid()
 if(personalProfile!==null&&!validProfile(personalProfile))invalid()
 if(format!=='VINCONS-1'||![records,notes,funds,proofs].every(Array.isArray))invalid()
 for(const [storedKey,value] of records){
  if(typeof storedKey!=='string'||!validKey(storedKey,catalog)||typeof value!=='string')invalid()
  const key=scopedRecord(storedKey)?.[2]||storedKey
  if(!key.startsWith('team.work.')){
   const item=JSON.parse(value)
   if(key.startsWith(prefix)||key.startsWith('team.v1.')){
    if(!item||!shifts[item.mode])invalid()
   }else if(!Array.isArray(item))invalid()
   if(key===productionBaseKey&&!validProductionItems(item))invalid()
   if(key==='personal.reconcile.v1'&&item.some(record=>
    !record||!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(record.cycle)||
    !record.days||!record.totals||
    [record.days,record.totals].some(values=>typeof values!=='object'||Object.values(values).some(value=>typeof value!=='string'))
   ))invalid()
   if((key==='team.overtime.v1'||key===personalOTKey)&&item.some(t=>!t?.worker||!t.day||!t.start||
     typeof t.end!=='string'||(!t.end&&(t.night||key===personalOTKey))||(key===personalOTKey)!==(t.worker===myWorker)))invalid()
  }
 }
 for(const n of notes){
  if(!n.id||!Array.isArray(n.items))invalid()
  n.images=n.images.map(decodePhoto)
 }
 for(const group of [funds,...teamFunds.map(([,items])=>items)])for(const r of group){
  if(!Number.isInteger(r.id)||!Array.isArray(r.people)||!Array.isArray(r.bills))invalid()
  for(const b of r.bills)if(b.photo)b.photo=decodePhoto(b.photo)
 }
 for(const p of proofs){
  if(typeof p.id!=='string'||typeof p.name!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(p.day))invalid()
  p.image=decodePhoto(p.image)
  if(!proofExtension(p.image.type))invalid()
 }
 if((await proofStore('readonly',s=>s.count()))||Object.keys(localStorage).some(k=>validKey(k))||(await notesRequest('readonly',s=>s.count()))||(await Promise.all(teams().map(t=>fundRecords(null,t.id)))).some(items=>items.length))
  throw Error('Sổ đã có dữ liệu. Chỉ nhập vào sổ trống để tránh ghi đè.')
 if(!confirm('Khôi phục sổ VINCONS gồm '+catalog.length+' đội và dữ liệu cá nhân?'))return
 const written=[]
 const fundsSaved=[]
 let notesSaved=false,proofsSaved=false
 try{
  if(personalProfile&&!myProfile()){
   localStorage.setItem(meKey,JSON.stringify(personalProfile))
   written.push(meKey)
  }
  for(const [key,value] of records){localStorage.setItem(key,value);written.push(key)}
  if(notes.length){
   await notesRequest('readwrite',s=>{for(const n of notes)s.add(n);return s.count()})
   notesSaved=true
  }
  if(proofs.length){
   await proofStore('readwrite',s=>{for(const p of proofs)s.add(p)})
   proofsSaved=true
  }
  for(const [id,items] of [[firstTeam,funds],...teamFunds]){
   if(!items.length)continue
   await fundRecords(store=>{for(const item of items)store.add(item)},id)
   fundsSaved.push([id,items])
  }
  localStorage.setItem(teamCatalogKey,JSON.stringify(catalog))
 }catch(e){
  written.forEach(k=>localStorage.removeItem(k))
  for(const [id,items] of fundsSaved)await fundRecords(store=>{for(const item of items)store.delete(item.id)},id)
  if(proofsSaved)await proofStore('readwrite',s=>{for(const p of proofs)s.delete(p.id)})
  if(notesSaved)await notesRequest('readwrite',s=>{for(const n of notes)s.delete(n.id);return s.count()})
  throw e
 }
 $('info').close()
 if(catalog.length>1||activeTeam!==firstTeam||catalog[0].name!==initialTeam.name){
  localStorage.removeItem(selectedTeamKey)
  reloadApp()
 }else{showTab('home');toast('Đã nhập sổ VINCONS.')}
}
async function runTransfer(fn){
 $('backup').disabled=$('restore').disabled=true
 $('fileStatus').textContent='Đang xử lý…'
 try{await fn();$('fileStatus').textContent=''}
 catch(e){$('fileStatus').textContent='Không thực hiện được. '+e.message}
 finally{$('backup').disabled=$('restore').disabled=false}
}
$('backup').onclick=()=>runTransfer(exportBook)
$('restore').onclick=()=>$('restoreFile').click()
$('restoreFile').onchange=()=>{
 const file=$('restoreFile').files[0]
 $('restoreFile').value=''
 if(file)runTransfer(()=>importBook(file))
}
