// Separate local store so ID images never enter reports or attendance backups.
async function cardImages(id,changes){
 if(!id)return {}
 const db=await new Promise((resolve,reject)=>{
  const req=indexedDB.open(teamKey('vinconsIdentityImages'),1)
  req.onupgradeneeded=()=>req.result.createObjectStore('cards')
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
 })
 try{
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction('cards',changes===undefined?'readonly':'readwrite')
   const store=tx.objectStore('cards'),read=store.get(id)
   read.onsuccess=()=>{
    if(changes===null)store.delete(id)
    else if(changes)store.put({...read.result,...changes},id)
   }
   tx.oncomplete=()=>resolve(read.result||{})
   tx.onabort=()=>reject(tx.error)
  })
 }finally{db.close()}
}
function clearCardImages(container){
 for(const img of container.querySelectorAll('img'))URL.revokeObjectURL(img.src)
 container.replaceChildren()
}
async function showCardImages(id,updates){
 const box=$('cardImages')
 clearCardImages(box)
 const marker=element('small','Đang tải ảnh…')
 marker.setAttribute('data-motion-busy','')
 box.append(marker)
 try{
  const photos={...await cardImages(id),...updates}
  if(marker.parentNode!==box)return
  for(const side of ['front','back']){
   if(!photos[side])continue
   const label=side==='front'?'Mặt trước':'Mặt sau'
   const img=new Image(),button=element('button',label)
   img.alt=label
   img.src=URL.createObjectURL(photos[side])
   button.prepend(img)
   button.onclick=()=>openCardViewer(img.src,label)
   box.append(button)
  }
  if(box.children.length>1)marker.remove()
  else marker.textContent='Chưa lưu ảnh thẻ. Chọn “Chỉnh sửa CCCD” để thêm ảnh.'
 }catch{marker.textContent='Không đọc được ảnh trên máy.'}
 finally{marker.removeAttribute('data-motion-busy')}
}
$('cardViewer').onclose=()=>$('cardFull').removeAttribute('src')

let cardZoom=100
function setCardZoom(level){
 cardZoom=level
 $('cardFull').style.width=level+'%'
 $('zoomLevel').value=level+'%'
 $('zoomOut').disabled=level<=100
 $('zoomIn').disabled=level>=300
}
function openCardViewer(url,label){
 $('cardFull').src=url
 $('cardSide').textContent=label
 setCardZoom(100)
 $('cardViewer').showModal()
 $('cardViewport').scrollTo(0,0)
}
$('zoomOut').onclick=()=>setCardZoom(cardZoom-50)
$('zoomIn').onclick=()=>setCardZoom(cardZoom+50)
