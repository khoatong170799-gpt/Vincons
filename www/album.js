let taps=0,lastTap=0,albumUsed=false,previousTab='home',albumVersion=0,albumDB
function tapBrand(){
 const now=performance.now()
 taps=now-lastTap<1400?taps+1:1
 lastTap=now
 if(taps!==5)return
 taps=0
 if(tab==='album')return
 previousTab=tab
 albumUsed=false
 showTab('album')
 drawAlbum()
}
$('brand').onclick=tapBrand
$('brand').onkeydown=e=>{
 if(!e.repeat&&(e.key==='Enter'||e.key===' ')){e.preventDefault();tapBrand()}
}
document.addEventListener('pointerdown',e=>{if(!$('brand').contains(e.target))taps=0})
function exitAlbum(){
 if(tab!=='album')return false
 showTab(previousTab)
 return true
}
$('hideAlbum').onclick=exitAlbum
function clearAlbum(){
 albumVersion++
 releaseImages($('albumGrid'))
 $('albumGrid').replaceChildren()
 $('albumStatus').replaceChildren()
 $('albumEmpty').textContent=''
 $('albumEmpty').removeAttribute('data-motion-busy')
 if($('albumView').open)$('albumView').close()
}
function openAlbumDB(){
 if(!albumDB)albumDB=new Promise((resolve,reject)=>{
  const req=indexedDB.open('vinconsAlbum',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('images',{keyPath:'hash'})
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>{albumDB=null;reject(req.error)}
 })
 return albumDB
}
async function albumStore(fn,mode='readonly'){
 const db=await openAlbumDB()
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('images',mode)
  const req=fn(tx.objectStore('images'))
  tx.oncomplete=()=>resolve(req.result)
  tx.onabort=()=>reject(tx.error)
 })
}
const albumRows=()=>albumStore(s=>s.getAll())
async function fingerprint(file){
 const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer())
 return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')
}
// The small RGB sample is for suggestions only. Original bytes are never re-encoded.
async function samplePhoto(file){
 let bitmap
 try{
  bitmap=await createImageBitmap(file)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=16
  const c=canvas.getContext('2d')
  c.imageSmoothingQuality='high'
  c.drawImage(bitmap,0,0,16,16)
  return {ratio:bitmap.width/bitmap.height,pixels:c.getImageData(0,0,16,16).data}
 }catch{return null}
 finally{bitmap?.close()}
}
function difference(a,b){
 if(!a||!b||Math.abs(1-a.ratio/b.ratio)>.025)return Infinity
 let sum=0
 for(let i=0;i<a.pixels.length;i++)sum+=(a.pixels[i]-b.pixels[i])**2
 return Math.sqrt(sum/a.pixels.length)
}
function albumMessage(text,match){
 if(tab!=='album')return
 $('albumStatus').replaceChildren(element('span',text))
 if(match)$('albumStatus').append(action('Xem ảnh trong album',()=>viewAlbumPhoto(match)))
}
function setAlbumBusy(busy){
 $('albumAdd').disabled=$('albumCheck').disabled=busy
}
$('albumAdd').onclick=()=>$('albumFiles').click()
$('albumCheck').onclick=()=>$('albumTrial').click()
$('albumFiles').onchange=async e=>{
 const files=[...e.target.files]
 e.target.value=''
 if(!files.length)return
 setAlbumBusy(true)
 let added=0,used=0,unused=0,failed=0
 try{
  for(const file of files){
   albumMessage('Đang nhập ảnh '+(added+used+unused+failed+1)+'/'+files.length+'…')
   if(!file.size||!proofExtension(file.type)){failed++;continue}
   try{
    const hash=await fingerprint(file)
    const prior=await albumStore(s=>s.get(hash))
    if(prior){if(prior.used)used++;else unused++;continue}
    const photo={hash,name:file.name,used:false,created:Date.now(),sample:await samplePhoto(file),blob:file.slice(0,file.size,file.type)}
    await albumStore(s=>s.add(photo),'readwrite')
    added++
   }catch{failed++}
  }
  if(added)albumUsed=false
  await drawAlbum()
  const parts=['Đã thêm '+added+' ảnh.']
  if(used)parts.push(used+' ảnh trùng đã sử dụng.')
  if(unused)parts.push(unused+' ảnh trùng chưa sử dụng.')
  if(failed)parts.push(failed+' ảnh chưa lưu được. Kiểm tra định dạng và dung lượng máy.')
  albumMessage(parts.join(' '))
 }finally{setAlbumBusy(false)}
}
$('albumTrial').onchange=async e=>{
 const file=e.target.files[0]
 e.target.value=''
 if(!file)return
 setAlbumBusy(true)
 albumMessage('Đang đối chiếu cả hai mục…')
 try{
  if(!file.size||!file.type.startsWith('image/'))throw Error()
  const hash=await fingerprint(file)
  const same=await albumStore(s=>s.get(hash))
  if(same){
   albumMessage('Ảnh trùng khớp · '+(same.used?'Đã sử dụng':'Chưa sử dụng'),same)
   return
  }
  const sample=await samplePhoto(file)
  if(!sample){albumMessage('Không trùng tệp nào. Máy không đọc được ảnh để so sánh hình ảnh gần giống.');return}
  const matches=(await albumRows()).map(p=>({p,score:difference(sample,p.sample)})).filter(m=>m.score<7).sort((a,b)=>a.score-b.score)
  if(!matches.length){albumMessage('Chưa tìm thấy ảnh trùng trong album. Ảnh thử không được lưu.');return}
  albumMessage('Không trùng tệp. Có '+matches.length+' ảnh gần giống, hãy mở để đối chiếu.')
  for(const {p} of matches.slice(0,5)){
   if(tab==='album')$('albumStatus').append(action((p.used?'Đã sử dụng':'Chưa sử dụng')+' · '+p.name,()=>viewAlbumPhoto(p)))
  }
 }catch{albumMessage('Không kiểm tra được ảnh. Hãy chọn lại tệp ảnh.')}
 finally{setAlbumBusy(false)}
}
async function changeAlbumPhoto(p,remove,used){
 if(remove&&!confirm('Xóa ảnh khỏi album? Lịch sử sử dụng của ảnh cũng sẽ bị xóa.'))return
 try{
  await albumStore(s=>remove?s.delete(p.hash):s.put({...p,used}),'readwrite')
  $('albumView').close()
  albumMessage(remove?'Đã xóa ảnh.':used?'Đã chuyển sang mục Đã sử dụng.':'Đã đưa ảnh về mục Chưa sử dụng.')
 }catch{albumMessage('Không lưu được thay đổi.')}
 await drawAlbum()
}
function albumCheckbox(p){
 return checkRow('Đã sử dụng',p.used,used=>changeAlbumPhoto(p,false,used))
}
function viewAlbumPhoto(p){
 const img=$('albumFull')
 img.src=URL.createObjectURL(p.blob)
 img.classList.remove('zoomed')
 img.onclick=()=>img.classList.toggle('zoomed')
 $('albumViewTitle').textContent=p.used?'Đã sử dụng':'Chưa sử dụng'
 $('albumName').textContent=p.name+' · '+p.blob.size.toLocaleString('vi-VN')+' byte'
 $('albumMark').replaceChildren(albumCheckbox(p))
 $('albumDelete').onclick=()=>changeAlbumPhoto(p,true)
 $('albumDownload').onclick=async()=>{
  $('albumDownload').disabled=true
  try{await saveFile(p.blob,'VINCONS-'+p.hash.slice(0,12)+'.'+proofExtension(p.blob.type))}
  catch(e){alert(e.message)}
  finally{$('albumDownload').disabled=false}
 }
 $('albumView').showModal()
}
$('albumView').onclose=()=>{
 URL.revokeObjectURL($('albumFull').src)
 $('albumFull').removeAttribute('src')
 $('albumName').textContent=''
 $('albumMark').replaceChildren()
 $('albumDownload').onclick=$('albumDelete').onclick=null
}
async function drawAlbum(){
 if(tab!=='album')return
 const version=++albumVersion
 const status=$('albumEmpty')
 status.setAttribute('data-motion-busy','')
 status.textContent='Đang tải album…'
 try{
  const rows=await albumRows()
  if(version!==albumVersion)return
  const used=rows.filter(p=>p.used).length
  $('unused').textContent='Chưa sử dụng · '+(rows.length-used)
  $('used').textContent='Đã sử dụng · '+used
  $('unused').setAttribute('aria-pressed',!albumUsed)
  $('used').setAttribute('aria-pressed',albumUsed)
  const grid=$('albumGrid')
  releaseImages(grid)
  grid.replaceChildren()
  for(const p of rows.filter(p=>p.used===albumUsed).sort((a,b)=>b.created-a.created)){
   const card=element('section',''),view=action('',()=>viewAlbumPhoto(p))
   const img=new Image()
   img.src=URL.createObjectURL(p.blob)
   img.alt=p.name
   img.loading='lazy'
   view.append(img)
   card.append(view,albumCheckbox(p))
   grid.append(listItem(card,{name:p.name,date:p.created,state:(p.blob.type.split('/')[1]||'Ảnh').toUpperCase()}))
  }
  status.textContent=grid.childElementCount?'':albumUsed?'Chưa có ảnh nào được đánh dấu đã sử dụng.':'Chọn “Nhập ảnh” để thêm ảnh gốc vào album.'
 }catch{
  if(version===albumVersion)status.textContent=''
  albumMessage('Không mở được album. Hãy kiểm tra quyền lưu dữ liệu.')
 }finally{
  if(version===albumVersion)status.removeAttribute('data-motion-busy')
 }
}
for(const id of ['unused','used'])$(id).onclick=()=>{
 albumUsed=id==='used'
 $('albumStatus').replaceChildren()
 drawAlbum()
}
