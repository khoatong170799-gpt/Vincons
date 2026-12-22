;(()=>{
 const dialog=$('overtimeWheel'),canvas=$('wheelCanvas'),spin=$('wheelSpin'),assign=$('wheelAssign')
 const endInput=$('wheelOvertimeEnd')
 const recent=$('wheelExcludeRecent'),period=$('wheelHistoryDays'),result=$('wheelResult')
 const colors=['#344b9c','#17677c','#8d404c','#646096','#536732','#98512a']
 const checkedIn=new Set(),added=new Set(),winners=new Map()
 let day='',people=[],rankFilter=new Set(),included=new Set(),pool=[],busy=false,rotation=0,historyDays=7
 const rankOf=p=>p.rank||'Chưa rõ bậc'
 const scheduled=p=>!!teamOTAt(day,p.id)
 const available=()=>people.filter(p=>included.has(p.id)&&!scheduled(p)&&!winners.has(p.id))
 function history(){
  const first=Date.parse(day)-historyDays*86400000
  const byId=new Map(members().map(p=>[p.id,p]))
  return [...teamOTByDay.entries()].filter(([date])=>date<day&&Date.parse(date)>=first)
   .sort(([a],[b])=>b.localeCompare(a))
   .flatMap(([date,shifts])=>[...shifts.values()].flatMap(shift=>{
    const person=byId.get(shift.worker)
    return person?[{date,person,shift}]:[]
   }))
 }
 function renderRanks(){
  const ranks=[...new Set([...rankNames(),...people.map(rankOf)])]
  const labels=['Tất cả',...ranks]
  $('wheelRanks').replaceChildren(...labels.map((rank,i)=>{
   const button=action(rank,()=>{
    if(!i)rankFilter.clear()
    else if(rankFilter.has(rank))rankFilter.delete(rank)
    else rankFilter.add(rank)
    renderRanks()
    resetPool()
   },'secondary')
   button.setAttribute('aria-pressed',String(i?rankFilter.has(rank):!rankFilter.size))
   return button
  }))
 }
 function resetPool(){
  const previous=new Set(history().map(item=>item.person.id))
  included=new Set(people.filter(p=>!scheduled(p)&&(added.has(p.id)||
   (checkedIn.has(p.id)&&(!rankFilter.size||rankFilter.has(rankOf(p)))&&
    (!recent.checked||!previous.has(p.id))))).map(p=>p.id))
  drawLists()
  drawPool()
 }
 function drawLists(){
  const overtimeHistory=history()
  const previous=new Set(overtimeHistory.map(item=>item.person.id))
  const list=$('wheelPeople')
  list.replaceChildren(...people.filter(p=>(checkedIn.has(p.id)||added.has(p.id))&&!winners.has(p.id)).map(person=>{
   const row=checkRow(memberLabel(person),included.has(person.id),checked=>{
    if(checked)included.add(person.id)
    else{
     included.delete(person.id)
     if(added.delete(person.id))drawLists()
    }
    drawPool()
   })
   const status=scheduled(person)?'Đã có ca hôm nay':added.has(person.id)?'Chưa check-in':previous.has(person.id)?'Đã tăng ca gần đây':rankOf(person)
   row.append(element('small',status))
   row.querySelector('input').disabled=scheduled(person)
   return row
  }))
  if(!list.childElementCount)list.append(element('p','Chưa có người để chọn.'))
  const unchecked=$('wheelUncheckedPeople')
  unchecked.replaceChildren(...people.filter(p=>!checkedIn.has(p.id)&&!added.has(p.id)&&!scheduled(p)).map(person=>{
   const row=element('div','','split wheelPersonRow')
   const button=action('Thêm',()=>{
    added.add(person.id)
    included.add(person.id)
    drawLists()
    drawPool()
    const focusTarget=unchecked.querySelector('button')||$('wheelAddPeople').querySelector('summary')
    focusTarget.focus()
   },'secondary')
   button.setAttribute('aria-label','Thêm '+person.name+' vào vòng xoay')
   row.append(element('span',memberLabel(person)),button)
   return row
  }))
  if(!unchecked.childElementCount)unchecked.append(element('p','Không còn người chưa check-in để thêm.'))
  const log=$('wheelHistory')
  log.replaceChildren(...overtimeHistory.map(({date,person,shift})=>{
   const row=element('div','','split wheelHistoryRow')
   row.append(element('span',memberLabel(person)),element('small',formatDay(date)+' · '+otCaption(shift)))
   return row
  }))
  if(!log.childElementCount)log.append(element('p','Không có ca đã ghi trong khoảng này.'))
 }
 function drawWinners(){
  $('wheelWinners').hidden=!winners.size
  $('wheelWinnersTitle').textContent='Danh sách trúng · '+winners.size
  $('wheelWinnerList').replaceChildren(...[...winners.values()].map(person=>{
   const row=element('div','','split wheelPersonRow')
   const button=action('Bỏ',()=>{
    winners.delete(person.id)
    drawWinners()
    drawLists()
    drawPool()
    const focusTarget=$('wheelWinnerList').querySelector('button')||(spin.disabled?$('wheelClose'):spin)
    focusTarget.focus()
   },'secondary')
   button.setAttribute('aria-label','Bỏ '+person.name+' khỏi danh sách trúng')
   row.append(element('span',memberLabel(person)),button)
   return row
  }))
 }
 function updateCount(){
  const count=available().length
  spin.disabled=busy||!count
  $('wheelCount').textContent='Người trong vòng xoay · '+count
 }
 function drawPool(){
  pool=available()
  result.textContent=''
  updateCount()
  rotation=0
  canvas.style.transform='rotate(0deg)'
  paint()
 }
 function paint(){
  const ctx=canvas.getContext('2d'),c=320,r=312
  ctx.clearRect(0,0,640,640)
  const n=pool.length
  if(!n){
   ctx.fillStyle='#344766'
   ctx.beginPath();ctx.arc(c,c,r,0,Math.PI*2);ctx.fill()
   ctx.fillStyle='#fff';ctx.font='bold 23px Arial';ctx.textAlign='center'
   ctx.fillText('Chưa chọn người',c,c+60)
   return
  }
  const step=Math.PI*2/n
  for(const [i,person] of pool.entries()){
   const angle=-Math.PI/2+step*i
   ctx.fillStyle=colors[i%colors.length]
   ctx.beginPath();ctx.moveTo(c,c);ctx.arc(c,c,r,angle-step/2,angle+step/2);ctx.closePath();ctx.fill()
   if(n>1){ctx.lineWidth=2;ctx.strokeStyle='#d9e4ff';ctx.stroke()}
   const flip=Math.cos(angle)<0
   ctx.save();ctx.translate(c,c);ctx.rotate(angle+(flip?Math.PI:0))
   const font=Math.max(13,Math.min(29,360/n))
   ctx.font='bold '+font+'px Arial';ctx.fillStyle='#fff'
   ctx.textAlign=flip?'left':'right';ctx.textBaseline='middle'
   ctx.fillText(person.name,flip?-287:287,0,220)
   ctx.restore()
  }
 }
 function fairIndex(size){
  const limit=2**32-(2**32%size),random=new Uint32Array(1)
  do{crypto.getRandomValues(random)}while(random[0]>=limit)
  return random[0]%size
 }
 function lock(value){
  busy=value
  $('wheelSetup').inert=value
  $('wheelWinners').inert=value
  $('wheelClose').disabled=value
  updateCount()
 }
 spin.onclick=async()=>{
  if(busy)return
  drawPool()
  if(!pool.length)return
  const candidates=pool.slice(),selected=fairIndex(candidates.length),picked=candidates[selected]
  const target=(360-360*selected/candidates.length)%360
  const delta=(target-rotation+360)%360
  lock(true)
  result.textContent='Đang quay…'
  const finish=rotation+2160+delta
  try{
   const settings=document.documentElement
   if(settings.dataset.motion!=='off'&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&canvas.animate){
    const tokens=getComputedStyle(settings)
    const anim=canvas.animate([{transform:'rotate('+rotation+'deg)'},{transform:'rotate('+finish+'deg)'}],
     {duration:Number(tokens.getPropertyValue('--motion-wheel-ms')),easing:tokens.getPropertyValue('--motion-wheel-ease').trim()})
    await anim.finished.catch(()=>{})
   }
   rotation=target
   canvas.style.transform='rotate('+rotation+'deg)'
   winners.set(picked.id,picked)
   result.textContent='Trúng vòng xoay · '+memberLabel(picked)
   drawWinners()
   drawLists()
  }finally{lock(false)}
 }
 assign.onclick=()=>{
  if(busy||!winners.size)return
  const end=endInput.value
  if(end===overtimeStart){
   result.textContent='Giờ kết thúc cần khác giờ bắt đầu.'
   return
  }
  refresh()
  refreshCredits()
  if(today!==day){
   result.textContent='Đã sang ngày mới. Mở lại vòng xoay để chọn ca hôm nay.'
   return
  }
  const active=new Map(members().filter(p=>p.active).map(p=>[p.id,p]))
  const unavailable=[...winners.keys()].filter(id=>!active.has(id)||teamOTAt(day,id))
  if(unavailable.length){
   for(const id of unavailable){
    winners.delete(id)
    included.delete(id)
   }
   drawWinners()
   drawLists()
   drawPool()
   result.textContent='Đã bỏ '+unavailable.length+' người vừa có ca hoặc đã rời đội. Kiểm tra lại danh sách trúng.'
   return
  }
  const shifts=[...winners.keys()].map(id=>({day,worker:id,rank:active.get(id).rank||'',start:overtimeStart,end,night:false}))
  if(saveOT([...getOvertime(),...shifts])){
   winners.clear()
   drawWinners()
   drawLists()
   drawPool()
   result.textContent='Đã ghi tăng ca '+(end?overtimeStart+'–'+end:'từ '+overtimeStart)+' cho '+shifts.length+' người.'
  }
 }
 $('wheelClose').onclick=()=>dialog.close()
 dialog.oncancel=e=>{if(busy)e.preventDefault()}
 recent.onchange=resetPool
 period.oninput=()=>{
  const days=period.valueAsNumber
  if(!period.validity.valid||!Number.isSafeInteger(days)||days===historyDays)return
  historyDays=days
  resetPool()
 }
 period.onblur=()=>{period.value=historyDays}
 $('homeWheelShortcut').onclick=()=>{
  refresh()
  refreshCredits()
  day=today
  people=members().filter(person=>person.active)
  checkedIn.clear()
  for(const person of people)if(recordedPunches(manualEntry(day,person.id)).start)checkedIn.add(person.id)
  added.clear()
  winners.clear()
  endInput.value=''
  drawWinners()
  $('wheelAddPeople').open=false
  rankFilter.clear()
  recent.checked=false
  period.value=historyDays
  $('wheelTeamDate').textContent=currentTeamName()+' · '+formatDay(day)
  renderRanks()
  resetPool()
  dialog.showModal()
  dialog.scrollTop=0
 }
})()
