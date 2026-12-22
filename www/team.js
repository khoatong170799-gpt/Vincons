const workDateInput=$('workDate')
workDateInput.value=today
const membersKey=teamKey('team.members')
const members=()=>JSON.parse(localStorage.getItem(membersKey)||'[]')
const formatDay=d=>d.split('-').reverse().join('/')
function offset(d,n){
 const date=new Date(d+'T12:00')
 date.setDate(date.getDate()+n)
 return key(date)
}
let tab='home',daily=false
const fields=['code','rank','salary','basis','phone']
const memberLabel=p=>[p.name,p.code].filter(Boolean).join(' · ')
const present=value=>String(value??'').trim()!==''
const pay=p=>present(p.salary)?money(p.salary)+(p.basis?'/'+p.basis.toLowerCase():''):''
const fieldLabels={code:'Mã nhân viên',rank:'Cấp bậc',salary:'Mức lương',basis:'Kỳ lương',phone:'Số điện thoại'}
function incompleteFields(p){
 return fields.filter(f=>!present(p[f])&&(f!=='basis'||present(p.salary)))
}
function missingProfile(p){
 const fields=incompleteFields(p).map(k=>fieldLabels[k].toLowerCase())
 const required=identityEditor.labels
 if(!Object.keys(required).some(k=>present(p.identity?.[k])))fields.push('CCCD')
 else for(const [key,label] of Object.entries(required)){
  if(!present(p.identity[key]))fields.push(label.toLowerCase()+' (CCCD)')
 }
 return fields
}
const needText=labels=>'Bổ sung '+labels.join(', ')
let expandedPerson=null,memberEditId=null,collapseEntry=null

function details(p){
 const parts=[[p.code,p.rank].filter(Boolean).join(' · '),element('span',currentTeamName(),'staffTeamName')]
 if(pay(p))parts.push(enableCopy(element('span',pay(p)),cashFormat.format(p.salary)))
 if(p.phone)parts.push(enableCopy(element('span',displayPhone(p.phone)),p.phone,true))
 return parts.filter(Boolean).flatMap((v,i)=>i?['\n',v]:[v])
}
function showTab(next,id=null){
 if(next!==tab)window.VinconsBack?.rememberTab(next)
 if(next==='fund'){
  roundId=undefined
  $('ledger').hidden=true
  $('fundOverview').hidden=false
  $('fundSearchInput').value=''
 }
 if(tab==='album'&&next!=='album')clearAlbum()
 if(next!=='staff'||id)expandedPerson=null
 daily=false
 if(tab!==next&&(next==='mine'||next==='crew'))otDate.value=today
 tab=next
 profileId=id
 month=(tab==='staff'&&id?workDateInput.value:today).slice(0,7)
 render()
 window.scrollTo(0,0)
}
for(const name of ['home','crew','staff','jobs','fund','contacts'])$(name).onclick=()=>showTab(name)
$('backList').onclick=()=>showTab('staff')
function storeMembers(rows){
 try{localStorage.setItem(membersKey,JSON.stringify(rows));return true}
 catch{alert('Không thể lưu danh sách. Kiểm tra dung lượng trình duyệt.');return false}
}
function openMember(id=profileId){
 memberEditId=id
 $('rank').replaceChildren(new Option('Chọn cấp bậc',''),...rankNames().map(name=>new Option(name,name)))
 $('memberTitle').textContent=memberEditId?'Sửa hồ sơ':'Thêm người'
 const person=members().find(p=>p.id===memberEditId)
 identityEditor.reset(person?.identity)
 $('memberName').value=person?.name||''
 for(const f of fields)$(f).value=person?.[f]??(f==='basis'?'Ngày':'')
 const missing=person?incompleteFields(person):[]
 for(const f of fields)$(f).classList.toggle('unfilled',missing.includes(f))
 if(person&&missingProfile(person).length)$('memberTitle').textContent='Bổ sung · '+person.name
 $('member').showModal()
 $(missing[0]||(person&&missingProfile(person).length?'idOpen':'memberName')).focus()
}
$('add').onclick=()=>openMember(null)
$('rename').onclick=()=>openMember()
$('memberForm').oninput=e=>e.target.classList.toggle('unfilled',!!memberEditId&&!present(e.target.value))
$('memberForm').onsubmit=async e=>{
 e.preventDefault()
 const rows=members(),name=$('memberName').value.trim().replace(/\s+/g,' ')
 if(!name)return alert('Hãy nhập tên.')
 const data={name,identity:identityEditor.value()}
 if(data.identity?.number&&rows.some(p=>p.id!==memberEditId&&p.identity?.number===data.identity.number))
  return alert('Số định danh này đã có ở một hồ sơ khác. Hãy kiểm tra lại.')
 for(const f of fields)data[f]=$(f).value.trim()
 const others=rows.filter(p=>p.id!==memberEditId)
 if(data.code&&others.some(p=>p.code?.toLowerCase()===data.code.toLowerCase()))
  return alert('Mã số nhân viên này đã được dùng. Hãy chọn mã khác.')
 if(!data.code&&others.some(p=>!p.code&&p.name.toLowerCase()===name.toLowerCase()))
  return alert('Hãy thêm mã số nhân viên để phân biệt hai người trùng tên.')
 if(memberEditId){
  const target=rows.find(p=>p.id===memberEditId)
  if(!target)return alert('Hồ sơ này không còn trong danh sách.')
  Object.assign(target,data)
 }
 else rows.push({...data,id:crypto.randomUUID(),active:true})
 const changes=identityEditor.photos()
 if(changes!==undefined){
  const id=memberEditId||rows[rows.length-1].id,form=$('memberForm')
  form.inert=true
  $('member').oncancel=e=>e.preventDefault()
  try{
   const previous=await cardImages(id,changes?.front||changes?.back?changes:null)
   if(!storeMembers(rows)){
    await cardImages(id,null)
    if(Object.keys(previous).length)await cardImages(id,previous)
    return
   }
  }catch{return alert('Không lưu được ảnh CCCD. Kiểm tra dung lượng máy và thử lại.')}
  finally{form.inert=false;$('member').oncancel=null}
 }else if(!storeMembers(rows))return
 $('member').close()
 render()
}
function changeMembership(id,active){
 const rows=members(),person=rows.find(p=>p.id===id)
 if(!person||person.active===active)return
 if(!active&&!confirm('Cho '+memberLabel(person)+' rời '+currentTeamName()+'?\nLịch công cũ vẫn được giữ. Bạn có thể đưa người này trở lại từ mục “Đã rời đội”.'))return
 person.active=active
 if(!storeMembers(rows))return
 expandedPerson=null
 if(profileId)showTab('staff')
 else render()
}
$('leave').onclick=()=>{
 const person=members().find(p=>p.id===profileId)
 if(person)changeMembership(person.id,!person.active)
}
function setDay(d){
 workDateInput.value=d&&d<=today&&d>='1900-01-01'?d:today
 $('otDate').value=workDateInput.value
 daily=true
 month=workDateInput.value.slice(0,7)
 render()
 window.scrollTo(0,0)
}
workDateInput.min='1900-01-01'
workDateInput.onchange=()=>setDay(workDateInput.value)
$('backDay').onclick=()=>setDay(offset(workDateInput.value,-1))
$('nextDay').onclick=()=>setDay(offset(workDateInput.value,1))
$('returnCalendar').onclick=()=>{daily=false;render();window.scrollTo(0,0)}
function element(tag,text,cls=''){
 const node=document.createElement(tag)
 node.textContent=text
 node.className=cls
 return node
}
function personRow(p,d,selfId){
 const btn=element('button','','person')
 indexEmployee(btn,p)
 const name=element('b',p.name)
 if(d){
  const r=read(d,p.id),working=onDuty(d,p.id),ot=teamOTAt(d,p.id)
  btn.toggleAttribute('data-absent',!working&&!ot&&(!r||r.mode===1||r.mode===5))
  const primary=element('span','','crewMemberPrimary')
  primary.append(name)
  if(p.code)primary.append(element('span',p.code,'crewMemberCode'))
  const details=element('span','','crewMemberDetails')
  const rank=r?.rank||p.rank
  const times=working?manualEntry(d,p.id):r
  const start=times?.a,end=times?.b
  if(rank)details.append(element('span',rank))
  if(start||end)details.append(element('span',start&&end?start+' – '+end:start?'Vào '+start:'Ra '+end,'crewMemberTime'))
  const body=element('span','','crewMemberBody')
  body.append(primary)
  if(details.childElementCount)body.append(details)
  if(ot)body.append(element('span',otCaption(ot,true),'crewMemberOT'))
  btn.append(body)
  const badge=working?'Đang làm':r?.night?'Phân ca':end&&!start?'Thiếu giờ vào':r?['1 công','Không công','½ sáng','½ chiều',hours(duration(r)),'Phép năm'][r.mode]:ot?'Chỉ tăng ca':'Nghỉ'
  btn.append(element('em',badge,r?['full','off','half','half','odd','annual'][r.mode]:ot&&!working?'crewOTBadge':'blank'))
  btn.onclick=()=>{
   if((start||end)&&!r?.night&&openAttendanceCorrection(d,p.id))return
   edit(d,p.id)
  }
  return listItem(btn,{name:p.name,code:p.code,hours:r?duration(r):0,state:working?'Đang làm':end&&!start&&!r?.night?'Thiếu giờ vào':r?(r.mode===5?'Phép năm':r.mode===1?'Nghỉ không công':'Đã ghi công'):ot?'Chỉ tăng ca':'Chưa chấm'})
 }
 btn.append(name)
 if(p.id===selfId)name.append(element('span','Bạn','meBadge'))
 const row=element('div','','staffEntry')
 indexEmployee(row,p)
 const missing=missingProfile(p)
 row.dataset.incomplete=String(missing.length>0)
 const subtitle=[p.code,p.rank].filter(present).join(' · ')
 if(subtitle)name.append(element('small',subtitle))
 name.append(element('small',currentTeamName(),'staffTeamName'))
 if(missing.length)name.append(element('small',needText(missing),'needs'))
 const arrow=element('span','⌄','expandIcon')
 arrow.setAttribute('aria-hidden','true')
 btn.append(arrow)
 const panel=element('div','','staffPanel')
 panel.id='staff-'+p.id
 btn.setAttribute('aria-controls',panel.id)
 function toggle(open){
  btn.setAttribute('aria-expanded',open)
  btn.setAttribute('aria-label',(open?'Thu gọn ':'Mở rộng ')+memberLabel(p)+', '+currentTeamName()+(missing.length?', '+needText(missing):''))
  panel.hidden=!open
  if(open)collapseEntry=()=>toggle(false)
 }
 toggle(expandedPerson===p.id)
 btn.onclick=()=>{
  const open=panel.hidden
  if(open)collapseEntry?.()
  expandedPerson=open?p.id:null
  toggle(open)
 }
 for(const f of ['code','rank','salary','phone']){
  const line=element('div','','split')
  const value=f==='salary'?pay(p):f==='phone'?displayPhone(p.phone):p[f]
  const detail=element('b',present(value)?value:'Chưa nhập',present(value)?'':'needs')
  if(present(value)&&f==='salary')enableCopy(detail,cashFormat.format(p.salary))
  if(present(value)&&f==='phone')enableCopy(detail,p.phone,true)
  if(f==='salary'&&missing.includes('basis'))detail.append(element('span',' · Bổ sung kỳ lương','needs'))
  line.append(element('span',fieldLabels[f]),detail)
  panel.append(line)
 }
 const links=element('div','','row')
 links.append(action('Lịch công ›',()=>showTab('staff',p.id),'calendarLink'),
  action(p.active?'Rời đội':'Vào lại đội',()=>changeMembership(p.id,!p.active),p.active?'leaveTeam':'restoreTeam'),
  action(missing.length?'Bổ sung':'Sửa hồ sơ',()=>openMember(p.id),'secondary editStaff'))
 panel.append(links)
 const head=element('div','','staffHead')
 head.append(btn)
 if(p.identity&&Object.values(p.identity).some(present)){
  const shortcut=action('',()=>identityEditor.preview(p.identity,p.id),'staffCard')
  shortcut.setAttribute('aria-label','Xem CCCD của '+memberLabel(p))
  shortcut.append($('idView').querySelector('svg').cloneNode(true))
  head.append(shortcut)
 }
 row.append(head,panel)
 return listItem(row,{name:p.name,code:p.code,rank:p.rank,state:missing.length?'Cần bổ sung':'Đủ hồ sơ'})
}
function renderTeam(){
 const selfId=window.personalEditor?.refreshCard()
 const rows=members(),active=rows.filter(p=>p.active),person=rows.find(p=>p.id===profileId)
 if(!person)profileId=null
 for(const name of ['home','crew','staff','jobs','fund','contacts'])$(name).setAttribute('aria-pressed',tab===name)
 $('personal').hidden=tab!=='mine'
 $('todayHome').hidden=tab!=='home'
 if(tab==='home')renderTodayHome(active)
 const extra=['home','jobs','fund','contacts','album'].includes(tab)
 $('albumPage').hidden=tab!=='album'
 $('directory').hidden=tab!=='contacts'
 if(tab==='contacts')renderContacts()
 else $('teamContacts').querySelector('.book').replaceChildren()
 $('calendar').hidden=extra||(tab==='crew'?daily:tab==='staff'&&!person)
 $('shiftNote').hidden=extra
 $('wallet').hidden=tab!=='fund'
 $('tasks').hidden=tab!=='jobs'
 if(tab==='jobs')renderJobs()
 if(tab==='fund'||tab==='home')loadFunds()
 $('daily').hidden=!daily
 $('team').hidden=tab!=='crew'
 $('people').hidden=tab!=='staff'||!!person
 $('profile').hidden=!person
 workDateInput.max=today
 if(person){
  $('purge').hidden=person.active
  $('personName').textContent=person.name
  $('personInfo').replaceChildren(...details(person))
  const missing=missingProfile(person)
  $('profileNeeds').hidden=!missing.length
  $('profileNeeds').textContent=needText(missing)
  $('leave').textContent=person.active?'Rời đội':'Đưa lại vào đội'
 }else if(tab==='staff'){
  collapseEntry=null
  $('activeList').replaceChildren(...active.map(p=>personRow(p,null,selfId)))
  if(!active.length)$('activeList').append(element('p','Thêm người để bắt đầu chấm công đội.'))
  $('pastList').replaceChildren(...rows.filter(p=>!p.active).map(p=>personRow(p,null,selfId)))
  staffSearch()
 }else if(tab==='crew'&&daily){
  const d=workDateInput.value,count=active.filter(p=>read(d,p.id)).length
  $('dayLabel').textContent=new Date(d+'T12:00').toLocaleDateString('vi-VN',{weekday:'long',day:'numeric',month:'long'})
  $('nextDay').disabled=d>=today
  $('backDay').disabled=d===workDateInput.min
  $('progress').textContent='Đã chấm '+count+'/'+active.length+' người'
  $('bar').max=active.length||1
  $('bar').value=count
  renderCrewDay(d,rows)
  $('roster').replaceChildren(...active.map(p=>personRow(p,d)))
  crewSearch()
  if(!active.length){
   const go=element('button','＋ Thêm nhân sự','primary')
   go.style.width='100%'
   go.onclick=()=>{showTab('staff');openMember()}
   $('roster').append(go)
  }
 }
}
render()
