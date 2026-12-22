function renderTodayHome(people){
 const list=$('homeWorkers'),date=$('homeDate')
 date.dateTime=today
 date.textContent=formatDay(today)
 const attendance=people.flatMap(person=>{
  const {start,end}=recordedPunches(manualEntry(today,person.id))
  return start||end?[{person,start,end}]:[]
 }).sort((a,b)=>Number(Boolean(a.end))-Number(Boolean(b.end)))
 const completed=attendance.filter(row=>row.end).length
 $('homeWorkingCount').replaceChildren(element('strong',attendance.length-completed),document.createTextNode(' đang làm'))
 $('homePendingCount').replaceChildren(element('strong',people.length-attendance.length),document.createTextNode(' chưa vào'))
 $('homeCompletedCount').replaceChildren(element('strong',completed),document.createTextNode(' đã check-out'))
 $('homeProgress').max=people.length||1
 $('homeProgress').value=attendance.length
 $('homeProgressCount').textContent=attendance.length+'/'+people.length
 $('homeEmpty').hidden=!!attendance.length
 list.replaceChildren(...attendance.map(({person,start,end})=>{
  const row=element('div','','homeWorker'),top=element('div','','split homeWorkerTop')
  const name=element('div','','homeWorkerName')
  const state=end?'Đã check-out':'Đang làm'
  const attendanceButton=action(person.name,()=>openQuickAttendance(person.id),'homeWorkerAttendance')
  attendanceButton.setAttribute('aria-haspopup','dialog')
  attendanceButton.setAttribute('aria-label','Chấm công nhanh cho '+memberLabel(person))
  name.append(attendanceButton)
  if(person.code)name.append(element('span',person.code))
  top.append(name,element('span',state,'statusPill'+(end?'':' statusWorking')))
  const punches=element('div','','row homeWorkerTime')
  punches.append(element('span',start?'Vào '+start:'Thiếu giờ vào'))
  if(end)punches.append(element('span','Ra '+end))
  const bottom=element('div','','split homeWorkerBottom')
  if(person.phone){
   bottom.append(enableCopy(element('span',displayPhone(person.phone),'number'),person.phone,true),phoneActions(person))
  }else{
   bottom.append(element('span','Chưa có số điện thoại','homeMissingPhone'))
   bottom.append(action('Bổ sung',()=>{showTab('staff',person.id);openMember(person.id);$('phone').focus()},'secondary'))
  }
  row.append(top,punches,bottom)
  return listItem(row,{name:person.name,code:person.code,time:start||end,state})
 }))
}
$('homeAttendance').onclick=()=>{showTab('crew');setDay(today)}

$('homeFundShortcut').onclick=()=>showTab('fund')
