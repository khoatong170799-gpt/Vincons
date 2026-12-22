// Normalize OCR output only. Never replace an unrelated nationality or guess a year.
function cardNationality(raw){
 const value=raw.normalize('NFC').trim()
 const latin=normalizedText(value).replace(/[^a-z0-9]/g,'')
 if(/^(?:v|l|i|1|y|u)?[i1l]etnam[a-z]{0,2}$/.test(latin)||/^vietnam/.test(latin))return 'Việt Nam'
 return value.replace(/^[^\p{L}]+|[^\p{L}\p{M}]+$/gu,'').trim()
}
function cardName(raw,employee){
 const compact=v=>normalizedText(v).replace(/\s/g,'')
 const name=employee.trim().replace(/\s+/g,' ')
 if(name&&compact(raw)===compact(name)&&normalizedText(raw)!==normalizedText(name)){
  const parts=name.split(' '),joined=raw.replace(/\s/g,'')
  let offset=0
  return parts.map(part=>{
   const text=joined.slice(offset,offset+part.length)
   offset+=part.length
   return text
  }).join(' ')
 }
 return raw
}
function cardBirthValid(iso){
 return !!iso&&iso>='1900-01-01'&&iso<=today
}
const identityEditor=(()=>{
 const dialog=$('identity'),form=$('identityForm'),inputs=[...form.querySelectorAll('[name]')]
 const field=k=>form.elements.namedItem(k)
 const front=['number','fullName','birth','sex','nationality']
 const back=['residence','birthplace','issued','expiry','issuer']
 const progress=$('idProgress')
 let draft,session,updates
 function reset(value,photos){
  updates=photos
  draft=value?{...value}:null
  $('idView').hidden=!draft
  $('idOpen').textContent=draft?'Sửa CCCD':'Nhập CCCD'
 }
 const summary=$('idSummary')
 $('idView').onclick=()=>preview(draft)
 function preview(values,memberId){
  if(!values)return
  $('idViewEdit').onclick=()=>{
   summary.close()
   if(memberId)openMember(memberId)
   $('idOpen').click()
  }
  $('idData').replaceChildren(...inputs.map(f=>{
   const key=f.name,value=values[key]
   const label=f.closest('label').firstChild.textContent.trim()
   const wide=['number','fullName','residence','birthplace','issuer','birth'].includes(key)
   const row=element('div','',wide?'wide':'')
   if(key==='number')row.classList.add('highlight')
   const text=value&&f.type==='date'?formatDay(value):value
   row.append(element('dt',label),element('dd',text||'Chưa nhập',value?'':'missing'))
   if(value){
    row.setAttribute('role','button')
    row.tabIndex=0
    row.onclick=()=>copyStaffValue(text,summary,row.lastChild)
    row.onkeydown=e=>{
     if(e.key==='Enter'||e.key===' '){e.preventDefault();row.click()}
    }
   }
   return row
  }))
  showCardImages(memberId||memberEditId,memberId?undefined:updates)
  summary.showModal()
  summary.scrollTop=0
 }
 $('idViewClose').onclick=()=>summary.close()
 summary.onclose=()=>{
  clearCardImages($('cardImages'))
  $('idData').replaceChildren()
  $('idViewEdit').onclick=null
 }
 function release(){
  if(!session)return
  progress.removeAttribute('data-motion-busy')
  session.engine?.terminate()
  for(const img of dialog.querySelectorAll('img')){
   if(img.src)URL.revokeObjectURL(img.src)
   img.removeAttribute('src');img.hidden=true;img.parentNode.classList.remove('loaded');img.parentNode.nextElementSibling.hidden=true
  }
  $('idSuggest').onclick=null;$('idSuggest').textContent=''
  form.reset();session=null
 }
 function mode(photo){
  $('idPhotos').setAttribute('aria-pressed',photo)
  if(!photo&&session.busy){
   const prior=session
   session={...prior,busy:false,queue:[],engine:null}
   prior.engine?.terminate()
   $('idApply').disabled=false
   progress.removeAttribute('data-motion-busy')
   progress.textContent='Đã dừng đọc ảnh. Chọn lại ảnh để tiếp tục.'
  }
  $('idManual').setAttribute('aria-pressed',!photo)
  $('idImages').hidden=!photo
  $('idDetails').hidden=false
 }
 $('idOpen').onclick=()=>{
  release()
  session={queue:[],read:{},edited:new Set(Object.keys(draft||{})),busy:false,photos:updates}
  const current=session
  cardImages(memberEditId).then(saved=>{
   if(current!==session)return
   for(const side of ['front','back']){
    const file=({...saved,...current.photos})[side]
    const btn=$(side==='front'?'idFront':'idBack'),img=btn.querySelector('img')
    if(file&&!img.src){img.src=URL.createObjectURL(file);img.hidden=false;btn.classList.add('loaded');btn.nextElementSibling.hidden=false}
   }
  }).catch(()=>{if(current===session)progress.textContent='Không đọc được ảnh đã lưu.'})
  $('idPerson').textContent=$('memberName').value||'Hồ sơ mới'
  $('idDetails').hidden=!draft
  $('idImages').hidden=true
  for(const key of ['idPhotos','idManual'])$(key).setAttribute('aria-pressed',false)
  for(const f of inputs)f.value=draft?.[f.name]||''
  $('idWarning').textContent=progress.textContent=''
  $('idApply').disabled=false
  field('birth').min='1900-01-01'
  field('birth').max=today
  warnings()
  dialog.showModal();dialog.scrollTop=0
 }
 $('idCancel').onclick=()=>dialog.close()
 dialog.onclose=release
 $('member').addEventListener('close',()=>{draft=null;updates=undefined})
 $('idPhotos').onclick=()=>mode(true)
 $('idManual').onclick=()=>mode(false)
 $('idClear').onclick=()=>{
  if(confirm('Xóa thông tin CCCD khỏi hồ sơ khi lưu?')){reset(null,{front:null,back:null});dialog.close()}
 }
 function warnings(){
  const {front:a,back:b}=session.read
  const msgs=[]
  if(a?.number&&b?.number&&a.number!==b.number)msgs.push('Hai mặt có số định danh khác nhau. Hãy kiểm tra lại ảnh.')
  const name=$('memberName').value
  const fixes=[]
  const country=field('nationality').value
  if(country&&country!=='Việt Nam'&&cardNationality(country)==='Việt Nam')fixes.push(['nationality','Việt Nam'])
  const fullName=field('fullName').value
  const spaced=cardName(fullName,name)
  if(spaced!==fullName)fixes.push(['fullName',spaced])
  const suggest=$('idSuggest')
  suggest.hidden=!fixes.length
  suggest.textContent=fixes.length?'Dùng gợi ý · '+fixes.map(pair=>pair[1]).join(' · '):''
  suggest.onclick=()=>{
   for(const [key,value] of fixes){
    field(key).value=value
    session.edited.add(key)
   }
   warnings()
  }
  const birth=field('birth').value
  if((birth&&!cardBirthValid(birth))||(a&&!birth))msgs.push('Kiểm tra lại ngày sinh trên thẻ.')
  if(a&&!field('nationality').value)msgs.push('Chưa đọc rõ quốc tịch.')
  if(a?.birth&&b?.birth&&a.birth!==b.birth&&a.number&&a.number===b.number&&!session.edited.has('birth'))msgs.push('Ngày sinh hai mặt khác nhau. Đã dùng ngày trong mã QR, hãy kiểm tra lại.')
  if(name&&field('fullName').value&&normalizedText(name)!==normalizedText(field('fullName').value))msgs.push('Họ tên trên thẻ khác tên nhân viên.')
  if(session.read.front||session.read.back){
   const count=inputs.filter(f=>!f.value).length
   if(count)msgs.push('Còn '+count+' mục chưa điền.')
   if(session.read.back)msgs.push('Kiểm tra lại dấu và địa chỉ trên thẻ.')
  }
  $('idWarning').textContent=msgs.join(' ')
 }
 form.oninput=e=>{if(e.target.name)session.edited.add(e.target.name);warnings()}
 form.onsubmit=e=>{
  e.preventDefault()
  if(session.busy)return
  const values=Object.fromEntries(inputs.map(f=>[f.name,f.value.trim()]).filter(([,v])=>v))
  if(!Object.keys(values).length)return alert('Hãy nhập thông tin trên thẻ.')
  if(values.issued&&((values.birth&&values.birth>values.issued)||(values.expiry&&values.expiry<values.issued)))return alert('Kiểm tra lại ngày sinh, ngày cấp và hạn sử dụng.')
  if(session.read.front?.number&&session.read.back?.number&&session.read.front.number!==session.read.back.number&&!confirm('Số định danh hai mặt khác nhau. Bạn đã kiểm tra và sửa đúng thông tin?'))return
  if(!$('memberName').value.trim()&&values.fullName)$('memberName').value=values.fullName
  reset(values,session.photos);dialog.close()
 }
 function date(s){
  const m=s?.replace(/\s/g,'').match(/(\d{2})[.\/-]?(\d{2})[.\/-]?(\d{4})/)
  if(!m)return ''
  const iso=m[3]+'-'+m[2]+'-'+m[1],d=new Date(iso)
  return iso>='1900-01-01'&&!isNaN(d)&&d.toISOString().startsWith(iso)?iso:''
 }
 function qrInfo(text){
  const [number,old,fullName,birth,sex,residence,issued]=text?.split('|')||[]
  if(!/^\d{12}$/.test(number)||!fullName||!cardBirthValid(date(birth)))return {}
  return {number,fullName,birth:date(birth),sex,residence,issued:date(issued)}
 }
 // Coordinates on a horizontal 2024 card with narrow margins, in a 1240 × 780 reference frame.
 const regions={
  number:[365,351,845,417],fullName:[365,451,1190,535],
  birth:[351,568,630,647],sex:[1054,523,1220,596],nationality:[604,605,955,687],
  address1:[397,11,893,81],address2:[22,77,890,148],birthplace:[22,174,890,245],
  issued:[392,277,850,322],expiry:[366,349,850,407],issuer:[330,389,550,451]
 }
 function crop(source,key){
  const [x,y,r,b]=regions[key],c=document.createElement('canvas')
  c.width=r-x;c.height=b-y
  const ctx=c.getContext('2d')
  ctx.drawImage(source,-x,-y)
  const pixels=ctx.getImageData(0,0,c.width,c.height),d=pixels.data
  let left=c.width,right=0,top=c.height,bottom=0,count=0
  for(let i=0;i<d.length;i+=4){
   const ink=key==='issuer'?d[i+2]-d[i]>32&&d[i+1]<125:Math.max(d[i],d[i+1],d[i+2])<135&&d[i+2]-d[i]<35
   d[i]=d[i+1]=d[i+2]=ink?0:255
   if(ink){
    const a=i/4%c.width,h=Math.floor(i/4/c.width)
    left=Math.min(left,a);right=Math.max(right,a);top=Math.min(top,h);bottom=Math.max(bottom,h);count++
   }
  }
  if(count<90)return null
  ctx.putImageData(pixels,0,0)
  const out=document.createElement('canvas')
  out.width=(right-left+1)*2+28;out.height=(bottom-top+1)*2+28
  const o=out.getContext('2d')
  o.fillStyle='#fff';o.fillRect(0,0,out.width,out.height)
  o.drawImage(c,14-left*2,14-top*2,c.width*2,c.height*2)
  return out
 }
 async function recognize(s,{side,file}){
  const bitmap=await createImageBitmap(file)
  const source=document.createElement('canvas')
  source.width=1240;source.height=780
  const ctx=source.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(bitmap,0,0,1240,780);bitmap.close()
  if(s!==session)return
  const qr=side==='back'?qrInfo(jsQR(ctx.getImageData(0,0,1240,780).data,1240,780)?.data):{}
  if(!s.engine){
   const engine=await vietnameseOCR(()=>{})
   if(session!==s){engine.terminate();return}
   s.engine=engine
   await engine.setParameters({tessedit_pageseg_mode:'7'})
  }
  const keys=side==='front'?front:['address1','address2',...back.slice(1)]
  const result={}
  for(const [index,key] of keys.entries()){
   if(session!==s)return
   progress.textContent='Đang đọc mặt '+(side==='front'?'trước':'sau')+' · '+(index+1)+'/'+keys.length
   const img=crop(source,key)
   if(!img)continue
   const numeric=['number','birth','issued','expiry'].includes(key)
   await s.engine.setParameters({tessedit_char_whitelist:numeric?(key==='number'?'0123456789':'0123456789/.-'):''})
   const {data:{text}}=await s.engine.recognize(img)
   let v=text.normalize('NFC').replace(/\s+/g,' ').trim()
   v=v.replace(/^[|~_]+|[|~_]+$/g,'').trim()
   if(key==='number')v=v.replace(/\D/g,'').match(/^\d{12}$/)?.[0]||''
   if(['birth','issued','expiry'].includes(key))v=date(v)
   if(key==='sex')v=/\bnam\b/.test(normalizedText(v))?'Nam':/\bnu\b/.test(normalizedText(v))?'Nữ':''
   if(key==='issuer'&&normalizedText(v).includes('bo cong an'))v='BỘ CÔNG AN'
   if(key==='birth'&&!cardBirthValid(v))v=''
   if(key==='nationality')v=cardNationality(v)
   if(key==='fullName')v=cardName(v,$('memberName').value)
   if(v)result[key]=v
  }
  if(side==='back')result.residence=[result.address1,result.address2].filter(Boolean).join(' ')
  return {...result,...Object.fromEntries(Object.entries(qr).filter(([,v])=>v))}
 }
 async function drain(s){
  if(s.busy)return
  progress.setAttribute('data-motion-busy','')
  s.busy=true;$('idApply').disabled=true
  while(s===session&&s.queue.length){
   const item=s.queue.shift()
   try{
    progress.textContent='Đang xử lý ảnh trên máy…'
    const values=await recognize(s,item)
    if(session!==s)return
    s.read[item.side]=values
    const a=s.read.front||{},b=s.read.back||{}
    const mismatch=a.number&&b.number&&a.number!==b.number
    for(const f of inputs){
     const k=f.name
     if(s.edited.has(k))continue
     const verified=a.number&&a.number===b.number&&['birth','fullName','sex'].includes(k)
     const v=verified&&b[k]?b[k]:front.includes(k)?a[k]||(!mismatch&&b[k]):b[k]
     f.value=v||draft?.[k]||''
     if(k==='fullName'&&v)f.value=cardName(v,$('memberName').value)
    }
    warnings()
    progress.textContent='Đã đọc '+Object.keys(s.read).length+'/2 mặt. Kiểm tra kết quả bên dưới.'
   }catch{
    if(session===s)progress.textContent='Không đọc được ảnh. Thử chọn lại hoặc nhập thủ công.'
   }
  }
  if(session===s){
   progress.removeAttribute('data-motion-busy')
   s.engine?.terminate();s.engine=null;s.busy=false;$('idApply').disabled=false
  }
 }
 for(const side of ['front','back']){
  const button=$(side==='front'?'idFront':'idBack'),picker=$(side+'File'),img=button.querySelector('img')
  button.onclick=()=>picker.click()
  button.nextElementSibling.onclick=()=>openCardViewer(img.src,button.textContent.trim())
  picker.onchange=()=>{
   const file=picker.files[0];picker.value=''
   if(!file)return
   if(img.src)URL.revokeObjectURL(img.src)
   img.src=URL.createObjectURL(file);img.hidden=false;button.classList.add('loaded');button.nextElementSibling.hidden=false
   session.photos={...session.photos,[side]:file.slice(0,file.size,file.type)}
   session.queue.push({side,file});drain(session)
  }
 }
 const labels=Object.fromEntries(inputs.map(f=>[f.name,f.closest('label').firstChild.textContent.trim()]))
 return {reset,preview,labels,value:()=>draft,photos:()=>updates}
})()
