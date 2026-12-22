// Keep the text, checklist and image blobs together in a single transaction.
let notesDB
function openNotes(){
 if(!notesDB)notesDB=new Promise((resolve,reject)=>{
  const legacyKey='team.jobs.v1'
  let migrated=false
  const request=indexedDB.open('soCongNotes',1)
  request.onupgradeneeded=()=>{
   const store=request.result.createObjectStore('notes',{keyPath:'id'})
   migrated=true
   const legacy=JSON.parse(localStorage.getItem(legacyKey)||'[]')
   legacy.forEach((note,i)=>store.add({...note,updated:legacy.length-i}))
  }
  request.onsuccess=()=>{
   if(migrated)localStorage.removeItem(legacyKey)
   resolve(request.result)
  }
  request.onerror=()=>{notesDB=null;reject(request.error)}
 })
 return notesDB
}
async function notesRequest(mode,operation){
 const db=await openNotes()
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('notes',mode)
  const req=operation(tx.objectStore('notes'))
  tx.oncomplete=()=>resolve(req.result)
  tx.onabort=()=>reject(tx.error)
 })
}
async function writeNote(note,remove=false){
 try{
  await notesRequest('readwrite',s=>remove?s.delete(note.id):s.put(note))
  await renderJobs()
  return true
 }catch{
  alert('Không lưu được ghi chú. Kiểm tra dung lượng hoặc chọn ảnh nhỏ hơn.')
  return false
 }
}
async function copyNote(note){
 const text=[note.title,note.date&&formatDay(note.date),note.memo,...note.items.map(t=>(t.done?'☑ ':'☐ ')+t.name)].filter(Boolean).join('\n')
 try{
  await navigator.clipboard.writeText(text)
  toast('Đã sao chép nội dung ghi chú')
 }catch{
  $('copyText').value=text
  $('noteCopy').showModal()
  $('copyText').select()
 }
}
function releaseImages(container){
 for(const img of container.querySelectorAll('img'))URL.revokeObjectURL(img.src)
}
function drawImages(container,images,onRemove){
 releaseImages(container)
 container.replaceChildren()
 images.forEach((file,i)=>{
  const item=element('div',''),img=new Image()
  img.src=URL.createObjectURL(file)
  img.alt='Ảnh '+(i+1)
  const view=action('',()=>{
   $('largePhoto').dataset.owned='yes'
   $('largePhoto').src=URL.createObjectURL(file)
   $('notePicture').showModal()
  })
  view.type='button'
  view.append(img)
  item.append(view)
  if(onRemove){
   const remove=action('×',()=>onRemove(i),'detach')
   remove.type='button'
   remove.setAttribute('aria-label','Gỡ ảnh '+(i+1))
   item.append(remove)
  }
  container.append(item)
 })
}
$('notePicture').onclose=()=>{
 if($('largePhoto').dataset.owned)URL.revokeObjectURL($('largePhoto').src)
 delete $('largePhoto').dataset.owned
 $('largePhoto').removeAttribute('src')
}
$('jobDialog').onclose=()=>{
 releaseImages($('draftImages'))
 $('draftImages').replaceChildren()
 $('noteFiles').value=''
 $('noteFiles').onchange=null
 $('jobForm').onsubmit=null
}
$('noDate').onchange=()=>{
 $('dateField').hidden=$('jobDate').disabled=$('noDate').checked
}
function openJob(job){
 const images=[...(job?.images||[])]
 function preview(){
  drawImages($('draftImages'),images,i=>{images.splice(i,1);preview()})
 }
 preview()
 $('jobName').value=job?.title||''
 $('noDate').checked=!!job&&!job.date
 $('noDate').onchange()
 $('jobDate').value=job?.date||today
 $('memo').value=job?.memo||''
 $('lines').value=job?.items.map(t=>t.name).join('\n')||''
 $('noteFiles').onchange=()=>{
  images.push(...$('noteFiles').files)
  $('noteFiles').value=''
  preview()
 }
 $('jobForm').onsubmit=async e=>{
  e.preventDefault()
  const title=$('jobName').value.trim()
  if(!title)return alert('Hãy nhập tiêu đề.')
  const old=job?.items.slice()||[]
  const items=$('lines').value.split('\n').map(t=>t.trim()).filter(Boolean).map(name=>{
   const i=old.findIndex(t=>t.name===name)
   return i<0?{name,done:false}:old.splice(i,1)[0]
  })
  const record={id:job?.id||crypto.randomUUID(),title,date:$('noDate').checked?'':$('jobDate').value,
   memo:$('memo').value.trim(),items,images:images.slice(),pinned:job?.pinned||0,updated:Date.now()}
  $('saveNote').disabled=true
  try{
   await Promise.all([...$('draftImages').querySelectorAll('img')].map(img=>img.decode()))
   if($('jobDialog').open&&await writeNote(record))$('jobDialog').close()
  }catch{alert('Có ảnh không đọc được. Hãy gỡ ảnh lỗi rồi thử lại.')}
  finally{$('saveNote').disabled=false}
 }
 $('jobDialog').showModal()
}
$('addJob').onclick=()=>openJob()
async function renderJobs(){
 const list=$('jobList')
 let jobs
 try{jobs=await notesRequest('readonly',s=>s.getAll())}
 catch{list.textContent='Không mở được ghi chú. Hãy kiểm tra quyền lưu dữ liệu.';return}
 jobs.sort((a,b)=>(b.pinned||0)-(a.pinned||0)||b.date.localeCompare(a.date)||b.updated-a.updated)
 releaseImages(list)
 list.replaceChildren()
 if(!jobs.length)list.append(element('p','Thêm ghi chú, ảnh hoặc danh sách việc cần làm.'))
 for(const j of jobs){
  const card=element('article','',j.pinned?'pinned':''),head=element('div','','split'),tools=element('div','','row jobTools')
  const pin=action(j.pinned?'Bỏ ghim':'Ghim',()=>writeNote({...j,pinned:j.pinned?0:Date.now()}),'secondary')
  pin.setAttribute('aria-pressed',!!j.pinned)
  head.append(element('h2',j.title),pin)
  const n=j.items.filter(t=>t.done).length
  card.append(head,element('p',(j.date?formatDay(j.date):'Không đặt ngày')+(j.items.length?' · Xong '+n+'/'+j.items.length:'')))
  if(j.memo)card.append(element('p',j.memo))
  if(j.images?.length){
   const gallery=element('div','','noteImages')
   drawImages(gallery,j.images)
   card.append(gallery)
  }
  if(j.items.length){
   const bar=document.createElement('progress')
   bar.max=j.items.length;bar.value=n
   card.append(bar)
  }
  for(const task of j.items)card.append(checkRow(task.name,task.done,async v=>{
   task.done=v
   if(!await writeNote(j))renderJobs()
  }))
  tools.append(action('Sao chép',()=>copyNote(j),'copyNote'),action('Sửa',()=>openJob(j),'editNote'),action('Xóa',()=>{
   if(confirm('Xóa ghi chú này và các ảnh đính kèm?'))writeNote(j,true)
  },'remove'))
  card.append(tools)
  list.append(listItem(card,{name:j.title,date:j.date||'',state:j.items.length?(n===j.items.length?'Đã xong':'Chưa xong'):'Ghi chú',group:j.pinned?0:1}))
 }
}
