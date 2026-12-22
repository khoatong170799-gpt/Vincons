const otKey=teamKey('team.overtime.v1')
const personalOTKey='personal.overtime.v1'
const myWorker='@personal'
const getOvertime=(personal=false)=>JSON.parse(localStorage.getItem(personal?personalOTKey:otKey)||'[]')
let myShifts=[]
const nightCredits=new Map()
let otEntries=[]
const teamOTByDay=new Map()
const teamOTAt=(day,id)=>teamOTByDay.get(day)?.get(id)
const teamOTOn=day=>[...(teamOTByDay.get(day)?.values()||[])]
// A personal shift can join a multi-team report only through its matching roster.
function personalOTBelongsHere(me,leader){
 if(!leader)return false
 if(me.memberId)return me.memberId===leader.id
 return !teams().some(team=>team.id!==activeTeam&&teamMembership(me,
  JSON.parse(localStorage.getItem(teamKey('team.members',team.id))||'[]')))
}

function indexTeamOvertime(){
 teamOTByDay.clear()
 const people=members(),ids=new Set(people.map(p=>p.id))
 function add(shift){
  if(!teamOTByDay.has(shift.day))teamOTByDay.set(shift.day,new Map())
  teamOTByDay.get(shift.day).set(shift.worker,shift)
 }
 for(const shift of otEntries)if(ids.has(shift.worker))add(shift)
 if(!myShifts.length||typeof myProfile!=='function')return
 const me=myProfile(),multiple=teams().length>1
 const leader=multiple?teamMembership(me,people):matchProfile(me,people).person
 if(!leader||(multiple&&!personalOTBelongsHere(me,leader)))return
 for(const shift of myShifts)add({...shift,worker:leader.id,personalSource:true})
}
// Derive credits from shifts instead of writing duplicate attendance records.
function refreshCredits(){
 otEntries=getOvertime()
 myShifts=getOvertime(true)
 indexTeamOvertime()
 nightCredits.clear()
 for(const t of [...otEntries,...myShifts])if(t.night)nightCredits.set(t.worker+'@'+offset(t.day,1),t)
}
const overtimeStart='18:00'
const otMinutes=t=>t.end?(minutes(t.end)-minutes(t.start)+1440)%1440:0
const otTotal=(id,days)=>days.reduce((sum,day)=>{
 const shift=teamOTAt(day,id)
 return sum+(shift&&!shift.night?otMinutes(shift):0)
},0)
function otCaption(t,showTimes=false){
 const title=t.night?(t.personalSource?'Phân ca cá nhân':'Phân ca'):t.end?'Tăng ca '+hours(otMinutes(t)):'Đang tăng ca'
 return title+(showTimes?' · '+(t.end?t.start+'–'+t.end:'Từ '+t.start):'')
}
const otSearch=employeeSearch('otSearch',['otPeople'])
const otDate=$('otDate')
otDate.value=today
function changeOTDay(day){
 if(day<otDate.min||day>otDate.max)day=today
 otDate.value=day
 if(day<=today&&month!==day.slice(0,7)){
  month=day.slice(0,7)
  render()
 }else renderOT()
}
otDate.onchange=()=>changeOTDay(otDate.value)
$('prevOT').onclick=()=>changeOTDay(offset(otDate.value,-1))
$('nextOT').onclick=()=>changeOTDay(offset(otDate.value,1))
function saveOT(rows,personal=false){
 try{localStorage.setItem(personal?personalOTKey:otKey,JSON.stringify(rows))}
 catch{alert('Không lưu được tăng ca. Hãy kiểm tra dung lượng.');render();return false}
 render()
 return true
}
const personalOTDialog=$('personalOTDialog')
const personalOTDay=$('personalOTDay'),personalOTStart=$('personalOTStart'),personalOTEnd=$('personalOTEnd')
function loadPersonalOTForm(){
 const existing=getOvertime(true).find(t=>t.day===personalOTDay.value)
 personalOTStart.value=existing?.start||overtimeStart
 personalOTEnd.value=existing?.end||''
 personalOTEnd.disabled=!!existing?.night
 $('personalOTInfo').textContent=existing?'Đã có ca ngày này. Lưu sẽ cập nhật giờ đã ghi.':''
}
personalOTDay.onchange=loadPersonalOTForm
$('personalOTCancel').onclick=()=>personalOTDialog.close()
$('personalOTForm').onsubmit=e=>{
 e.preventDefault()
 const day=personalOTDay.value,rows=getOvertime(true)
 const i=rows.findIndex(t=>t.day===day)
 const entry={...(rows[i]||{day,worker:myWorker,night:false}),start:personalOTStart.value,end:personalOTEnd.value}
 if(!otMinutes(entry)||(entry.night&&minutes(entry.start)<=120)){
  $('personalOTInfo').textContent=entry.night?'Ca phân đến 02:00 cần giờ bắt đầu sau 02:00.':'Giờ bắt đầu và kết thúc phải khác nhau.'
  return
 }
 if(i<0)rows.push(entry)
 else rows[i]=entry
 otDate.value=day
 if(day<=today)month=day.slice(0,7)
 if(saveOT(rows,true)){
  personalOTDialog.close()
  toast('Đã lưu tăng ca ngày '+formatDay(day))
 }
}
$('addOT').onclick=()=>{
 const day=otDate.value
 if(tab==='mine'){
  personalOTDay.min=otDate.min
  personalOTDay.max=otDate.max
  personalOTDay.value=day
  loadPersonalOTForm()
  personalOTDialog.showModal()
  return
 }
 openTeamOvertime(day)
}
$('homeOvertimeShortcut').onclick=()=>{
 refresh()
 openTeamOvertime(today)
}
function openTeamOvertime(day,onSaved,initialIds=[]){
 refreshCredits()
 const endInput=$('otSharedEnd'),finish=$('otFinishGroup'),status=$('otGroupStatus')
 const people=members().filter(p=>p.active&&!teamOTAt(day,p.id))
 const isOngoing=shift=>shift.day===day&&!shift.night&&!shift.end
 const ongoing=()=>getOvertime().filter(isOngoing)
 if(!people.length&&!ongoing().length){
  if(!members().some(p=>p.active)){showTab('staff');openMember()}
  else toast('Đã thêm tất cả nhân viên trong đội.')
  return
 }
 $('otHint').textContent=formatDay(day)+' · Bắt đầu '+overtimeStart+'. Có thể để trống giờ ra để kết thúc cả nhóm sau.'
 endInput.value=status.textContent=''
 const eligible=new Set(people.map(p=>p.id))
 const selected=new Set(initialIds.filter(id=>eligible.has(id)))
 function update(){
  const count=ongoing().length
  finish.hidden=!count
  finish.disabled=!endInput.value
  finish.textContent='Kết thúc tăng ca · '+count+' người'
  $('otSave').disabled=!selected.size
  $('otSave').textContent=selected.size?'Thêm '+selected.size+' người':'Thêm'
 }
 $('otPeople').replaceChildren(...people.map(p=>{
  const row=checkRow(memberLabel(p),selected.has(p.id),checked=>{
   if(checked)selected.add(p.id)
   else selected.delete(p.id)
   update()
  })
  indexEmployee(row,p)
  return listItem(row,{name:p.name,code:p.code,rank:p.rank})
 }))
 if(!people.length)$('otPeople').append(element('p','Mọi nhân viên trong đội đã có ca ngày này.'))
 endInput.oninput=()=>{status.textContent='';update()}
 const saved=()=>{
  $('otPicker').close()
  onSaved?.()
 }
 finish.onclick=()=>{
  const rows=getOvertime(),end=endInput.value,shifts=rows.filter(isOngoing)
  if(!end||!shifts.length)return
  if(shifts.some(t=>t.start===end)){
   status.textContent='Giờ kết thúc cần khác giờ bắt đầu của từng ca.'
   return
  }
  if(saveOT(rows.map(t=>isOngoing(t)?{...t,end}:t))){
   saved()
   toast('Đã kết thúc tăng ca lúc '+end+' cho '+shifts.length+' người.')
  }
 }
 update()
 $('otSearchInput').value=''
 otSearch()
 $('otForm').onsubmit=e=>{
  e.preventDefault()
  const end=endInput.value
  if(end===overtimeStart){status.textContent='Giờ kết thúc cần khác giờ bắt đầu.';return}
  refreshCredits()
  const rows=getOvertime()
  for(const p of members()){
   if(!p.active||!selected.has(p.id)||teamOTAt(day,p.id))continue
   rows.push({day,worker:p.id,rank:p.rank||'',start:overtimeStart,end,night:false})
  }
  if(saveOT(rows))saved()
 }
 $('otPicker').showModal()
 $('otPeople').scrollTop=0
}
function updateOT(t,changes){
 const personal=t.worker===myWorker
 const rows=getOvertime(personal)
 const i=rows.findIndex(x=>x.day===t.day&&x.worker===t.worker)
 if(i<0||JSON.stringify(rows[i])!==JSON.stringify(t)){
  toast('Lịch vừa thay đổi. Vui lòng kiểm tra lại.')
  render()
  return
 }
 if(!changes)rows.splice(i,1)
 else{
  const next={...t,...changes}
  if(!next.start||(next.end===next.start)||(!next.end&&(personal||next.night))){
   toast('Chọn hai giờ hợp lệ, khác nhau.')
   renderOT()
   return
  }
  if(next.night&&minutes(next.start)<=120){
   alert('Ca đến 02:00 sáng hôm sau cần giờ bắt đầu sau 02:00.')
   renderOT()
   return
  }
  const tomorrow=offset(t.day,1)
  const prior=manualEntry(tomorrow,personal?null:t.worker)
  if(next.night&&prior&&duration(prior)!==480){
   alert('Ngày '+formatDay(tomorrow)+' đã ghi '+label(prior)+'. Hãy kiểm tra và sửa công ngày đó trước khi phân ca.')
   renderOT()
   return
  }
  rows[i]=next
 }
 saveOT(rows,personal)
}
function renderOT(){
 const panel=$('overtime')
 const personal=tab==='mine',inline=tab==='crew'&&daily
 const dailyHolder=$('dailyOT'),personalHolder=$('personalOTFold')
 panel.hidden=!personal&&tab!=='crew'
 personalHolder.hidden=!personal
 if(panel.hidden){clearProofs();return}
 if(inline||personal){
  const holder=inline?dailyHolder:personalHolder
  if(panel.parentNode!==holder)holder.append(panel)
 }else if([dailyHolder,personalHolder].includes(panel.parentNode))$('otHome').after(panel)
 if(inline)otDate.value=workDateInput.value
 else if(!otDate.value.startsWith(month)&&otDate.value<=today)otDate.value=month===today.slice(0,7)?today:month+'-01'
 $('otTitle').hidden=inline||personal
 $('otDateControls').hidden=inline
 $('imgOT').hidden=personal
 const day=otDate.value
 renderProofs(day)
 $('prevOT').disabled=day===otDate.min
 $('nextOT').disabled=day===otDate.max
 const people=new Map(members().map(p=>[p.id,p]))
 const rows=personal?myShifts.filter(t=>t.day===day):teamOTOn(day)
 $('addOT').textContent=personal?'Ghi tăng ca':'Thêm'
 $('otTitle').textContent=personal?'Tăng ca cá nhân':'Tăng ca'
 const sum=rows.reduce((s,t)=>s+(t.night?0:otMinutes(t)),0)
 const nights=rows.filter(t=>t.night).length
 const working=rows.filter(t=>!t.end).length
 if(inline)$('dailyOTSummary').textContent=rows.length?rows.length+' người · '+hours(sum)+(nights?' · '+nights+' phân ca':''):'Chưa có tăng ca'
 $('otStats').textContent=rows.length?rows.length+' người · '+hours(sum)+' tăng ca thường · '+nights+' phân ca'+(working?' · '+working+' đang tăng ca':''):'Chọn “Thêm” để ghi tăng ca cho đội.'
 if(personal){
  $('personalOTSummary').textContent=formatDay(day)+' · '+(nights?'Phân ca':hours(sum))
  $('otStats').textContent=rows.length?(nights?'Phân ca đến 02:00 sáng hôm sau':'Tăng ca thường · '+hours(sum)):'Chưa ghi tăng ca ngày này.'
 }
 $('otList').replaceChildren()
 for(const t of rows){
  const row=element('div','','otRow'),head=element('div','','split')
  const name=personal?'Cá nhân':memberLabel(people.get(t.worker))
  if(t.personalSource){
   head.append(element('b',name),action('Sổ cá nhân',()=>{
    showTab('mine')
    changeOTDay(day)
    $('personalOTFold').open=true
    $('personalOTFold').scrollIntoView()
   },'secondary'))
   row.append(head,element('p',otCaption(t,true)+' · Từ sổ cá nhân'))
   $('otList').append(listItem(row,{name,time:t.start,hours:otMinutes(t),state:t.night?'Phân ca':'Tăng ca thường'}))
   continue
  }
  head.append(element('b',personal?'Giờ tăng ca':name),action('Xóa',()=>{
   if(confirm('Xóa lịch tăng ca của '+name+' ngày '+formatDay(day)+'?'+(t.night?' Công tự tính ngày sau cũng sẽ được gỡ.':'')))updateOT(t,null)
  },'remove'))
  const times=element('div','','row otTimes')
  for(const field of ['start','end']){
   const label=element('label',field==='start'?'Từ':'Đến')
   const input=document.createElement('input')
   input.type='time'
   input.value=t[field]
   input.disabled=field==='end'&&t.night
   input.onchange=()=>updateOT(t,{[field]:input.value})
   label.append(input)
   times.append(label)
  }
  times.append(element('strong',t.end?hours(otMinutes(t)):'Đang tăng ca'))
  const night=checkRow('Phân ca',t.night,on=>updateOT(t,on?
   {night:true,normalEnd:t.end,end:'02:00'}:{night:false,end:t.normalEnd||(personal?t.end:'')}))
  const footer=element('div','','split otFooter')
  footer.append(night)
  if(t.night)footer.append(element('b','1 công ngày '+formatDay(offset(day,1))))
  else if(t.end&&t.end<t.start)footer.append(element('span','Qua ngày hôm sau'))
  row.append(head,times,footer)
  $('otList').append(listItem(row,{name,time:t.start,hours:otMinutes(t),state:t.night?'Phân ca':t.end?'Tăng ca thường':'Đang tăng ca'}))
 }
}
function personalOTReport(days,m){
 const report=$('myOTReport')
 const entries=myShifts.filter(t=>days.includes(t.day)).sort((a,b)=>a.day.localeCompare(b.day))
 const regular=entries.filter(t=>!t.night)
 const first=regular.reduce((s,t)=>s+(t.day<=m+'-10'?otMinutes(t):0),0)
 const total=regular.reduce((s,t)=>s+otMinutes(t),0)
 const credited=days.filter(day=>nightCredits.has(myWorker+'@'+day))
 const title=element('div','','split')
 title.append(element('b','Tăng ca thường'),element('b',hours(total)))
 report.replaceChildren(title,element('p','Lần 1 · '+hours(first)+'　 Lần 2 · '+hours(total-first)))
 if(credited.length)report.append(element('p','Đã tính '+credited.length+' công phân ca vào ngày '+credited.map(shortDate).join(', ')+'.'))
 for(const t of entries){
  const line=action('',()=>{
   changeOTDay(t.day)
   $('personalOTFold').open=true
   $('overtime').scrollIntoView()
  },'split')
  line.append(element('b',shortDate(t.day)),element('span',t.start+' – '+t.end),element('b',t.night?'1 công '+shortDate(offset(t.day,1)):hours(otMinutes(t))))
  report.append(listItem(line,{date:t.day,hours:otMinutes(t),state:t.night?'Phân ca':'Tăng ca thường'}))
 }
}
