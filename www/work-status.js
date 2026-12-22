const statusDate=$('statusDate')
function renderWorkStatus(){
 const panel=$('workStatus')
 panel.hidden=tab!=='crew'||daily
 if(panel.hidden)return
 const end=key(new Date(+month.slice(0,4),+month.slice(5),0))
 statusDate.min=month+'-01'
 statusDate.max=end<today?end:today
 if(!statusDate.value||!statusDate.validity.valid)statusDate.value=statusDate.max
 const day=statusDate.value
 const roster=members().flatMap(person=>{
  const record=read(day,person.id),entry=manualEntry(day,person.id),ot=teamOTAt(day,person.id)
  if(!record&&!entry?.pending&&!ot)return []
  const {start,end}=recordedPunches(entry)
  return [{person,record,start,end,ot,working:!!start&&!end}]
 }).sort((a,b)=>Number(b.working)-Number(a.working))
 const rows=roster.map(({person,record,start,end,ot,working})=>{
  const state=working?'Đang làm':end&&!start?'Thiếu giờ vào':record?.quickAttendance&&end?'Đã check-out':
   record?.mode===5?'Phép năm':record?.mode===1?'Nghỉ không công':record?.night?'Phân ca':
   !record?(ot?'Chỉ tăng ca':'Thiếu giờ vào'):'Đã ghi công'
  const tr=element('tr',''),head=element('th','')
  head.scope='row'
  if((start||end)&&!record?.night){
   const editPunch=action(person.name,()=>openAttendanceCorrection(day,person.id),'workStatusEdit')
   editPunch.setAttribute('aria-label','Sửa điểm danh cho '+memberLabel(person))
   editPunch.setAttribute('aria-haspopup','dialog')
   head.append(editPunch)
  }else head.textContent=person.name
  if(person.code)head.append(element('small',person.code))
  head.append(element('span',state,'statusPill'+(working?' statusWorking':'')))
  if(ot)head.append(element('small',otCaption(ot,true),'crewMemberOT'))
  tr.append(head,element('td',start||'—'),element('td',end||'—'))
  return listItem(tr,{name:person.name,code:person.code,state,time:start})
 })
 const checkedIn=roster.filter(row=>row.start).length
 const working=roster.filter(row=>row.working).length
 const checkedOut=roster.filter(row=>row.end).length
 $('statusRows').replaceChildren(...rows)
 $('statusCounts').textContent=checkedIn+' người · '+working+' đang làm · '+checkedOut+' đã check-out'
 $('statusEmpty').hidden=!!rows.length
 panel.querySelector('.statusTable').hidden=!rows.length
}
statusDate.onchange=renderWorkStatus
$('statusOpenDay').onclick=()=>setDay(statusDate.value)
