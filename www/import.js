async function vietnameseOCR(logger){
  if(!window.Tesseract)await new Promise((resolve,reject)=>{
   const s=document.createElement('script')
   s.src='ocr/tesseract.min.js';s.onload=resolve;s.onerror=reject;document.head.append(s)
  })
  const [core,script,data]=await Promise.all(['core.js','worker.min.js','vie.bin'].map(async f=>(await fetch('ocr/'+f)).arrayBuffer()))
  const url=URL.createObjectURL(new Blob([core,';\n',script],{type:'application/javascript'}))
  try{
   return await Tesseract.createWorker([{code:'vie',data:new Uint8Array(data)}],1,{
    workerPath:url,workerBlobURL:false,cacheMethod:'none',errorHandler:console.warn,
    logger
   })
  }finally{URL.revokeObjectURL(url)}
}
;(()=>{
 const modal=$('staffImport'),list=$('importRows'),status=$('importStatus')
 let entries=[],run=0,worker
 const clean=v=>String(v??'').normalize('NFC').trim().replace(/\s+/g,' ')
 const codeKey=v=>clean(v).replace(/\s/g,'').toUpperCase()
 async function excel(file){
  const book=new ExcelJS.Workbook(),result=[]
  await book.xlsx.load(await file.arrayBuffer())
  book.eachSheet(sheet=>{
   let codeCol,nameCol
   sheet.eachRow(row=>{
    let c,n
    row.eachCell((cell,i)=>{
     const t=normalizedText(cell.text).replace(/[^a-z0-9]/g,'')
     if(/^(ma(so)?(nv|nhanvien|cbnv|ns)?|msnv|employeeid|id|code)$/.test(t))c=i
     if(/^(ho(va)?ten|ten(nv|nhanvien)|fullname|name)|^ten$/.test(t))n=i
    })
    if(c&&n){codeCol=c;nameCol=n;return}
    if(!codeCol)return
    const cell=row.getCell(codeCol),name=clean(row.getCell(nameCol).text)
    if(cell.master===row.getCell(nameCol).master)return
    let code=clean(cell.text)
    if(/^0+$/.test(cell.numFmt)&&/^\d+$/.test(code))code=code.padStart(cell.numFmt.length,'0')
    if((code||name)&&!/^tong (cong|so)/.test(normalizedText(name)))result.push({code,name})
   })
  })
  return result
 }
 // Clear long grid lines before OCR so the code and name read as one line.
 async function prepare(file){
  const img=await createImageBitmap(file),canvas=document.createElement('canvas')
  const scale=Math.min(3,1800/img.width,3400/img.height)
  const w=canvas.width=Math.round(img.width*scale),h=canvas.height=Math.round(img.height*scale)
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='white';ctx.fillRect(0,0,w,h);ctx.drawImage(img,0,0,w,h);img.close()
  const pixels=ctx.getImageData(0,0,w,h),d=pixels.data
  const xs=new Uint32Array(w),ys=new Uint32Array(h)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=(y*w+x)*4
   if(d[i+1]<118){xs[x]++;ys[y]++}
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=(y*w+x)*4
   d[i]=d[i+1]=d[i+2]=Math.max(xs[x-2]||0,xs[x-1]||0,xs[x],xs[x+1]||0,xs[x+2]||0)>h*.50||Math.max(ys[y-2]||0,ys[y-1]||0,ys[y],ys[y+1]||0,ys[y+2]||0)>w*.46||d[i+1]>140?255:0
  }
  ctx.putImageData(pixels,0,0)
  return canvas
 }
 async function photo(file,id){
  let engine
  try{
   engine=await vietnameseOCR(m=>{if(run===id&&m.status==='recognizing text')status.textContent='Đang đọc ảnh… '+Math.round(m.progress*100)+'%'})
   if(run!==id)return []
   worker=engine
   await engine.setParameters({tessedit_pageseg_mode:'6'})
   const {data:{text}}=await engine.recognize(await prepare(file))
   const rows=[]
   for(const line of text.split('\n')){
    const match=line.match(/(?:^|[^\d])([a-zA-Z]{0,3}\d{4,12})(?!\d)/)
    if(!match)continue
    if(/^20[0-9]{2}$/.test(match[1])&&(/ngay|ca truc/.test(normalizedText(line))||line.includes("/")))continue
    const strip=s=>clean(s.replace(/[^\p{L}\p{M} '-]/gu,' '))
    const name=strip(line.slice(match.index+match[0].length))||strip(line.slice(0,match.index))
    if(name||match[1].length>=5)rows.push({code:match[1],name})
   }
   return rows
  }finally{
   if(engine)engine.terminate()
   if(worker===engine)worker=null
  }
 }
 function add({name='',code=''}){
  const line=document.createElement('div')
  line.className='importLine'
  line.innerHTML='<div><input type="checkbox" aria-label="Chọn người này"><input aria-label="Họ tên" placeholder="Họ tên" maxlength="60"><input aria-label="Mã nhân viên" placeholder="Mã NV" maxlength="24"></div><small></small>'
  const [check,n,c]=line.querySelectorAll('input')
  n.value=name;c.value=code
  const entry={line,check,n,c,label:line.lastChild}
  entries.push(entry);list.append(line)
  line.oninput=e=>validate(e.target===check?null:entry)
  line.onchange=()=>list.dispatchEvent(new Event('listmetadata'))
  return n
 }
 function validate(changed){
  const saved=members(),codes=new Map(),names=new Map(),selected=[]
  let existing=0,review=0
  for(const row of entries){
   const {check,n,c,label}=row,name=clean(n.value),code=clean(c.value),key=codeKey(code),nk=normalizedText(name)
   const same=saved.find(p=>key&&codeKey(p.code)===key)
   const similar=saved.find(p=>nk&&normalizedText(p.name)===nk)
   let block='',warn=''
   if(same){
    block=(same.active?'Đã có trong đội':'Đã rời đội')+' · '+same.name
    existing++
   }else if(!name||!code)block='Bổ sung '+(!name?'họ tên':'mã nhân viên')
   else if(name.length>60||code.length>24)block='Tên hoặc mã quá dài'
   else if(codes.has(key))block='Trùng mã trong tệp · '+codes.get(key)
   else if(similar)warn='Trùng tên với '+(similar.active?'người trong đội':'người đã rời đội')+' · '+(similar.code||'chưa có mã')
   else if(names.has(nk))warn='Trùng tên trong tệp · '+names.get(nk)
   if(warn)warn+=' · Chỉ chọn nếu khác người'
   if(block||warn)review++
   listItem(row.line,{name,code,state:block?'Trùng hoặc thiếu':warn?'Cần kiểm tra':'Sẵn sàng'})
   label.textContent=block||warn
   check.disabled=!!block
   if(block)check.checked=false
   else if(row===changed||row.state!==warn)check.checked=!warn
   row.state=block||warn
   if(check.checked){
    codes.set(key,name);names.set(nk,code)
    selected.push({name,code})
   }
  }
  status.textContent=entries.length+' dòng · '+existing+' mã đã có · '+(review-existing)+' cần kiểm tra'
  $('saveImport').disabled=!selected.length
  $('saveImport').textContent='Xác nhận thêm '+selected.length
  return selected
 }
 $('importStaff').onclick=()=>{
  $('importTitle').textContent='Nhập nhân sự'
  $('importPick').hidden=false;$('importColumns').hidden=$('importActions').hidden=true
  status.textContent='';modal.showModal()
 }
 $('cancelImport').onclick=()=>modal.close()
 modal.addEventListener('close',()=>{
  status.removeAttribute('data-motion-busy')
  run++;worker?.terminate();worker=null;list.replaceChildren();entries=[]
 })
 for(const [button,input,parse] of [['chooseSheet','sheetInput',excel],['choosePhoto','photoInput',photo]]){
  $(button).onclick=()=>$(input).click()
  $(input).onchange=async e=>{
   const file=e.target.files[0];e.target.value=''
   if(!file)return
   const id=++run
   $('importPick').hidden=true
   status.textContent='Đang đọc danh sách…'
   status.setAttribute('data-motion-busy','')
   try{
    const rows=await parse(file,id)
    if(id!==run)return
    if(!rows.length)throw Error('empty')
    $('importTitle').textContent='Kiểm tra nhân sự'
    rows.forEach(add);validate();$('importColumns').hidden=$('importActions').hidden=false
    list.scrollTop=0
   }catch(err){
    if(id!==run)return
    $('importPick').hidden=false
    status.textContent=parse===photo?'Không đọc được danh sách. Thử cắt sát mã và tên hoặc dùng Excel.':'Hãy chọn file .xlsx có tiêu đề Mã nhân viên và Họ tên.'
   }finally{
    if(id===run)status.removeAttribute('data-motion-busy')
   }
  }
 }
 $('extraRow').onclick=()=>{const field=add({});validate();field.focus()}
 $('saveImport').onclick=()=>{
  const rows=validate()
  if(!rows.length)return
  const added=rows.map(p=>({...p,id:crypto.randomUUID(),active:true,rank:'',salary:'',basis:'',phone:''}))
  if(!storeMembers([...members(),...added]))return
  modal.close();$('staffSearchInput').value='';$('needInfo').setAttribute('aria-pressed','false')
  render();toast('Đã thêm '+rows.length+' người vào đội')
 }
})()
