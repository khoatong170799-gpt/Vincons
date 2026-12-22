// Store the exact selected bytes. Only the display size changes in CSS.
const proofExtension=type=>({
 'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif',
 'image/heic':'heic','image/heif':'heif','image/avif':'avif','image/bmp':'bmp',
 'image/tiff':'tif','image/x-adobe-dng':'dng'
})[type.toLowerCase()]
let proofDB,proofVersion=0,importDay,importPersonal
function openProofs(){
 if(!proofDB)proofDB=new Promise((resolve,reject)=>{
  const req=indexedDB.open('vinconsOvertimePhotos',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('photos',{keyPath:'id'}).createIndex('day','day')
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>{proofDB=null;reject(req.error)}
 })
 return proofDB
}
async function proofStore(mode,fn){
 const db=await openProofs()
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('photos',mode)
  tx.oncomplete=()=>resolve(request?.result)
  tx.onabort=()=>reject(tx.error)
  let request
  try{request=fn(tx.objectStore('photos'))}
  catch(e){tx.abort();reject(e)}
 })
}
$('addProof').onclick=()=>{
 importDay=$('otDate').value
 importPersonal=tab==='mine'
 $('proofFiles').click()
}
$('proofFiles').onchange=async e=>{
 const files=Array.from(e.target.files)
 e.target.value=''
 if(!files.length)return
 if(files.some(f=>!f.size||!proofExtension(f.type))){
  alert('Có ảnh trống hoặc định dạng chưa hỗ trợ. Hãy chọn lại ảnh JPG, PNG, WebP, HEIC hoặc định dạng ảnh thông dụng.')
  return
 }
 const day=importDay||$('otDate').value,personal=importPersonal??(tab==='mine')
 importDay=importPersonal=undefined
 $('addProof').disabled=true
 try{
  await proofStore('readwrite',store=>{
   for(const file of files)store.add({id:crypto.randomUUID(),day,personal,created:Date.now(),team:personal?undefined:activeTeam,name:file.name,image:file.slice(0,file.size,file.type)})
  })
  if(!$('overtime').hidden)renderProofs($('otDate').value)
  toast('Đã lưu '+files.length+' ảnh gốc ngày '+formatDay(day))
 }catch{alert('Chưa lưu được ảnh. Kiểm tra dung lượng trống trên máy.')}
 finally{$('addProof').disabled=false}
}
function clearProofs(){
 proofVersion++
 for(const img of $('proofList').querySelectorAll('img'))URL.revokeObjectURL(img.src)
 $('proofList').replaceChildren()
}
async function renderProofs(day){
 clearProofs()
 const version=proofVersion
 $('proofCount').textContent='Ảnh đối chiếu'
 try{
  const images=await proofStore('readonly',s=>s.index('day').getAll(day))
  const rows=images.filter(p=>tab==='mine'?p.personal:!p.personal&&(p.team||firstTeam)===activeTeam)
  if(version!==proofVersion)return
  $('proofCount').textContent='Ảnh đối chiếu · '+rows.length
  for(const p of rows){
   const thumb=new Image()
   thumb.src=URL.createObjectURL(p.image)
   thumb.alt=p.name
   thumb.loading='lazy'
   const open=action('',()=>viewProof(p))
   open.append(thumb)
   $('proofList').append(listItem(open,{name:p.name,date:p.day+':'+(p.created||''),state:proofExtension(p.image.type)?.toUpperCase()}))
  }
 }catch{if(version===proofVersion)$('proofCount').textContent='Không đọc được ảnh'}
}
function viewProof(p){
 const img=$('proofImage')
 img.classList.remove('zoomed')
 img.alt='Không xem trước được định dạng này. Vẫn có thể lưu ảnh gốc.'
 img.src=URL.createObjectURL(p.image)
 img.onclick=()=>img.classList.toggle('zoomed')
 $('proofDate').textContent='Tăng ca · '+formatDay(p.day)
 $('proofName').textContent=p.name+' · '+p.image.size.toLocaleString('vi-VN')+' byte'
 $('saveProof').onclick=async()=>{
  $('saveProof').disabled=true
  try{
   await saveFile(p.image,(p.personal?'Tang-ca-ca-nhan-':'Tang-ca-')+p.day+'-'+p.id.replace(/[^a-z0-9]/gi,'').slice(0,8)+'.'+proofExtension(p.image.type))
  }catch(e){alert(e.message)}
  finally{$('saveProof').disabled=false}
 }
 $('deleteProof').onclick=async()=>{
  if(!confirm('Xóa ảnh đối chiếu này khỏi VINCONS?'))return
  try{
   await proofStore('readwrite',s=>s.delete(p.id))
   $('proofView').close()
   renderProofs($('otDate').value)
  }catch{alert('Không xóa được ảnh.')}
 }
 $('proofView').showModal()
}
$('proofView').onclose=()=>{
 URL.revokeObjectURL($('proofImage').src)
 $('proofImage').removeAttribute('src')
 $('saveProof').onclick=$('deleteProof').onclick=null
}
