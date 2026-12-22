const contactKey=teamKey('team.contacts.v1')
const savedContacts=()=>JSON.parse(localStorage.getItem(contactKey)||'[]')
const contactGroups=['team','work','emergency']
const contactQuery=$('contactQuery')
let openBeforeSearch=null

async function copyPhone(phone){
 phone=phoneValue(phone)
 try{
  await writeValue(phone)
  toast('Đã sao chép số điện thoại')
 }catch{
  $('manualPhone').value=phone
  $('copyDialog').showModal()
  $('manualPhone').select()
 }
}
function storeContacts(rows){
 try{localStorage.setItem(contactKey,JSON.stringify(rows))}
 catch{alert('Không lưu được danh bạ. Hãy kiểm tra dung lượng.');return}
 $('contactDialog').close()
 contactQuery.value=''
 renderContacts()
}
function editContact(group,existing){
 const urgent=group==='emergency'
 $('contactTitle').textContent=urgent?'Liên lạc khẩn cấp':'Liên lạc công việc'
 $('nameLabel').textContent=urgent?'Tên bộ phận hoặc người trực':'Họ và tên'
 $('contactName').placeholder=urgent?'Ví dụ Y tế, cứu hỏa':'Ví dụ Mỹ Tiên'
 $('contactUnit').placeholder=urgent?'Ví dụ Phòng y tế, cổng A':'Ví dụ Phòng Nhân sự'
 $('contactNote').placeholder=urgent?'Khi nào cần gọi, giờ trực…':'Ví dụ Hỗ trợ giấy tờ chuyển đội'
 $('contactName').value=existing?.name||''
 $('contactPhone').value=existing?.phone||''
 $('contactUnit').value=existing?.unit||''
 $('contactNote').value=existing?.note||''
 $('contactForm').onsubmit=e=>{
  e.preventDefault()
  const name=$('contactName').value.trim(),phone=$('contactPhone').value.trim()
  if(!name||!/[0-9]/.test(phone))return alert('Nhập tên và số điện thoại hợp lệ.')
  const item={group,name,phone,id:existing?.id||crypto.randomUUID(),unit:$('contactUnit').value.trim(),note:$('contactNote').value.trim()}
  const rows=savedContacts()
  if(existing){
   const i=rows.findIndex(c=>c.id===existing.id)
   if(i<0)return alert('Liên hệ đã bị xóa.')
   rows[i]=item
  }else rows.unshift(item)
  storeContacts(rows)
  $(group+'Contacts').open=true
 }
 $('contactDialog').showModal()
}
$('addWork').onclick=()=>editContact('work')
$('addEmergency').onclick=()=>editContact('emergency')
const dialNumber=phone=>{const value=phoneValue(phone);return /^\+?\d{2,20}$/.test(value)?value:''}
function dialContact(phone){
 const number=dialNumber(phone)
 if(!number)return
 if(window.VinconsFiles?.dialNumber){
  window.VinconsFiles.dialNumber(number)
 }else location.href='tel:'+number
}
function contactIcon(label,kind,handler){
 const button=action('',handler,'icon')
 button.title=label
 button.setAttribute('aria-label',label)
 const ns='http://www.w3.org/2000/svg'
 const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path')
 svg.setAttribute('viewBox','0 0 24 24')
 svg.setAttribute('aria-hidden','true')
 const iconPaths={
  copy:'M9 9h11v11H9zM5 15H4V4h11v1',
  call:'M8 3H5a2 2 0 0 0-2 2c0 8.8 7.2 16 16 16a2 2 0 0 0 2-2v-3l-5-2-2 2a13 13 0 0 1-6-6l2-2z',
  more:'M5 12h.1 M12 12h.1 M19 12h.1'
 }
 path.setAttribute('d',iconPaths[kind])
 svg.append(path);button.append(svg)
 return button
}
function phoneActions(person){
 const tools=element('div','','row contactActions')
 tools.append(contactIcon('Sao chép số của '+person.name,'copy',()=>copyPhone(person.phone)))
 if(dialNumber(person.phone))tools.append(contactIcon('Gọi '+person.name,'call',()=>dialContact(person.phone)))
 return tools
}
function openContactOptions(contact,group){
 const dialog=$('contactOptions')
 $('contactOptionsTitle').textContent=contact.name
 $('contactOptionsNote').textContent=contact.note||''
 $('contactOptionsNote').hidden=!contact.note
 $('contactOptionsEdit').onclick=()=>{
  dialog.close()
  editContact(group,contact)
 }
 $('contactOptionsDelete').onclick=()=>{
  if(!confirm('Xóa liên hệ “'+contact.name+'”?'))return
  dialog.close()
  storeContacts(savedContacts().filter(row=>row.id!==contact.id))
 }
 dialog.showModal()
}
function contactRow(c,group){
 const row=element('div','','contactRow')
 const team=group==='team'
 const info=element('div','','contactInfo')
 const tools=c.phone?phoneActions(c):element('div','','row contactActions')
 info.append(element('b',team?memberLabel(c):c.name))
 if(c.unit)info.append(element('div',c.unit,'contactUnit'))
 if(c.phone){
  info.append(enableCopy(element('span',displayPhone(c.phone),'number'),c.phone,true))
 }else{
  info.append(element('span','Chưa có số','contactUnit'))
  if(team)tools.append(action('Bổ sung',()=>{showTab('staff',c.id);openMember();$('phone').focus()},'secondary'))
 }
 if(c.note)info.append(element('div',c.note,'contactNotePreview'))
 if(!team){
  const more=contactIcon('Tùy chọn '+c.name,'more',()=>openContactOptions(c,group))
  more.setAttribute('aria-haspopup','dialog')
  tools.append(more)
 }
 row.append(info,tools)
 return listItem(row,{name:c.name,code:c.code,state:dialNumber(c.phone)?'Có số':'Chưa có số'})
}
function renderContacts(){
 const query=normalizedText(contactQuery.value)
 const all=savedContacts()
 const team=members().filter(p=>p.active)
 $('clearContact').hidden=!contactQuery.value
 if(query&&!openBeforeSearch)openBeforeSearch=contactGroups.map(g=>$(g+'Contacts').open)
 let total=0
 contactGroups.forEach((group,i)=>{
  const box=$(group+'Contacts'),list=box.querySelector('.book')
  const people=group==='team'?team:all.filter(c=>c.group===group)
  const matches=people.filter(c=>{
   const text=normalizedText([c.name,c.code,c.unit,c.note,c.phone,displayPhone(c.phone),c.phone?.replace(/\D/g,'')].join(' '))
   return query.split(' ').every(token=>text.includes(token))
  })
  total+=matches.length
  box.querySelector('summary span').textContent=matches.length
  box.hidden=!!query&&!matches.length
  if(query)box.open=!!matches.length
  else if(openBeforeSearch)box.open=openBeforeSearch[i]
  list.replaceChildren(...matches.map(c=>contactRow(c,group)))
  if(!people.length)list.append(element('p',{
   team:'Thêm nhân viên trong tab Nhân sự để hiện số điện thoại ở đây.',
   work:'Lưu người cần liên hệ, phòng ban và việc họ phụ trách.',
   emergency:'Nhập số y tế, cứu hỏa hoặc bảo vệ đã xác minh tại nơi làm việc.'
  }[group]))
 })
 if(!query)openBeforeSearch=null
 $('noContact').hidden=!query||!!total
}
contactQuery.oninput=renderContacts
$('clearContact').onclick=()=>{contactQuery.value='';renderContacts();contactQuery.focus()}
