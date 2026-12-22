const reconcileKey='personal.reconcile.v1'
const hrNumber=value=>{
 const text=String(value??'').trim()
 if(!/^\d+(?:[.,]\d{1,3})?$/.test(text))return null
 const number=Number(text.replace(',','.'))
 return Number.isFinite(number)?number:null
}
const roundedWork=n=>Math.round(n*1000)/1000
const workText=n=>n.toLocaleString('vi-VN',{maximumFractionDigits:3})
function hrDate(value){
 if(value instanceof Date)return isNaN(value)?'':value.toISOString().slice(0,10)
 if(Number.isInteger(value)&&value>20000&&value<100000)return hrDate(new Date((value-25569)*86400000))
 const s=String(value??'').trim()
 const d=s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/)
 const iso=d?d[3]+'-'+pad(d[2])+'-'+pad(d[1]):s
 if(!/^\d{4}-\d{2}-\d{2}$/.test(iso))return ''
 const date=new Date(iso+'T00:00:00Z')
 return !isNaN(date)&&date.toISOString().startsWith(iso)?iso:''
}
function hrTime(value){
 if(value instanceof Date)return (value.getUTCHours()*3600+value.getUTCMinutes()*60+value.getUTCSeconds())/60
 if(typeof value==='number'&&value>=0&&value<1)return Math.round(value*86400)/60
 const match=String(value??'').trim().match(/^(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?$/)
 if(!match||+match[1]>23||+match[2]>59||+(match[3]||0)>59)return null
 return +match[1]*60+ +match[2]+ +(match[3]||0)/60
}
function hrShift(start,end){
 const a=hrTime(start),b=hrTime(end)
 if(a===null||b===null||a>=b)return null
 return Number(a<=420&&b>=660)/2+Number(a<=810&&b>=1050)/2
}
// Use the company's daily credit when present. Clock ranges are a fallback.
function hrWork(amount,start,end,status){
 const number=hrNumber(amount)
 if(number!==null&&number<=1)return number
 if(/^OFF$/i.test(String(status??'').trim()))return 0
 return hrShift(start,end)
}
function readHrSheet(book){
 const rows=[]
 const columnKeys=['code','date','amount','start','end','status']
 const aliases=[
  /^(ma(so)?(nv|nhanvien|cbnv)|msnv|employeeid|code)$/,
  /^(ngay|ngaycong|ngaylamviec|ngaychamcong|date)$/,
  /^(cong|socong|tongcong|congthucte|congtinh|congquydoi|workdays)$/,
  /^(giovao|checkin|vaoca|timein)$/,
  /^(giora|checkout|raca|timeout)$/,
  /^(trangthai|status|loaica|maca)$/
 ]
 book.eachSheet(sheet=>{
  let columns=null
  sheet.eachRow(row=>{
   const cells=Object.entries(row.values)
   const detected=Object.fromEntries(cells.flatMap(([i,v])=>{
    const index=aliases.findIndex(re=>re.test(normalizedText(String(v??'')).replace(/[^a-z0-9]/g,'')))
    return index<0?[]:[[columnKeys[index],+i]]
   }))
   if(detected.date&&(detected.code||detected.amount||detected.start)){columns=detected;return}
   // Headerless layout from the supplied sample: A code, E date, G status, H/I clocks, final daily credit.
   const col=columns||{code:1,date:5,status:7,start:8,end:9}
   const value=i=>{
    if(!i)return undefined
    const v=row.getCell(i).value
    return v&&typeof v==='object'&&!(v instanceof Date)?v.result??v.text??row.getCell(i).text:v
   }
   const date=hrDate(value(col.date))
   if(!date)return
   const code=String(value(col.code)??'').trim()
   const lastValue=cells.filter(([i,v])=>+i>9&&v!==''&&v!=null).at(-1)
   const amount=col.amount?value(col.amount):!columns&&lastValue?value(Number(lastValue[0])):undefined
   rows.push({date,code,value:hrWork(amount,value(col.start),value(col.end),value(col.status))})
  })
 })
 return rows
}
function readHrPhoto(text){
 return text.split(/\r?\n/).flatMap(line=>{
  const dateMatch=line.match(/\b\d{1,2}[./-]\d{1,2}[./-]\d{4}\b/)
  if(!dateMatch)return []
  const date=hrDate(dateMatch[0])
  if(!date)return []
  const code=line.slice(0,dateMatch.index).trim().match(/^\d{5,}/)?.[0]||''
  const right=line.slice(dateMatch.index+dateMatch[0].length)
  const clocks=[...right.matchAll(/\b\d{1,2}[:.]\d{2}[:.]\d{2}\b/g)].map(m=>m[0])
  const amount=right.trim().match(/\b[01][,.]\d{3}$/)?.[0]
  return [{date,code,value:hrWork(amount,clocks[0],clocks[1],/\bOFF\b/i.test(right)?'OFF':'')}]
 })
}
;(()=>{
 const dialog=$('reconcile'), rows=$('reconcileRows'), total=$('hrTotal'), status=$('reconcileStatus')
 const scopes=[...$('reconcileScopes').querySelectorAll('button')]
 let cycle, scope, draft, run=0
 const dayRange=()=>cycleDays(cycle).filter(d=>scope===2||(d<=cycle+'-10')===(scope===0))
 const appWork=d=>roundedWork(duration(read(d)||{})/480)
 const codeKey=value=>String(value??'').trim().replace(/\s/g,'').toUpperCase()
 const valueAt=d=>{
  const value=hrNumber(draft.days[d])
  return value!==null&&value<=1?value:null
 }
 const mismatch=(a,b)=>Math.abs(a-b)>0.001
 const deltaText=n=>(n>0?'+':'')+workText(n)
 function renderSummary(){
  const days=dayRange()
  const app=roundedWork(days.reduce((n,d)=>n+duration(read(d)||{})/480,0))
  const marked=days.filter(d=>valueAt(d)!==null)
  const reported=hrNumber(total.value)
  const full=marked.length===days.length
  const hr=reported??(full?roundedWork(marked.reduce((n,d)=>n+valueAt(d),0)):null)
  const delta=hr===null?null:roundedWork(hr-app)
  const summary=$('reconcileSummary')
  summary.replaceChildren(element('b','App '+workText(app)+' công'),
   element('b',hr===null?'Nhân sự —':'Nhân sự '+workText(hr)+' công'),
   element('span',delta===null?'Nhập tổng hoặc đủ các ngày để so tổng.':delta?'Lệch '+deltaText(delta)+' công':'Tổng công khớp',delta?'needs':''),
   element('small',marked.length+'/'+days.length+' ngày có số công nhân sự'))
 }
 function renderResult(day,cell,row){
  const hr=valueAt(day),n=appWork(day)
  const different=hr===null||mismatch(hr,n)
  cell.textContent=hr===null?'Thiếu số liệu':different?deltaText(roundedWork(hr-n)):'Khớp'
  cell.classList.toggle('needs',different)
  listItem(row,{date:day,hours:n*8,state:hr===null?'Thiếu số liệu':different?'Lệch':'Khớp'})
  row.hidden=$('reconcileOnlyDiff').checked&&!different&&!row.contains(document.activeElement)
 }
 function draw(){
  const days=dayRange()
  $('reconcileDates').textContent=formatDay(days[0])+' – '+formatDay(days.at(-1))
  scopes.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===scope)))
  total.value=draft.totals[scope]??''
  rows.replaceChildren(...days.map(day=>{
   const tr=element('tr',''),input=document.createElement('input'),result=element('td','')
   input.inputMode='decimal'
   input.setAttribute('aria-label','Công nhân sự ngày '+formatDay(day))
   input.value=draft.days[day]??''
   input.oninput=()=>{
    draft.days[day]=input.value.trim()
    input.setAttribute('aria-invalid',String(!!input.value&&(valueAt(day)===null||valueAt(day)>1)))
    renderResult(day,result,tr)
    renderSummary()
   }
   input.onchange=()=>rows.dispatchEvent(new Event('listmetadata'))
   const cell=element('td','')
   cell.append(input)
   tr.append(element('th',shortDate(day)),element('td',workText(appWork(day))),cell,result)
   renderResult(day,result,tr)
   return tr
  }))
  renderSummary()
 }
 function backup(){return JSON.parse(localStorage.getItem(reconcileKey)||'[]')}
 $('openReconcile').onclick=()=>{
  cycle=shownCycle
  scope=2
  draft=backup().find(row=>row.cycle===cycle)||{cycle,days:{},totals:{}}
  $('reconcilePeriod').textContent='Kỳ công '+monthName(cycle)
  $('reconcileOnlyDiff').checked=false
  status.textContent=''
  draw()
  dialog.showModal()
 }
 $('reconcileClose').onclick=()=>dialog.close()
 dialog.addEventListener('close',()=>{
  status.removeAttribute('data-motion-busy')
  run++
 })
 for(const button of scopes)button.onclick=()=>{scope=Number(button.dataset.scope);draw()}
 total.oninput=()=>{draft.totals[scope]=total.value.trim();renderSummary()}
 $('reconcileOnlyDiff').onchange=draw
 $('reconcileSave').onclick=()=>{
  const invalid=(value,max)=>value&&(hrNumber(value)===null||hrNumber(value)>max)
  if(Object.values(draft.days).some(value=>invalid(value,1))||
   Object.values(draft.totals).some(value=>invalid(value,cycleDays(cycle).length))){
   status.textContent='Kiểm tra lại số công. Mỗi ngày nhập từ 0 đến 1 công.'
   return
  }
  try{
   localStorage.setItem(reconcileKey,JSON.stringify([...backup().filter(row=>row.cycle!==cycle),draft]))
   status.textContent='Đã lưu đối chiếu kỳ '+monthName(cycle)+'.'
  }catch{status.textContent='Không lưu được. Kiểm tra dung lượng máy.'}
 }
 function review(imported,isPhoto){
  const days=new Set(cycleDays(cycle))
  const inPeriod=imported.filter(row=>days.has(row.date))
  if(!inPeriod.length)throw Error('Không tìm thấy ngày thuộc kỳ '+monthName(cycle)+'.')
  const code=codeKey(myProfile()?.code)
  const codes=new Set(inPeriod.map(row=>codeKey(row.code)).filter(Boolean))
  if(codes.size>1&&!code)throw Error('Bảng có nhiều mã nhân viên. Nhập mã của fen trong Hồ sơ cá nhân trước.')
  const relevant=inPeriod.filter(row=>{
   const rowCode=codeKey(row.code)
   return code&&codes.size?rowCode===code:codes.size<=1
  })
  if(!relevant.length)throw Error('Không tìm thấy mã nhân viên cá nhân trong bảng. Kiểm tra hồ sơ hoặc nhập công thủ công.')
  const credits=new Map(),conflicts=new Set()
  for(const row of relevant){
   if(row.value===null)continue
   if(credits.has(row.date)&&credits.get(row.date)!==row.value)conflicts.add(row.date)
   else credits.set(row.date,row.value)
  }
  for(const day of conflicts)credits.delete(day)
  if(!credits.size)throw Error('Chưa đọc được số công rõ ràng. Fen có thể nhập trực tiếp ở các dòng bên dưới.')
  const replaced=[...credits].some(([day,value])=>valueAt(day)!==null&&valueAt(day)!==value)
  if(replaced&&!confirm('Dùng số công vừa nhập để thay các ngày trùng trong phần đối chiếu?'))return
  for(const [day,value] of credits)draft.days[day]=String(value)
  draw()
  status.textContent='Đã đọc '+credits.size+' ngày'+(conflicts.size?' · '+conflicts.size+' ngày có dữ liệu mâu thuẫn':'')+
   (isPhoto?'. So lại với ảnh trước khi lưu.':'. Kiểm tra số công trước khi lưu.')
 }
 for(const [suffix,isPhoto] of [['Excel',false],['Photo',true]]){
  const button=$('reconcile'+suffix),fileInput=$('reconcile'+suffix+'File')
  button.onclick=()=>fileInput.click()
  fileInput.onchange=async()=>{
   const file=fileInput.files[0]
   fileInput.value=''
   if(!file)return
   const current=++run
   status.textContent=isPhoto?'Đang đọc ảnh trên máy…':'Đang đọc bảng công…'
   status.setAttribute('data-motion-busy','')
   let worker
   try{
    let entries
    if(isPhoto){
     worker=await vietnameseOCR(()=>{})
     await worker.setParameters({tessedit_pageseg_mode:"6"})
     const result=await worker.recognize(file)
     entries=readHrPhoto(result.data.text)
    }else{
     const book=new ExcelJS.Workbook()
     await book.xlsx.load(await file.arrayBuffer())
     entries=readHrSheet(book)
    }
    if(run===current&&dialog.open)review(entries,isPhoto)
   }catch(error){
    if(run===current&&dialog.open)status.textContent=error.message||'Không đọc được tệp. Hãy thử nhập thủ công.'
   }finally{
    if(run===current)status.removeAttribute('data-motion-busy')
    await worker?.terminate()
   }
  }
 }
})()
