function attendanceEntry(start,end,previous,rank){
 const note=previous?.note||''
 const data={a:start,b:end,rank:previous?.rank||rank||'',note}
 if(!start&&!end)return note?{...data,mode:4,attendanceNoteOnly:true}:null
 if(!end)return {...data,mode:0,pending:true}
 const mode=[0,2,3].find(i=>shifts[i][1]===start&&shifts[i][2]===end)??4
 return {...data,mode,quickAttendance:true}
}

const openAttendanceCorrection=(()=>{
 const dialog=$('rollCorrection'),confirm=$('rollRemoveConfirm')
 const start=$('rollCorrectionIn'),end=$('rollCorrectionOut'),error=$('rollCorrectionError')
 let current
 function report(message){
  error.textContent=message
  error.hidden=!message
 }
 function save(a,b){
  const {day,id,person,key,snapshot,entry,onSave}=current
  if(a&&b&&a>=b){report('Giờ ra phải sau giờ vào.');return}
  refreshCredits()
  if(read(day,id)?.night||localStorage.getItem(key)!==snapshot){
   report('Dữ liệu đã thay đổi. Hãy đóng và mở lại bản ghi.')
   return
  }
  const next=attendanceEntry(a,b,entry,person.rank)
  try{
   if(next)localStorage.setItem(key,JSON.stringify(next))
   else localStorage.removeItem(key)
  }catch{
   report('Không lưu được. Hãy kiểm tra dung lượng.')
   return
  }
  dialog.close()
  render()
  onSave?.()
  toast(a?'Đã sửa điểm danh':b?'Đã xóa giờ vào':'Đã xóa giờ điểm danh')
 }
 $('rollCorrectionForm').onsubmit=e=>{
  e.preventDefault()
  if(!start.value&&current.entry.a){
   report('Dùng nút Xóa giờ vào để xác nhận.')
   return
  }
  save(start.value,end.value)
 }
 $('rollRemoveIn').onclick=()=>{
  const {entry,person}=current
  $('rollRemoveMessage').textContent='Xóa giờ vào '+entry.a+' của '+memberLabel(person)+'?'
  $('rollKeepMessage').textContent=entry.b?'Giữ giờ ra '+entry.b+' và báo thiếu giờ vào.':'Người này sẽ quay về trạng thái chưa điểm danh.'
  confirm.showModal()
 }
 $('rollRemoveSave').onclick=()=>{
  confirm.close()
  save('',current.entry.b||'')
 }
 $('rollRemoveCancel').onclick=()=>confirm.close()
 $('rollCorrectionClose').onclick=$('rollCorrectionCancel').onclick=()=>dialog.close()
 $('rollOpenCredit').onclick=()=>{
  dialog.close()
  edit(current.day,current.id)
 }
 return function(day,id,onSave){
  refreshCredits()
  const person=members().find(p=>p.id===id),key=storageKey(day,id)
  const snapshot=localStorage.getItem(key),entry=JSON.parse(snapshot)
  if(!person||read(day,id)?.night||!(entry?.a||entry?.b))return false
  current={person,day,id,key,snapshot,entry,onSave}
  start.value=entry.a||''
  end.value=entry.b||''
  $('rollCorrectionPerson').textContent=memberLabel(person)+' · '+formatDay(day)
  $('rollRemoveIn').hidden=!entry.a
  report('')
  dialog.showModal()
  return true
 }
})()

const openQuickAttendance=(()=>{
 const dialog=$('roll'),list=$('rollList'),date=$('rollDate'),search=$('rollSearch'),options=$('rollOptions')
 const links=[...$('dock').querySelectorAll('[data-page]')]
 for(const btn of links){
  btn.prepend($(btn.dataset.page).querySelector('svg').cloneNode(true))
  btn.onclick=()=>showTab(btn.dataset.page)
 }
 $('rollHome').prepend($('rollQuick').querySelector('svg').cloneNode(true))
 const active=()=>members().filter(p=>p.active)
 const summary=(day,people)=>people.filter(p=>onDuty(day,p.id)).length+' đang làm · '+people.filter(p=>duration(read(day,p.id)||{})).length+' đã ghi công'+(teamOTByDay.has(day)?' · Có tăng ca':'')
 window.rollRefresh=()=>{
  for(const btn of links)btn.setAttribute('aria-current',tab===btn.dataset.page?'page':'false')
  const shortcut=$('rollHome'),slot=$(tab==='home'?'homeRollSlot':'rollShortcutSlot')
  if(shortcut.parentElement!==slot)slot.append(shortcut)
  $('rollHome').hidden=!['home','mine','crew'].includes(tab)
  $('rollHint').textContent=(daily&&tab==='crew'?formatDay(workDateInput.value):'Hôm nay')+' · '+summary(daily&&tab==='crew'?workDateInput.value:today,active())
 }
 window.rollRefresh()
 let day,rows=[],undo,operation='',timeChoice='',notice='',personId=null
 let recorded=false,draft={},draftSaved=true
 const save=$('rollSave'),selectAll=$('rollSelectAll')
 const shiftTimes=[shifts[0][1],shifts[2][2],shifts[3][1],shifts[0][2]]
 const selected=()=>rows.filter(r=>r.box?.checked&&!r.box.disabled)
 const actionName=(value=operation)=>value==='in'?'Check-in':'Check-out'
 const draftKey=()=>teamKey('vincons.rollDraft.'+day)
 const planKey=()=>timeChoice+'|'+operation
 function persistDraft(){
  if(personId)return
  try{
   if(Object.keys(draft).length>1)localStorage.setItem(draftKey(),JSON.stringify(draft))
   else localStorage.removeItem(draftKey())
   draftSaved=true
  }catch{draftSaved=false}
 }
 function rememberSelection(){
  if(personId||!timeChoice||recorded)return
  const ids=selected().map(row=>row.person.id)
  if(ids.length)draft[planKey()]=ids
  else delete draft[planKey()]
  draft.last=planKey()
  persistDraft()
 }
 function restorePlan(){
  draft={}
  draftSaved=true
  if(!personId){
   try{draft=JSON.parse(localStorage.getItem(draftKey()))||{}}
   catch{draftSaved=false}
  }
  const [time,value]=(draft.last||'').split('|')
  if(!personId&&shiftTimes.includes(time)&&['in','out'].includes(value))selectPlan(time,value)
  else selectPlan(personId?'':shiftTimes[0],personId?'':'in')
 }
 const buttons=shiftTimes.map((time,index)=>{
  const suggested=index%2?'out':'in'
  const btn=action('',()=>{
   const planned=personId?'out':suggested
   if(time!==timeChoice||operation!==planned)selectPlan(time,planned)
  },'secondary')
  btn.append(element('strong',time),element('span',actionName(suggested),'rollPreset'))
  return btn
 })
 $('rollTimeChoices').replaceChildren(...buttons)
 function selectPlan(time,value){
  timeChoice=time
  operation=value
  buttons.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(shiftTimes[i]===time)))
  $('rollAction').hidden=!time||!!personId||recorded
  $('rollIn').setAttribute('aria-pressed',String(operation==='in'))
  $('rollOut').setAttribute('aria-pressed',String(operation==='out'))
  draw('')
  list.scrollTop=0
 }
 function controls(msg){
  if(msg!==undefined)notice=msg
  const picked=selected()
  const group=rows.filter(r=>r.box&&!r.box.disabled&&!listRowHidden(r.line))
  const visible=rows.filter(r=>!listRowHidden(r.line)).length
  const hiddenPicked=picked.filter(r=>listRowHidden(r.line)).length
  $('rollCount').textContent=recorded?visible+' người':visible+' người · Đã chọn '+picked.length
  $('rollDraftNote').hidden=recorded||!!personId||!picked.length
  $('rollDraftNote').textContent=(draftSaved?'Đã lưu tạm · Chờ xác nhận':'Đã chọn · Chưa lưu được tiến trình')+
    (hiddenPicked?' · '+hiddenPicked+' ngoài bộ lọc':'')
  save.textContent=timeChoice?actionName()+' · '+timeChoice+(!personId&&picked.length?' · '+picked.length+' người':''):'Chọn mốc giờ để điểm danh'
  save.disabled=!timeChoice||!picked.length
  selectAll.disabled=!group.length
  selectAll.textContent=group.length&&group.every(r=>r.box.checked)?'Bỏ chọn kết quả':'Chọn kết quả'
  selectAll.onclick=()=>{
   const all=group.every(r=>r.box.checked)
   for(const r of group)r.box.checked=!all
   rememberSelection()
   controls()
  }
  $('rollMsg').textContent=notice||(recorded&&!visible?'Chưa thấy người đã điểm danh.':timeChoice&&!recorded&&!visible?'Không tìm thấy nhân viên.':'')
  $('rollFeedback').hidden=!$('rollMsg').textContent&&!undo
  $('rollUndo').hidden=!undo
 }
 function filter(msg){
  const terms=normalizedText(search.value).trim().split(/\s+/)
  for(const r of rows){
   const name=normalizedText(memberLabel(r.person))
   r.line.hidden=!terms.every(term=>name.includes(term))
  }
  controls(msg)
 }
 function draw(msg){
  const checked=new Set(draft[planKey()]||[])
  const people=active().filter(p=>!personId||p.id===personId)
  const marked=members().map(person=>({person,...recordedPunches(manualEntry(day,person.id))}))
    .filter(row=>row.start||row.end)
  $('rollSummary').textContent=personId?formatDay(day):currentTeamName()+' · '+people.length+' người · '+summary(day,people)
  $('rollRecordedCount').textContent=marked.length
  const start=personId?manualEntry(day,personId)?.a||'':''
  buttons.forEach((btn,i)=>{
   btn.disabled=!!personId&&(!onDuty(day,personId)||shiftTimes[i]<=start)
   btn.querySelector('.rollPreset').textContent=actionName(personId||i%2?'out':'in')
  })
  rows=recorded?marked.map(({person,start,end})=>{
   const state=!start?'Thiếu giờ vào':end?'Đã check-out':'Đang làm'
   const line=action('',()=>{
    if(!openAttendanceCorrection(day,person.id,()=>draw('')))controls('Bản ghi thuộc công phân ca hoặc đã thay đổi.')
   },'rollRecordedRow')
   line.setAttribute('aria-label','Sửa điểm danh cho '+memberLabel(person))
   line.setAttribute('aria-haspopup','dialog')
   const identity=element('span','','rollIdentity')
   identity.append(element('b',person.name))
   if(person.code)identity.append(element('small',person.code,'rollCode'))
   const times=element('span','','rollRecordedTimes')
   times.append(element('b',state,!start?'rollMissing':''),element('small',[start&&'Vào '+start,end&&'Ra '+end].filter(Boolean).join(' · ')))
   const next=element('span','›','rollChevron')
   next.setAttribute('aria-hidden','true')
   line.append(identity,times,next)
   listItem(line,{name:person.name,code:person.code,state})
   return {person,line}
  }):people.map(person=>{
   const {id,name,code}=person,entry=read(day,id),working=onDuty(day,id)
   const line=element('label',''),box=document.createElement('input')
   box.type='checkbox'
   box.disabled=!timeChoice||!!entry||(operation==='out'?!working||timeChoice<=(manualEntry(day,id)?.a||''):working)
   box.hidden=!!personId
   box.checked=!box.disabled&&(!!personId||checked.has(id))
   box.onchange=()=>{rememberSelection();controls()}
   const status=entry?(entry.night?'Phân ca':entry.mode===5?'Phép năm':entry.mode===1?'Nghỉ':units(duration(entry))+' công'):working?(manualEntry(day,id)?.a?'Vào '+manualEntry(day,id).a:'Đang làm'):'Chưa vào'
   const identity=element('span','','rollIdentity')
   identity.append(element('b',personId?memberLabel(person):name))
   if(code&&!personId)identity.append(element('small',code,'rollCode'))
   line.append(box,identity,element('small',status,working?'working':''))
   const ot=teamOTAt(day,id)
   if(ot)identity.append(element('small',otCaption(ot),'crewMemberOT'))
   if(!personId)listItem(line,{name,code,state:entry?'Đã ghi công':working?'Đang làm':'Chưa vào'})
   return {person,line,box}
  })
  list.replaceChildren(...rows.map(r=>r.line))
  if(!recorded&&!rows.length){
   const add=element('button','＋ Thêm nhân sự','secondary')
   add.onclick=()=>{dialog.close();showTab('staff')}
   list.append(element('p','Đội chưa có nhân viên.'),add)
  }
  filter(msg)
 }
 function apply(changes,reverse=false){
  if(changes.some(c=>localStorage.getItem(c.key)!==c.before||read(day,c.id)?.night)){
   undo=null;render();draw('Dữ liệu đã đổi. Hãy chọn lại.');return
  }
  const store=(k,v)=>v===null?localStorage.removeItem(k):localStorage.setItem(k,v)
  const written=[]
  try{
   for(const c of changes){store(c.key,c.after);written.push(c)}
  }catch{
   for(const c of written.reverse())store(c.key,c.before)
   controls('Không lưu được. Hãy kiểm tra dung lượng.');return
  }
  undo=reverse?null:changes.map(c=>({...c,before:c.after,after:c.before}))
  render()
  return true
 }
 function record(){
  const picked=selected(),time=timeChoice
  if(!operation||!picked.length||!shiftTimes.includes(time))return
  refreshCredits()
  const available=active(),checkingIn=operation==='in',changes=[]
  for(const {person:{id}} of picked){
   const person=available.find(p=>p.id===id),entry=manualEntry(day,id)
   if(!person||read(day,id)||onDuty(day,id)===checkingIn){
    undo=null;render();draw('Trạng thái đã đổi. Hãy chọn lại.');return
   }
   const start=entry?.a||''
   if(!checkingIn&&time<=start){
    draw('Giờ check-out phải sau giờ check-in.');return
   }
   const data=attendanceEntry(checkingIn?time:start,checkingIn?'':time,entry,person.rank)
   const key=storageKey(day,id)
   changes.push({key,id,before:localStorage.getItem(key),after:JSON.stringify(data)})
  }
  if(apply(changes)){
   if(!personId){delete draft[planKey()];persistDraft()}
   draw('Đã '+actionName()+' lúc '+time+' cho '+changes.length+' người.')
  }
 }
 $('rollUndo').onclick=()=>{if(undo&&apply(undo,true))draw('Đã hoàn tác.')}
 $('rollIn').onclick=()=>{if(timeChoice&&operation!=='in')selectPlan(timeChoice,'in')}
 $('rollOut').onclick=()=>{if(timeChoice&&operation!=='out')selectPlan(timeChoice,'out')}
 save.onclick=record
 $('rollClose').onclick=()=>dialog.close()
 dialog.addEventListener('pointerdown',event=>{
  if(options.open&&!options.contains(event.target))options.open=false
 })
 dialog.addEventListener('cancel',event=>{
  if(!options.open)return
  event.preventDefault()
  options.open=false
  options.querySelector('summary').focus()
 })
 $('imgRoll').addEventListener('click',()=>{options.open=false})
 $('rollDay').onclick=()=>{dialog.close();showTab('crew');setDay(day)}
 $('rollOvertime').onclick=()=>{
  const ids=selected().map(row=>row.person.id)
  options.open=false
  openTeamOvertime(day,()=>draw('Đã lưu tăng ca.'),ids)
 }
 function showRecorded(value){
  recorded=value
  $('rollPick').setAttribute('aria-pressed',String(!value))
  $('rollRecorded').setAttribute('aria-pressed',String(value))
  $('rollClock').hidden=$('rollTools').hidden=save.hidden=value
  $('rollAction').hidden=value||!!personId||!timeChoice
  draw('')
  list.scrollTop=0
 }
 $('rollPick').onclick=()=>showRecorded(false)
 $('rollRecorded').onclick=()=>showRecorded(true)
 list.addEventListener('listfilter',()=>controls())
 search.oninput=()=>filter()
 date.onchange=()=>{
  if(!date.value||!date.validity.valid){date.value=day;return}
  day=date.value;undo=null;search.value='';restorePlan()
 }
 function open(id=null){
  refresh();refreshCredits()
  if(id&&!active().some(p=>p.id===id))return
  if(id&&!onDuty(today,id)){
   edit(today,id)
   return
  }
  personId=id
  recorded=false
  options.open=false
  dialog.toggleAttribute('data-person',!!id)
  date.max=today
  date.value=day=!id&&tab==='crew'&&daily?workDateInput.value:today
  search.value='';undo=null
  restorePlan()
  $('rollPick').setAttribute('aria-pressed','true')
  $('rollRecorded').setAttribute('aria-pressed','false')
  $('rollClock').hidden=$('rollTools').hidden=save.hidden=false
  dialog.showModal()
  const focusTarget=buttons.find(btn=>!btn.disabled)||$('rollClose')
  focusTarget.focus()
 }
 $('rollHome').onclick=$('rollQuick').onclick=()=>open()
 return open
})()
