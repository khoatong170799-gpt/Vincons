const $=id=>document.getElementById(id)
const pad=n=>String(n).padStart(2,'0')
const key=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
const shifts=[
 ['Cả ngày','07:00','17:30'],['Nghỉ không công','',''],['Buổi sáng','07:00','11:00'],['Buổi chiều','13:30','17:30'],['Nhập giờ lẻ'],['Nghỉ phép năm','','']
]
const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3))
function duration({a,b,night}){
 if(night)return 480
 if(!a||!b)return 0
 const overlap=(s,e)=>Math.max(0,Math.min(e,minutes(b))-Math.max(s,minutes(a)))
 return overlap(420,660)+overlap(810,1050)
}
const hours=m=>Math.floor(m/60)+'h'+(m%60?pad(m%60):'')
const units=m=>(m/480).toLocaleString('vi-VN',{maximumFractionDigits:3})
const label=r=>r.pending?'Đang làm':r.night?'Phân ca':shifts[r.mode][0]+(r.mode===4?' '+r.a+' – '+r.b:'')
const prefix='soCong.v1.'
let profileId=null,editingId=null
const storageKey=(day,id)=>id?teamKey('team.v1.'+id+'.'+day):prefix+day
function manualEntry(day,id){return JSON.parse(localStorage.getItem(storageKey(day,id)))}
// Export punches and notes from the saved entry rather than the derived payroll credit.
function recordedPunches(entry){
 return {start:entry?.night?'':entry?.a||'',end:entry?.night?'':entry?.b||'',note:entry?.night?'':entry?.note||''}
}
function onDuty(day,id){return !!manualEntry(day,id)?.pending&&!nightCredits.has(id+'@'+day)}
function read(day,id){
 const recorded=manualEntry(day,id)
 const shift=nightCredits.get((id||myWorker)+'@'+day)
 if(!shift)return recorded?.pending||recorded?.attendanceNoteOnly?null:recorded
 return {mode:0,night:true,a:shift.start,b:'02:00',rank:shift.rank,note:'Phân ca từ '+formatDay(shift.day)}
}
let today=key(new Date()), month=today.slice(0,7), selected, mode, timer
function toast(msg){
 $('toast').textContent=msg
 $('toast').hidden=false
 clearTimeout(timer)
 timer=setTimeout(()=>$('toast').hidden=true,2600)
}
function write(day,r,id){
 try{
  if(id&&r)r.rank=read(day,id)?.rank||members().find(p=>p.id===id)?.rank||''
  if(r)localStorage.setItem(storageKey(day,id),JSON.stringify(r))
  else localStorage.removeItem(storageKey(day,id))
 }catch{
  alert('Không thể lưu. Hãy kiểm tra dung lượng và quyền lưu dữ liệu.')
  return
 }
 $('editor').close()
 if(!id||profileId)month=day.slice(0,7)
 if(!id)otDate.value=day
 render()
 toast((r?'Đã lưu ngày ':'Đã xóa ngày ')+day.split('-').reverse().join('/'))
}
$('week').innerHTML=['T2','T3','T4','T5','T6','T7','CN'].map(d=>'<span>'+d+'</span>').join('')
function render(){
 refreshCredits()
 renderTeam()
 window.rollRefresh?.()
 const now=new Date(today+'T12:00')
 const r=read(today)
 $('weekday').textContent='Hôm nay, '+now.toLocaleDateString('vi-VN',{weekday:'long'}).toLowerCase()
 $('date').textContent=now.getDate()+' tháng '+(now.getMonth()+1)
 $('status').textContent=r?(r.mode===4?r.a+' – '+r.b:label(r)):'Chưa ghi công'
 $('quick').textContent=r?'Chỉnh sửa hôm nay':'Điểm danh'
 $('quick').onclick=()=>{refresh();edit(today,null,true)}
 $('edit').hidden=!!r
 $('edit').onclick=()=>edit(today)
 const [y,m]=month.split('-').map(Number)
 $('month').textContent='Tháng '+m+'/'+y
 $('jump').hidden=month===today.slice(0,7)
 $('next').disabled=month>=today.slice(0,7)
 $('days').replaceChildren()
 const team=tab==='crew'
 $('otLegend').hidden=tab!=='mine'&&!profileId
 const active=team?members().filter(p=>p.active):[]
 $('calendarLabel').hidden=$('summary').hidden=$('personalKey').hidden=team
 $('teamHint').hidden=$('teamKey').hidden=!team
 $('prev').disabled=month<='1900-01'
 let total=0,count=0,annual=0
 for(let d=1;d<=new Date(y,m,0).getDate();d++){
  const day=month+'-'+pad(d),data=team?null:read(day,profileId),btn=document.createElement('button')
  if(d===1)btn.style.gridColumnStart=(new Date(y,m-1,1).getDay()+6)%7+1
  btn.textContent=d
  btn.disabled=day>today
  btn.setAttribute('aria-label',day+' '+(data?label(data):'Chưa ghi'))
  if(team){
   const done=active.filter(p=>read(day,p.id)).length
   const working=active.some(p=>onDuty(day,p.id))
   btn.className=working?'half':done?(done===active.length?'full':'half'):day<=today?'off':''
   btn.setAttribute('aria-label',day+' Đã chấm '+done+'/'+active.length+(working?' · Đang làm':''))
  }else if(data){
   if(data.mode===5)annual++
   const n=duration(data)
   total+=n
   if(n)count++
   btn.className=data.mode===5?'annual':n===480?'full':n===240?'half':n?'odd':'off'
  }
  if(team?teamOTByDay.has(day):profileId?!!teamOTAt(day,profileId):tab==='mine'&&myShifts.some(t=>t.day===day)){
   btn.classList.add('withOT')
   btn.setAttribute('aria-label',btn.getAttribute('aria-label')+' · Tăng ca')
  }
  if(day===today)btn.classList.add('today')
  btn.onclick=()=>team?setDay(day):edit(day,profileId)
  $('days').append(btn)
 }
 renderWorkStatus()
 renderClosing()
 const lastStat=tab==='mine'
  ?[hours(myShifts.reduce((sum,shift)=>sum+(!shift.night&&shift.day.slice(0,7)===month?otMinutes(shift):0),0)),'Giờ tăng ca']
  :[annual,'Phép năm']
 $('summary').innerHTML=[[units(total),'Công làm'],[hours(total),'Giờ làm'],[count,'Ngày làm'],lastStat].map(([v,k])=>'<div><b>'+v+'</b>'+k+'</div>').join('')
}
function move(n){
 const [y,m]=month.split('-').map(Number)
 month=key(new Date(y,m-1+n,1)).slice(0,7)
 render()
}
$('prev').onclick=()=>move(-1)
$('next').onclick=()=>move(1)
$('jump').onclick=()=>{month=today.slice(0,7);render()}
function draft(){
 const [,a,b]=shifts[mode]
 return {mode,a:a??$('start').value,b:b??$('end').value,note:$('note').value.trim()}
}
function update(){
 if(mode===-1){
  $('save').disabled=true
  $('result').textContent='Chọn cả ngày hoặc nửa ngày.'
  return
 }
 const n=mode===null?0:duration(draft())
 $('save').disabled=mode===null||(mode===4&&!n)
 $('result').textContent=mode===null?'Chọn buổi sáng hoặc buổi chiều.':
  mode===5?'1 ngày phép năm · Ghi riêng với công làm':
  mode===1?'1 ngày nghỉ không công':
  $('save').disabled?'Chọn khoảng giờ có làm việc trong ca.':hours(n)+' làm việc · '+units(n)+' công'
}
function choose(i){
 mode=i
 const half=i===null||i===2||i===3
 $('slots').hidden=!half
 $('halfDay').classList.toggle('selected',half)
 for(const btn of $('options').querySelectorAll('[data-mode]')){
  btn.classList.toggle('selected',Number(btn.dataset.mode)===i)
 }
 $('times').hidden=i!==4
 $('start').disabled=$('end').disabled=i!==4
 update()
}
$('halfDay').onclick=()=>choose(null)
for(const btn of $('options').querySelectorAll('[data-mode]')){
 btn.onclick=()=>choose(Number(btn.dataset.mode))
}
function edit(day,id,attendance=false){
 editingId=id
 selected=day
 const r=read(day,id)
 if(r?.night){
  const source=offset(day,-1)
  if(confirm('1 công từ ca đêm '+formatDay(source)+'. Mở mục Tăng ca để chỉnh?')){
   showTab(id?'crew':'mine')
   changeOTDay(source)
   $('overtime').scrollIntoView()
  }
  return
 }
 const simple=attendance&&!r
 $('editor').classList.toggle('personalAttendance',simple)
 $('title').textContent=simple?'Điểm danh · '+formatDay(day):(id?memberLabel(members().find(p=>p.id===id))+' · ':'')+'Ngày '+day.split('-').reverse().join('/')
 $('note').value=r?.note||manualEntry(day,id)?.note||''
 $('start').value=r?.a||'07:00'
 $('end').value=r?.b||'17:30'
 $('delete').hidden=!r
 choose(simple?-1:(r?.mode??0))
 $('editor').showModal()
}
$('times').oninput=update
$('record').onsubmit=e=>{e.preventDefault();update();if(!$('save').disabled)write(selected,draft(),editingId)}
$('delete').onclick=()=>{if(confirm('Xóa bản ghi ngày này?'))write(selected,null,editingId)}
function refresh(){
 const next=key(new Date())
 if(next!==today){
  if(month===today.slice(0,7))month=next.slice(0,7)
  if(workDateInput.value===today)workDateInput.value=next
  today=next
  render()
 }
}
setInterval(refresh,10000)
window.addEventListener('focus',refresh)
window.addEventListener('storage',render)
