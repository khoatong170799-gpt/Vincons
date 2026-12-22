const openQuickAttendance=(()=>{
 const dialog=$('roll'),list=$('rollList'),date=$('rollDate'),search=$('rollSearch')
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
  $('rollHome').hidden=!['home','mine','crew'].includes(tab)
  $('rollHint').textContent=(daily&&tab==='crew'?formatDay(workDateInput.value):'Hôm nay')+' · '+summary(daily&&tab==='crew'?workDateInput.value:today,active())
 }
 window.rollRefresh()
 let day,rows=[],undo,operation='',timeChoice='',notice='',personId=null
 const save=$('rollSave'),selectAll=$('rollSelectAll')
 const shiftTimes=[shifts[0][1],shifts[2][2],shifts[3][1],shifts[0][2]]
 const selected=()=>rows.filter(r=>r.box.checked&&!listRowHidden(r.line))
 const actionName=(value=operation)=>value==='in'?'Check-in':'Check-out'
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
  $('rollAction').hidden=!time||!!personId
  $('rollIn').setAttribute('aria-pressed',String(operation==='in'))
  $('rollOut').setAttribute('aria-pressed',String(operation==='out'))
  draw('')
  list.scrollTop=0
 }
 function controls(msg){
  if(msg!==undefined)notice=msg
  const picked=selected()
  const group=rows.filter(r=>!r.box.disabled&&!listRowHidden(r.line))
  $('rollCount').textContent='Đã chọn '+picked.length
  save.textContent=timeChoice?actionName()+' · '+timeChoice+(!personId&&picked.length?' · '+picked.length+' người':''):'Chọn mốc giờ để điểm danh'
  save.disabled=!timeChoice||!picked.length
  selectAll.disabled=!group.length
  selectAll.textContent=group.length&&group.every(r=>r.box.checked)?'Bỏ chọn tất cả':'Chọn tất cả'
  selectAll.onclick=()=>{
   const all=group.every(r=>r.box.checked)
   for(const r of group)r.box.checked=!all
   controls()
  }
  $('rollMsg').textContent=notice||(timeChoice&&!group.length?'Không có nhân viên phù hợp với thao tác này.':'')
  $('rollFeedback').hidden=!$('rollMsg').textContent&&!undo
  $('rollUndo').hidden=!undo
 }
 function filter(msg){
  const query=normalizedText(search.value)
  for(const r of rows){
   r.line.hidden=!normalizedText(memberLabel(r.person)).includes(query)
   if(r.line.hidden)r.box.checked=false
  }
  controls(msg)
 }
 function draw(msg,keepSelection=false){
  const checked=new Set(keepSelection?selected().map(row=>row.person.id):[])
  const people=active().filter(p=>!personId||p.id===personId),names=new Set(),duplicates=new Set()
  for(const p of people){
   const name=normalizedText(p.name)
   if(names.has(name))duplicates.add(name)
   names.add(name)
  }
  $('rollSummary').textContent=personId?formatDay(day):currentTeamName()+' · '+people.length+' người · '+summary(day,people)
  const start=personId?manualEntry(day,personId)?.a||'':''
  buttons.forEach((btn,i)=>{
   btn.disabled=!!personId&&(!onDuty(day,personId)||shiftTimes[i]<=start)
   btn.querySelector('.rollPreset').textContent=actionName(personId||i%2?'out':'in')
  })
  rows=people.map(person=>{
   const {id,name,code}=person,entry=read(day,id),working=onDuty(day,id)
   const line=element('label',''),box=document.createElement('input')
   box.type='checkbox'
   box.disabled=!timeChoice||!!entry||(operation==='out'?!working||timeChoice<=(manualEntry(day,id)?.a||''):working)
   box.hidden=!!personId
   box.checked=!box.disabled&&(!!personId||checked.has(id))
   box.onchange=()=>controls()
   const title=(personId||duplicates.has(normalizedText(name)))&&code?memberLabel(person):name
   const status=entry?(entry.night?'Phân ca':entry.mode===5?'Phép năm':entry.mode===1?'Nghỉ':units(duration(entry))+' công'):working?(manualEntry(day,id)?.a?'Vào '+manualEntry(day,id).a:'Đang làm'):'Chưa vào'
   line.append(box,element('b',title),element('small',status,working?'working':''))
   const ot=teamOTAt(day,id)
   if(ot)line.querySelector('b').append(element('small',otCaption(ot),'crewMemberOT'))
   if(!personId)listItem(line,{name,code,state:entry?'Đã ghi công':working?'Đang làm':'Chưa vào'})
   return {person,line,box}
  })
  list.replaceChildren(...rows.map(r=>r.line))
  if(!rows.length){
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
   // Preserve fixed shift labels for exact matches. Other times use the existing custom-hours record.
   const mode=[0,2,3].find(i=>shifts[i][1]===start&&shifts[i][2]===time)??4
   const rank=entry?.rank||person.rank||''
   const data=checkingIn?{mode:0,pending:true,a:time,b:'',rank,note:entry?.note||''}:
    {mode,a:start,b:time,rank,note:entry?.note||'',quickAttendance:true}
   const key=storageKey(day,id)
   changes.push({key,id,before:localStorage.getItem(key),after:JSON.stringify(data)})
  }
  if(apply(changes))draw('Đã '+actionName()+' lúc '+time+' cho '+changes.length+' người.')
 }
 $('rollUndo').onclick=()=>{if(undo&&apply(undo,true))draw('Đã hoàn tác.')}
 $('rollIn').onclick=()=>{if(timeChoice&&operation!=='in')selectPlan(timeChoice,'in')}
 $('rollOut').onclick=()=>{if(timeChoice&&operation!=='out')selectPlan(timeChoice,'out')}
 save.onclick=record
 $('rollClose').onclick=()=>dialog.close()
 $('rollDay').onclick=()=>{dialog.close();showTab('crew');setDay(day)}
 $('rollOvertime').onclick=()=>{
  const ids=selected().map(row=>row.person.id)
  openTeamOvertime(day,()=>draw('Đã lưu tăng ca.',true),ids)
 }
 list.addEventListener('listfilter',()=>{
  for(const r of rows)if(listRowHidden(r.line))r.box.checked=false
  controls()
 })
 search.oninput=()=>filter()
 date.onchange=()=>{
  if(!date.value||!date.validity.valid){date.value=day;return}
  day=date.value;undo=null;search.value='';selectPlan('','')
 }
 function open(id=null){
  refresh();refreshCredits()
  if(id&&!active().some(p=>p.id===id))return
  if(id&&!onDuty(today,id)){
   edit(today,id)
   return
  }
  personId=id
  dialog.toggleAttribute('data-person',!!id)
  date.max=today
  date.value=day=!id&&tab==='crew'&&daily?workDateInput.value:today
  search.value='';undo=null
  selectPlan('','')
  dialog.showModal()
  const focusTarget=buttons.find(btn=>!btn.disabled)||$('rollClose')
  focusTarget.focus()
 }
 $('rollHome').onclick=$('rollQuick').onclick=()=>open()
 return open
})()
