const dayNoteKey=d=>teamKey('team.work.'+d)
const dayNote=d=>localStorage.getItem(dayNoteKey(d))||''
$('dayMemo').oninput=e=>{
 const d=e.target.dataset.day
 try{
  if(e.target.value)localStorage.setItem(dayNoteKey(d),e.target.value)
  else localStorage.removeItem(dayNoteKey(d))
  $('memoStatus').textContent='Đã lưu · '+formatDay(d)
 }catch{$('memoStatus').textContent='Không lưu được. Kiểm tra dung lượng.'}
}
function crewDay(d,rows,ranks=reportRanks([d],rows),live=false){
 const counts=ranks.map(()=>0)
 let minutes=0,annual=0,unpaid=0
 for(const p of rows){
  const record=read(d,p.id)
  if(live&&p.active&&onDuty(d,p.id)){
   const i=ranks.indexOf(manualEntry(d,p.id).rank||p.rank)
   counts[i<0?ranks.length-1:i]++
  }
  if(!record)continue
  if(record.mode===5)annual++
  if(record.mode===1)unpaid++
  const n=duration(record)
  if(!n)continue
  minutes+=n
  const rank=ranks.indexOf(record.rank||p.rank)
  counts[rank<0?ranks.length-1:rank]++
 }
 return {counts,total:counts.reduce((a,b)=>a+b,0),minutes,annual,unpaid}
}
function renderCrewDay(d,rows){
 const ranks=reportRanks([d],rows)
 const {counts,total,minutes,annual,unpaid}=crewDay(d,rows,ranks,true)
 const head=element('div','','split')
 head.append(element('b',total+' người đi làm'),element('b',units(minutes)+' công'))
 const body=element('div','','split')
 counts.forEach((n,i)=>{
  if(i===ranks.length-1&&!n)return
  const item=element('div',ranks[i])
  item.prepend(element('strong',n))
  body.append(item)
 })
 const working=rows.filter(p=>p.active&&onDuty(d,p.id)).length
 $('headcount').replaceChildren(head,body,element('small',(working?working+' đang làm · ':'')+annual+' phép năm · '+unpaid+' nghỉ không công'))
 const input=$('dayMemo')
 if(input.dataset.day!==d||document.activeElement!==input){
  input.dataset.day=d
  input.value=dayNote(d)
  $('memoStatus').textContent='Tự lưu theo ngày · '+formatDay(d)
 }
}
const shortDate=d=>formatDay(d).slice(0,5)
const monthName=m=>m.split('-').reverse().join('/')
function cycleDays(m){
 const previous=offset(m+'-01',-1).slice(0,7)
 const first=previous+'-26',days=[]
 for(let d=first;d<=m+'-25';d=offset(d,1))days.push(d)
 return days
}
function cycleMonth(d){
 return (d.slice(8)>'25'?offset(d,6):d).slice(0,7)
}
function closingData(m,people){
 const days=cycleDays(m)
 const totals=[0,0,0,0,0,0]
 const workers=[]
 for(const p of people){
  const values=[0,0,0,0,0,0]
  let recorded=false
  for(const d of days){
   const r=read(d,p.id)
   if(!r)continue
   recorded=true
   const i=d<=m+'-10'?0:3
   values[i]+=duration(r)
   if(r.mode===5)values[i+1]++
   if(r.mode===1)values[i+2]++
  }
  if(!recorded&&p.active===false&&!days.some(day=>teamOTAt(day,p.id)))continue
  values.forEach((n,i)=>totals[i]+=n)
  workers.push({p,values})
 }
 return {days,workers,totals}
}
function closingTable(m,values){
 const [a,b,c,d,e,f]=values
 const table=element('table','')
 const first=shortDate(cycleDays(m)[0])
 const rows=[
  ['Kỳ chốt','Công','Phép năm','Nghỉ K'],
  ['Lần 1',units(a),b,c,first+' – '+shortDate(m+'-10')],
  ['Lần 2',units(d),e,f,shortDate(m+'-11')+' – '+shortDate(m+'-25')],
  ['Tổng tháng',units(a+d),b+e,c+f]
 ]
 rows.forEach((row,i)=>{
  const tr=table.insertRow()
  row.slice(0,4).forEach((v,j)=>{
   const cell=element(i?'td':'th',v)
   if(!j&&row[4])cell.append(element('small',row[4]))
   tr.append(cell)
  })
 })
 return table
}
let shownCycle='',cycleContext=''
function renderClosing(){
 renderDispatch()
 renderOT()
 const panel=$('closing'),fold=$('personalClosingFold'),personal=tab==='mine'
 panel.hidden=$('calendar').hidden
 fold.hidden=!personal||panel.hidden
 if(panel.hidden)return
 if(personal&&panel.parentNode!==fold)fold.append(panel)
 if(!personal&&panel.parentNode===fold)$('closingHome').after(panel)
 $('closingTitle').hidden=personal
 const team=tab==='crew'
 const context=[tab,profileId,month,today].join('/')
 const following=cycleMonth(month+'-26')
 if(context!==cycleContext){
  shownCycle=month===today.slice(0,7)?cycleMonth(today):month
  cycleContext=context
 }
 const m=shownCycle,other=m===month?following:month
 const toggle=$('switchCycle')
 toggle.hidden=following>cycleMonth(today)
 toggle.textContent='Kỳ '+monthName(other)
 toggle.onclick=()=>{shownCycle=other;renderClosing()}
 const {days,workers,totals}=closingData(m,team?members():[{id:profileId}])
 $('closingTitle').textContent=(team?'Công từng người · ':'Chốt công ')+monthName(m)
 if(personal)$('personalClosingSummary').textContent=monthName(m)
 $('closingRows').replaceChildren()
 if(!team)$('closingRows').append(closingTable(m,totals))
 else $('closingRows').append(element('p','Kỳ '+formatDay(days[0])+' – '+formatDay(days.at(-1))))
 $('openReconcile').hidden=tab!=='mine'
 $('myOTReport').hidden=tab!=='mine'
 if(tab==='mine')personalOTReport(days,m)
 $('leaveInfo').hidden=team
 const dates=team?[]:days.filter(d=>read(d,profileId)?.mode===5).map(shortDate)
 $('leaveInfo').textContent=(dates.length?'Ngày phép năm: '+dates.join(', ')+'. ':'')+'Phép tính riêng theo ngày. K là nghỉ không công.'
 $('breakdown').hidden=!team||!workers.length
 $('workerRows').replaceChildren()
 if(team)for(const {p,values} of workers){
  const detail=element('details','')
  indexEmployee(detail,p)
  const extra=otTotal(p.id,days)
  const nightCount=days.filter(day=>teamOTAt(day,p.id)?.night).length
  const caption=(extra?' · TC '+hours(extra):'')+(nightCount?' · '+nightCount+' phân ca':'')
  detail.append(element('summary',memberLabel(p)+' · '+units(values[0]+values[3])+' công · '+(values[1]+values[4])+' phép'+caption),closingTable(m,values))
  if(extra)detail.append(element('p','Tăng ca thường · '+hours(extra)))
  detail.ontoggle=()=>{
   if(!detail.open||detail.querySelector('.workLog'))return
   const log=element('div','','workLog')
   for(const day of days){
    const r=read(day,p.id)
    const ot=teamOTAt(day,p.id)
    if(!r&&!ot)continue
    const line=element('div','','split')
    line.append(element('b',shortDate(day)),element('span',[r&&label(r),ot&&otCaption(ot,true)].filter(Boolean).join(' · ')),element('b',r?units(duration(r))+' công':''))
    log.append(line)
   }
   if(!log.childElementCount)log.textContent='Chưa có ngày công trong kỳ.'
   detail.append(log)
  }
  $('workerRows').append(listItem(detail,{name:p.name,code:p.code,hours:values[0]+values[3],state:values[0]+values[3]?'Có công':extra||nightCount?'Chỉ tăng ca':'Không có công'}))
 }
 if(team)closingSearch()
}
