function dailyImageData(day){
 const me=myProfile(),people=members(),roster=[],overtime=[]
 if(teams().length>1){
  const leader=teamMembership(me,people)
  let conflict=false
  for(const p of people){
   const r=read(day,p.id),teamOT=otEntries.find(shift=>shift.day===day&&shift.worker===p.id)
   const isLeader=p===leader
   const t=teamOTAt(day,p.id)
   if(t?.personalSource&&teamOT&&(t.start!==teamOT.start||t.end!==teamOT.end))conflict=true
   const pending=onDuty(day,p.id)
   if(!p.active&&!r&&!t&&!pending)continue
   const person={name:p.name,code:p.code||'',self:isLeader}
   roster.push({...person,r,entry:manualEntry(day,p.id),pending:!r&&pending})
   overtime.push({...person,t})
  }
  return {day,roster,overtime,hasOT:overtime.some(p=>p.t),recorded:roster.some(p=>p.r||p.pending),conflict}
 }
 const {person:linked,ambiguous}=matchProfile(me,people)
 const ot=new Map(otEntries.filter(t=>t.day===day).map(t=>[t.worker,t]))
 const personal=read(day),personalOT=myShifts.find(t=>t.day===day)
 const team=linked&&read(day,linked.id)
 const teamOT=linked&&ot.get(linked.id)
 const conflict=!!((personal&&team&&(personal.mode!==team.mode||personal.a!==team.a||personal.b!==team.b))||
  (personalOT&&teamOT&&(personalOT.start!==teamOT.start||personalOT.end!==teamOT.end)))
 function append(p,r,t,pending,entry){
  if(!p.active&&!r&&!pending&&!t)return
  const person={name:p.name,code:p.code||'',self:!!p.self}
  roster.push({...person,r,entry,pending:!r&&pending})
  overtime.push({...person,t})
 }
 if(me&&!ambiguous)append({name:me.name,code:me.code||linked?.code,active:true,self:true},
  personal||team,personalOT||teamOT,linked&&onDuty(day,linked.id),
  personal||!linked?manualEntry(day):manualEntry(day,linked.id))
 for(const p of people)if(p!==linked)append(p,read(day,p.id),ot.get(p.id),onDuty(day,p.id),manualEntry(day,p.id))
 return {day,roster,overtime,hasOT:overtime.some(p=>p.t),conflict,recorded:roster.some(p=>p.r||p.pending)}
}
function imageColumns(person,index,ot=false){
 const {name,code,r,t,entry=r}=person
 const cells=[String(index+1),code,name,'','','','','','','','','','']
 if(t){
  cells[6]=t.start||''
  cells[7]=t.end||''
  cells[12]=t.note||''
  return cells
 }
 if(ot)return cells
 const {start,end,note}=recordedPunches(entry)
 const afternoon=time=>entry?.mode===3||(entry?.mode!==2&&minutes(time)>=720)
 if(start)cells[afternoon(start)?6:3]=start
 if(end)cells[afternoon(end)?7:4]=end
 cells[12]=note
 return cells
}
function drawAttendanceImage(canvas,{day,ot,rows}){
 const widths=[76,202,418,176,176,116,176,176,124,138,236,224,196]
 const headings=['STT','MÃ NHÂN\nVIÊN','HỌ TÊN NV VÀO/RA CA','GIỜ VÀO','GIỜ RA','SÁNG','GIỜ VÀO','GIỜ RA','CHIỀU','TỔNG\nCÔNG','KÝ XÁC NHẬN','NHÂN VIÊN\nKIỂM SOÁT','GHI CHÚ']
 const left=80,top=174,header=94,rowH=51
 const width=widths.reduce((a,b)=>a+b),rowCount=Math.max(28,rows.length),bottom=top+header+rowH*rowCount
 const scale=Math.min(1,15000/(bottom+230),Math.sqrt(15000000/((width+left*2)*(bottom+230))))
 canvas.width=Math.ceil((width+left*2)*scale)
 canvas.height=Math.ceil((bottom+230)*scale)
 const ctx=canvas.getContext('2d')
 ctx.scale(scale,scale)
 ctx.fillStyle='white';ctx.fillRect(0,0,width+2*left+1,bottom+231)
 ctx.textBaseline='middle';ctx.textAlign='center'
 function text(value,x,y,size,w,bold=false,clock=false){
  ctx.fillStyle=clock?'#143b80':'#13171e'
  ctx.font=(bold?'bold ':'')+size+'px '+(clock?'Arial, sans-serif':'"Times New Roman", serif')
  ctx.fillText(value,x,y,w)
 }
 text('BẢNG THEO DÕI CHẤM CÔNG THEO NGÀY',left+width/2,66,46,width,true)
 text('Ca trực: '+(ot?'Tăng ca':'……………'),left+161,137,30,320,true)
 text('Ngày '+formatDay(day),left+548,137,30,410,true)
 text('Tổ trưởng:   '+(rows.find(p=>p.self)?.name||'……………'),left+width-260,137,30,515,true)
 // Fill before drawing the grid to keep all 13 columns and borders visible.
 for(let i=0;i<rowCount;i++){
  const person=rows[i]
  let fill=reportRowFill(i)
  if(person){
   if(ot?person.t:person.r?.mode===5)fill='FFF2B8'
   else if(!ot&&!person.pending&&(!person.r||person.r.mode===1))fill='FFDCDC'
  }
  ctx.fillStyle='#'+fill
  ctx.fillRect(left,top+header+i*rowH,width,rowH)
 }
 ctx.strokeStyle='#20252d';ctx.lineWidth=2
 ctx.strokeRect(left,top,width,bottom-top)
 ctx.beginPath()
 let x=left
 widths.forEach((w,i)=>{
  if(i){ctx.moveTo(x,top);ctx.lineTo(x,bottom)}
  const lines=headings[i].split('\n')
  lines.forEach((line,j)=>text(line,x+w/2,top+header/2+(j-(lines.length-1)/2)*34,29,w-10,true))
  x+=w
 })
 for(let y=top+header;y<bottom;y+=rowH){ctx.moveTo(left,y);ctx.lineTo(left+width,y)}
 ctx.lineWidth=1.6;ctx.stroke()
 rows.forEach((p,i)=>{
  let x=left
  imageColumns(p,i,ot).forEach((value,k)=>{
   const clock=[3,4,6,7].includes(k)
   if(value)text(value,x+widths[k]/2,top+header+rowH*(i+.5),clock?31:27,widths[k]-12,p.self&&k<3,clock)
   x+=widths[k]
  })
 })
 text('Xác nhận Đại Đội Trưởng',left+350,bottom+42,27,620,true)
 text('Xác nhận Giám Sát CV KTHT',left+width/2,bottom+42,27,640,true)
 text('Xác nhận Tổ Trưởng',left+width-300,bottom+42,27,570,true)
}

;(()=>{
 const dialog=$('imagesDialog'),grid=$('imgGrid'),canvas=$('imgCanvas'),status=$('imgStatus')
 const nativeFolder=!!window.VinconsFiles?.chooseReportFolder
 const chosen=new Set(),cache=new Map(),rangeStart=$('imgRangeStart'),rangeEnd=$('imgRangeEnd')
 let view,kind,jobs=[],sample=0,busy=false
 function get(d){
  if(!cache.has(d))cache.set(d,dailyImageData(d))
  return cache.get(d)
 }
 function days(){
  const [y,m]=view.split('-').map(Number)
  const last=new Date(y,m,0).getDate()
  return Array.from({length:last},(_,i)=>view+'-'+pad(i+1))
 }
 function hasData(day){
  const data=get(day)
  return (kind!=='ot'&&data.recorded)||(kind!=='regular'&&data.hasOT)
 }
 function preview(){
  $('imgSample').hidden=!jobs.length
  if(!jobs.length)return
  const job=jobs[sample]
  $('imgCaption').textContent=(job.ot?'Tăng ca':'Công ngày')+' · '+formatDay(job.day)+' ('+(sample+1)+'/'+jobs.length+')'
  $('samplePrev').disabled=!sample
  $('sampleNext').disabled=sample===jobs.length-1
  drawAttendanceImage(canvas,job)
 }
 function update(){
  status.textContent=''
  const me=myProfile(),match=teams().length>1?{}:matchProfile(me,members())
  $('meReport').hidden=teams().length>1
  $('meReport').classList.toggle('warn',!me||!!match.ambiguous)
  $('meReport').textContent=!me?'Chưa có hồ sơ cá nhân. Chạm để thêm bạn vào bảng.':
   match.ambiguous?'Hồ sơ chưa khớp rõ ràng. Chạm để chọn lại trước khi xuất.':
   'Tổ trưởng · '+me.name
  for(const btn of $('imgTypes').children)btn.setAttribute('aria-pressed',btn.dataset.kind===kind)
  $('imgMonth').textContent='Tháng '+view.slice(5)+'/'+view.slice(0,4)
  $('imgPrev').disabled=view==='1900-01'
  $('imgNext').disabled=view>=today.slice(0,7)
  grid.replaceChildren(...['T2','T3','T4','T5','T6','T7','CN'].map(d=>element('span',d)))
  days().forEach((day,i)=>{
   const btn=element('button',String(i+1))
   if(!i)btn.style.gridColumnStart=(new Date(day+'T12:00').getDay()+6)%7+1
   btn.disabled=day>today
   if(!btn.disabled&&hasData(day))btn.className='hasWork'
   btn.dataset.date=day
   btn.setAttribute('aria-label',formatDay(day))
   btn.setAttribute('aria-pressed',chosen.has(day))
   btn.onclick=()=>{
    if(!chosen.delete(day))chosen.add(day)
    update()
   }
   grid.append(btn)
  })
  const selectedDays=[...chosen].sort()
  $('imgSelection').hidden=!selectedDays.length
  $('imgSelectionLabel').textContent='Ngày đã chọn · '+selectedDays.length
  $('imgSelectedDates').replaceChildren(...selectedDays.map(day=>{
   const label=formatDay(day),remove=action(label+' ×',()=>{
    chosen.delete(day)
    update()
   },'secondary')
   remove.setAttribute('aria-label','Bỏ chọn ngày '+label)
   return remove
  }))
  jobs=[]
  let missingIn=0,missingOut=0,conflicts=false,empty=0
  for(const day of selectedDays){
   const data=get(day)
   if(kind!=='ot'){
    jobs.push({day,ot:false,rows:data.roster})
    for(const row of data.roster){
     const {start,end}=recordedPunches(row.entry)
     if(start&&!end)missingOut++
     if(end&&!start)missingIn++
    }
    if(!data.recorded)empty++
   }
   if(kind!=='regular'&&data.hasOT){
    jobs.push({day,ot:true,rows:data.overtime})
   }
   if(data.conflict)conflicts=true
  }
  const notes=[]
  if(conflicts)notes.push('Công của bạn khác giữa hai sổ. Ảnh ưu tiên sổ cá nhân.')
  if(missingOut)notes.push(missingOut+' lượt thiếu giờ ra.')
  if(missingIn)notes.push(missingIn+' lượt thiếu giờ vào.')
  if(empty)notes.push(empty+' ngày chưa chấm, bảng công sẽ trống giờ.')
  if(kind==='ot'&&chosen.size>jobs.length)notes.push('Bỏ qua ngày không có tăng ca.')
  $('imgNote').textContent=notes.join(' ')
  $('imgCount').textContent=chosen.size+' ngày · '+jobs.length+' ảnh PNG'
  $('imgSave').disabled=!jobs.length||!!match.ambiguous
  $('imgZip').hidden=jobs.length<2||!nativeFolder||!!match.ambiguous
  $('imgSave').textContent=jobs.length<2?'Lưu ảnh PNG':nativeFolder?'Xuất hàng loạt · '+jobs.length+' ảnh':'Xuất hàng loạt · ZIP ('+jobs.length+' ảnh)'
  sample=0;preview()
 }
 function open(day,type){
  if(busy)return
  refreshCredits();cache.clear();chosen.clear()
  view=day.slice(0,7);kind=type
  rangeStart.max=rangeEnd.max=today
  rangeStart.value=rangeEnd.value=day
  rangeEnd.setCustomValidity('')
  $('imgRange').open=$('imgSelection').open=false
  if(hasData(day)||tab==='crew'&&daily||$('roll').open||type==='ot')chosen.add(day)
  dialog.showModal();update();$('imgScroll').scrollTop=0
 }
 $('meReport').onclick=()=>personalEditor.open(()=>{
  refreshCredits();cache.clear();update()
 })
 $('imgOpen').onclick=()=>open(daily?workDateInput.value:month===today.slice(0,7)?today:month+'-01','both')
 $('imgDay').onclick=()=>open(workDateInput.value,'regular')
 $('imgRoll').onclick=()=>open($('rollDate').value,'both')
 $('imgOT').onclick=()=>open(otDate.value>today?today:otDate.value,'ot')
 $('imgClose').onclick=()=>dialog.close()
 for(const btn of $('imgTypes').children)btn.onclick=()=>{kind=btn.dataset.kind;update()}
 $('imgPrev').onclick=()=>{view=offset(view+'-01',-1).slice(0,7);update()}
 $('imgNext').onclick=()=>{view=offset(view+'-28',4).slice(0,7);update()}
 $('imgMarked').onclick=()=>{
  for(const day of days())if(day<=today&&hasData(day))chosen.add(day)
  update()
 }
 rangeStart.oninput=rangeEnd.oninput=()=>rangeEnd.setCustomValidity('')
 $('imgRangeForm').onsubmit=e=>{
  e.preventDefault()
  const start=rangeStart.value,end=rangeEnd.value
  if(!rangeStart.validity.valid||!rangeEnd.validity.valid)return
  if(start>end){
   rangeEnd.setCustomValidity('Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.')
   rangeEnd.reportValidity()
   return
  }
  for(let day=start;day<=end;day=offset(day,1))chosen.add(day)
  view=start.slice(0,7)
  $('imgSelection').open=true
  update()
 }
 $('imgClear').onclick=()=>{chosen.clear();update()}
 $('samplePrev').onclick=()=>{sample--;preview()}
 $('sampleNext').onclick=()=>{sample++;preview()}
 $('imgZoom').onclick=()=>{
  $('zoomTitle').textContent=$('imgCaption').textContent
  $('zoomScroll').append(canvas)
  $('imgLarge').showModal()
  $('zoomScroll').scrollTo(0,0)
 }
 $('zoomClose').onclick=()=>$('imgLarge').close()
 $('imgLarge').onclose=()=>$('imgZoom').append(canvas)
 function lock(value){
  busy=value
  $('imgScroll').inert=value
  for(const btn of $('imgScroll').querySelectorAll('button'))if(value)btn.disabled=true
  $('imgClose').disabled=$('imgZip').disabled=value
  $('imgSave').disabled=value||!jobs.length
 }
 dialog.oncancel=e=>{if(busy)e.preventDefault()}
 dialog.onclose=()=>{
  if(!busy){cache.clear();jobs=[];canvas.width=1}
 }
 async function download(folder){
  if(busy||!jobs.length)return
  lock(true)
  let saved=0
  const buffer=document.createElement('canvas')
  try{
   if(folder){
    status.textContent='Chọn một thư mục để lưu các ảnh.'
    const ok=await new Promise(resolve=>{
     window.reportFolderChosen=resolve
     if(!VinconsFiles.chooseReportFolder())resolve(false)
    })
    if(!ok){status.textContent='Chưa chọn thư mục. Có thể chọn Lưu ZIP.';return}
   }
   const archive=!folder&&jobs.length>1?new JSZip():null
   for(const [i,job] of jobs.entries()){
    if(!dialog.open)break
    status.textContent='Đang xuất ảnh '+(i+1)+'/'+jobs.length+'…'
    drawAttendanceImage(buffer,job)
    const blob=await new Promise(resolve=>buffer.toBlob(resolve,'image/png'))
    if(!blob)throw Error('Không tạo được ảnh.')
    const filename=(job.ot?'Tang-ca-':'Bang-cong-')+job.day+'.png'
    if(archive)archive.file(filename,blob)
    else await saveFile(blob,filename,folder)
    saved++
   }
   if(archive&&dialog.open){
    status.textContent='Đang đóng gói ảnh…'
    const zip=await archive.generateAsync({type:'blob',compression:'STORE'})
    await saveFile(zip,'VINCONS-'+jobs[0].day+'_'+jobs.at(-1).day+'.zip')
   }
   if(folder)status.textContent='Đã lưu '+saved+' ảnh vào thư mục đã chọn.'
   else status.textContent=saved>1?'Đã lưu '+saved+' ảnh PNG trong file ZIP.':'Đã lưu ảnh PNG.'
  }catch(e){
   status.textContent=(folder?'Đã lưu '+saved+'/'+jobs.length+' ảnh. ':'')+(e.message||'Không xuất được ảnh.')
  }finally{
   buffer.width=1
   if(folder)VinconsFiles.endReports()
   lock(false)
   if(dialog.open){
    const message=status.textContent
    for(const btn of $('imgScroll').querySelectorAll('button'))btn.disabled=false
    const last=sample
    update()
    if(last&&last<jobs.length){sample=last;preview()}
    status.textContent=message
   }
   if(!dialog.open){cache.clear();jobs=[];canvas.width=1}
  }
 }
 $('imgSave').onclick=()=>download(nativeFolder&&jobs.length>1)
 $('imgZip').onclick=()=>download(false)
})()
