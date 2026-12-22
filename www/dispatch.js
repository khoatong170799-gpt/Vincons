const dutyKey=teamKey('team.assignments.v1')
const getDuties=()=>JSON.parse(localStorage.getItem(dutyKey)||'[]')
const dutySearch=employeeSearch('dutySearch',['dutyList'])
const pickSearch=employeeSearch('pickSearch',['pickList'])
function removeEmployeeDuties(id){
 const rows=getDuties()
 if(rows.some(t=>t.worker===id))localStorage.setItem(dutyKey,JSON.stringify(rows.filter(t=>t.worker!==id)))
}
function saveDuties(rows){
 try{localStorage.setItem(dutyKey,JSON.stringify(rows))}
 catch{alert('Không lưu được giao việc. Kiểm tra dung lượng trình duyệt.');return false}
 return true
}
const dutyText=t=>[t.activity,t.site,t.position].filter(Boolean).join(' · ')
const groupKey=t=>t.group||t.id
$('findWorker').onclick=()=>{
 const search=$('pickSearch')
 search.hidden=!search.hidden
 $('findWorker').textContent=search.hidden?'Tìm người':'Đóng tìm kiếm'
 $('pickSearchInput').value=''
 pickSearch()
 if(!search.hidden)$('pickSearchInput').focus()
}
function openDuty(group=[]){
 const duty=group[0]
 const assigned=new Set(group.map(t=>t.worker))
 const editing=!!duty
 const people=members().filter(p=>p.active||assigned.has(p.id))
 if(!people.length){showTab('staff');openMember();return}
 const form=$('dutyForm')
 form.reset()
 $('dutyTitle').textContent=editing?'Sửa giao việc':'Giao việc'
 $('dutyDate').min=month+'-01'
 $('dutyDate').max=offset(cycleMonth(month+'-26')+'-01',-1)
 $('dutyDate').value=duty?.date||(workDateInput.value.startsWith(month)?workDateInput.value:today.startsWith(month)?today:month+'-01')
 $('activity').value=editing?dutyText(duty):''
 $('pickSearch').hidden=true
 $('findWorker').textContent='Tìm người'
 const selected=()=>[...$('pickList').querySelectorAll('input:checked')].map(el=>el.value)
 function updateCount(){
  $('picked').textContent='Nhân viên · '+selected().length+' đã chọn'
 }
 $('pickList').replaceChildren(...people.map(p=>{
  const row=checkRow(memberLabel(p),assigned.has(p.id),updateCount)
  const input=row.querySelector('input')
  input.name='worker'
  input.value=p.id
  indexEmployee(row,p)
  return listItem(row,{name:p.name,code:p.code,rank:p.rank})
 }))
 $('pickSearchInput').value=''
 pickSearch()
 updateCount()
 form.onsubmit=e=>{
  e.preventDefault()
  const ids=selected()
  if(!ids.length)return alert('Chọn ít nhất một nhân viên.')
  const activity=$('activity').value.trim()
  if(!activity)return alert('Nhập công việc và địa điểm.')
  const key=editing?groupKey(duty):crypto.randomUUID()
  const all=getDuties()
  if(editing&&JSON.stringify(all.filter(t=>groupKey(t)===key))!==JSON.stringify(group))return alert('Giao việc đã thay đổi. Hãy mở lại để kiểm tra.')
  const roster=members()
  if(ids.some(id=>!roster.some(p=>p.id===id&&(p.active||assigned.has(id)))))return alert('Danh sách nhân sự đã thay đổi. Hãy mở lại giao việc.')
  const rows=all.filter(t=>groupKey(t)!==key)
  for(const worker of ids){
   rows.push({id:crypto.randomUUID(),group:key,worker,date:$('dutyDate').value,activity})
  }
  if(!saveDuties(rows))return
  $('dutyDialog').close()
  $('dutySearchInput').value=''
  renderDispatch()
  toast('Đã lưu giao việc cho '+ids.length+' người')
 }
 $('dutyDialog').showModal()
 $('pickList').scrollTop=0
}
$('addDuty').onclick=()=>openDuty()
function renderDispatch(){
 const panel=$('dispatch')
 panel.hidden=tab!=='crew'||daily
 if(panel.hidden)return
 const roster=new Map(members().map(p=>[p.id,p]))
 const rows=getDuties().filter(t=>t.date.startsWith(month+'-')&&roster.has(t.worker))
 rows.sort((a,b)=>b.date.localeCompare(a.date))
 const groups=new Map()
 for(const duty of rows){
  const key=groupKey(duty)
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(duty)
 }
 $('dutyPeriod').textContent='Tháng '+monthName(month)+' · '+groups.size+' công việc'
 $('dutySearch').hidden=!rows.length
 const list=$('dutyList')
 list.replaceChildren()
 if(!rows.length)list.append(element('p','Chọn “Thêm” để ghi việc và tích những người phụ trách.'))
 for(const group of groups.values()){
  const duty=group[0]
  const names=group.map(t=>memberLabel(roster.get(t.worker)))
  const row=element('div','','dutyRow')
  indexEmployee(row,{name:names.join(' ')})
  const head=element('div','','split')
  head.append(element('b',dutyText(duty)),element('time',shortDate(duty.date)))
  const logs=group.map(t=>read(t.date,t.worker))
  const working=logs.filter(r=>r&&duration(r)>0).length
  const pending=logs.filter(r=>!r).length
  const count=element('div',names.length+' người được giao','dutyCount')
  if(duty.date<=today){
   count.append(element('span',working+' đã chấm đi làm'+(pending?' · '+pending+' chưa chấm':'')+(names.length-working-pending?' · '+(names.length-working-pending)+' nghỉ':'')))
  }
  row.append(head,count,element('p',names.join('\n'),'assignedNames'))
  const controls=element('div','','row')
  controls.append(action('Sửa',()=>openDuty(group)),action('Xóa',()=>{
   if(!confirm('Xóa công việc ngày '+formatDay(duty.date)+' của '+names.length+' người?'))return
   if(saveDuties(getDuties().filter(t=>groupKey(t)!==groupKey(duty))))renderDispatch()
  },'remove'))
  row.append(controls)
  list.append(listItem(row,{name:dutyText(duty),date:duty.date,state:duty.date>today?'Sắp tới':pending?'Chưa chấm đủ':'Đã chấm đủ'}))
 }
 dutySearch()
}
