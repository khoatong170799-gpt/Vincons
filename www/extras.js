for(const b of document.querySelectorAll('.cancel'))b.onclick=()=>b.closest('dialog').close()
function action(text,fn,cls=''){
 const button=element('button',text,cls)
 button.onclick=fn
 return button
}
function checkRow(name,checked,change){
 const row=element('label','','check'),box=document.createElement('input')
 box.type='checkbox'
 box.checked=checked
 box.onchange=()=>change(box.checked)
 row.append(box,element('span',name))
 return row
}
// Store each round with its receipt blobs in a single IndexedDB transaction.

const contributionAmount=(r,p)=>p.paid?(p.paidAmount??r.rate):0
const keptPaymentTotal=r=>(r.keptPayments||[]).reduce((sum,p)=>sum+p.amount,0)
const received=r=>(r.retained||0)+keptPaymentTotal(r)+r.people.reduce((sum,p)=>sum+contributionAmount(r,p),0)
const spent=r=>r.bills.reduce((sum,b)=>sum+b.amount,0)
const left=r=>received(r)-spent(r)
const fundDatabases=new Map()
let rounds=[],roundId,urls=[],previewURL
// Existing rounds predate the shared/private switch and belong to the team fund.
const isCommon=r=>r.common!==false
const roundName=r=>r.name||'Đợt '+r.id
function openingBalance(r){
 if(!isCommon(r))return 0
 return rounds.reduce((sum,item)=>item.id<r.id&&isCommon(item)?sum+left(item):sum,0)
}
const closingBalance=r=>openingBalance(r)+left(r)
function openFunds(id=activeTeam){
 if(!fundDatabases.has(id))fundDatabases.set(id,new Promise((resolve,reject)=>{
  const req=indexedDB.open(teamKey('teamFunds',id),1)
  req.onupgradeneeded=()=>req.result.createObjectStore('rounds',{keyPath:'id'})
  req.onerror=()=>{fundDatabases.delete(id);reject(req.error)}
  req.onsuccess=()=>resolve(req.result)
 }))
 return fundDatabases.get(id)
}
async function loadFunds(){
 try{
  const db=await openFunds()
  const req=db.transaction('rounds').objectStore('rounds').getAll()
  req.onsuccess=()=>{
   rounds=req.result
   if(!rounds.some(r=>r.id===roundId))roundId=undefined
   renderFunds()
  }
  req.onerror=()=>alert('Không đọc được dữ liệu quỹ.')
 }catch{alert('Không mở được kho dữ liệu quỹ. Hãy kiểm tra quyền lưu dữ liệu.')}
}
const canDeleteRound=round=>!round.people.some(person=>person.paid)&&!round.bills.length&&
 !round.retained&&!round.keptPayments?.length
async function writeFundRound(round,{deleting=false,creating=false}={}){
 const db=await openFunds()
 await new Promise((resolve,reject)=>{
  const tx=db.transaction('rounds','readwrite')
  const store=tx.objectStore('rounds')
  const get=store.get(round.id)
  let conflict=false
  get.onsuccess=()=>{
   const saved=get.result
   const changed=creating?!!saved:!saved||saved.revision!==round.revision||saved.created!==round.created
   if(changed||(deleting&&!canDeleteRound(saved))){
    conflict=true
    tx.abort()
    return
   }
   if(deleting)store.delete(round.id)
   else store.put({...round,created:round.created||crypto.randomUUID(),revision:(round.revision||0)+1})
  }
  tx.oncomplete=resolve
  tx.onabort=()=>reject(conflict?'conflict':tx.error)
 })
}
async function saveRound(round,message,creating=false){
 try{
  await writeFundRound(round,{creating})
  $('roundDialog').close()
  $('billDialog').close()
  if(message)toast(message)
  loadFunds()
  return true
 }catch(e){
  alert(e==='conflict'?'Đợt đã thay đổi. Hãy mở lại và kiểm tra.':'Chưa lưu được quỹ. Kiểm tra dung lượng hoặc chọn ảnh nhỏ hơn.')
  if(e==='conflict'){$('roundDialog').close();$('billDialog').close()}
 }
 loadFunds()
 return false
}
const currentRound=()=>rounds.find(r=>r.id===roundId)
const fundPersonKey=(person,owner=activeTeam)=>JSON.stringify([person.teamId||owner,person.id])
function fundRoster(){
 return teams().flatMap(team=>{
  const people=team.id===activeTeam?members():JSON.parse(localStorage.getItem(teamKey('team.members',team.id))||'[]')
  return people.map(person=>({...person,teamId:team.id,teamName:team.name}))
 })
}
function fundMemberLabel(person,member,teamNames){
 const name=member?memberLabel(member):person.name
 const team=person.teamId&&person.teamId!==activeTeam?teamNames.get(person.teamId):''
 return team?name+' · '+team:name
}
const fundParticipant=person=>({id:person.id,teamId:person.teamId,name:memberLabel(person),paid:false})
function newPeople(r){
 const enrolled=new Set(r?.people.map(p=>fundPersonKey(p)))
 return fundRoster().filter(p=>p.active&&!enrolled.has(fundPersonKey(p)))
}
function addFundPeople(r){
 const candidates=newPeople(r)
 if(!candidates.length){
  toast('Danh sách quỹ đã có đầy đủ nhân viên đang hoạt động.')
  return
 }
 const selected=new Set(),save=$('fundAddSave'),dialog=$('fundAddDialog')
 const kept=new Map((r.keptPayments||[]).map(p=>[fundPersonKey(p),p]))
 const update=()=>{
  save.disabled=!selected.size
  save.textContent=selected.size?'Thêm '+selected.size+' người':'Thêm người'
 }
 $('fundAddHint').textContent=roundName(r)+' · Chọn nhân viên chưa có trong danh sách quỹ.'
 $('fundAddPeople').replaceChildren(...candidates.map(p=>{
  const key=fundPersonKey(p)
  const row=checkRow(memberLabel(p),false,checked=>{
   if(checked)selected.add(key)
   else selected.delete(key)
   update()
  })
  indexEmployee(row,p)
  row.append(element('small',p.teamName,'fundTeamLabel'))
  if(kept.has(key))row.append(element('small','Đã giữ '+money(kept.get(key).amount)))
  return listItem(row,{name:p.name,code:p.code,state:kept.has(key)?'Có khoản đã giữ':'Chưa đóng'})
 }))
 $('fundAddSearchInput').value=''
 fundAddSearch()
 update()
 $('fundAddForm').onsubmit=async e=>{
  e.preventDefault()
  const added=newPeople(r).filter(p=>selected.has(fundPersonKey(p)))
  if(!added.length)return
  const ids=new Set(added.map(p=>fundPersonKey(p)))
  const people=added.map(p=>{
   const participant=fundParticipant(p),payment=kept.get(fundPersonKey(p))
   return payment?{...participant,paid:true,paidAmount:payment.amount}:participant
  })
  save.disabled=true
  try{
   if(await saveRound({...r,people:[...r.people,...people],keptPayments:(r.keptPayments||[]).filter(p=>!ids.has(fundPersonKey(p)))},
    'Đã thêm '+people.length+' người vào quỹ.'))dialog.close()
  }finally{update()}
 }
 dialog.showModal()
}
function removeFundPerson(r,p,name){
 const form=$('fundRemoveForm'),dialog=$('fundRemoveDialog'),save=$('fundRemoveSave')
 form.reset()
 const amount=contributionAmount(r,p)
 $('fundRemoveHint').textContent=name+' · '+roundName(r)+(p.paid?' · Đã đóng '+money(amount):' · Chưa đóng')
 $('fundRemovePayment').hidden=!p.paid
 for(const radio of form.querySelectorAll('input[type=radio]')){
  radio.disabled=!p.paid
  radio.required=p.paid
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  const choice=new FormData(form).get('fundRemoveChoice')
  if(p.paid&&!choice)return
  const keptPayments=[...(r.keptPayments||[])]
  if(choice==='keep')keptPayments.push({id:p.id,teamId:p.teamId,name,amount})
  save.disabled=true
  const message=choice==='keep'?'Đã xóa khỏi danh sách, giữ '+money(amount)+' trong quỹ.':
   choice==='subtract'?'Đã xóa khỏi danh sách và trừ '+money(amount)+' khỏi quỹ.':'Đã xóa khỏi danh sách đóng quỹ.'
  try{
   if(await saveRound({...r,people:r.people.filter(person=>fundPersonKey(person)!==fundPersonKey(p)),keptPayments},message))dialog.close()
  }finally{save.disabled=false}
 }
 dialog.showModal()
}
function roundForm(r){
 const id=r?.id??(rounds.at(-1)?.id||0)+1
 const rosterMode=$('fundRosterMode'),custom=$('fundCreatePeople'),chosen=new Set()
 const catalog=teams()
 $('fundCreateRoster').hidden=!!r
 if(!r){
  rosterMode.replaceChildren(...catalog.map(team=>new Option(team.name,team.id)),
   new Option(catalog.length===2?'Cả 2 đội':'Tất cả các đội','all'),
   new Option('Chọn từng người','custom'))
  rosterMode.options[rosterMode.options.length-2].hidden=catalog.length<2
  rosterMode.value=activeTeam
  $('fundOwnerHint').textContent='Quỹ được lưu trong '+currentTeamName()+'.'
 }
 custom.hidden=true
 const selectedPeople=()=>r?.people||newPeople().filter(person=>{
  if(rosterMode.value==='custom')return chosen.has(fundPersonKey(person))
  return rosterMode.value==='all'||rosterMode.value===person.teamId
 }).map(fundParticipant)
 $('roundTitle').textContent=r?'Sửa quỹ':'Tạo quỹ'
 $('roundName').value=r?roundName(r):'Đợt '+id
 $('collectionDate').value=r?(r.collectionDate||''):today
 $('inCommon').checked=!r||isCommon(r)
 $('inCommon').onchange=()=>{
  $('scopeHint').textContent=$('inCommon').checked
   ?'Nhận '+money(openingBalance({id}))+' từ các đợt chung trước. Thu và chi sẽ cập nhật số dư chung.'
   :'Quỹ riêng bắt đầu từ 0 đ. Thu và chi chỉ tính trong đợt này.'
 }
 $('inCommon').onchange()
 $('amount').value=r?.rate||''
 $('amount').oninput=()=>{
  const people=selectedPeople()
  const rate=Number($('amount').value)
  const kept=r?(r.retained||0)+keptPaymentTotal(r):0
  const estimate=people.reduce((sum,p)=>sum+(p.paidAmount??rate),kept)
  $('estimate').textContent=people.length+' người · Dự thu '+money(estimate)+(r?'\nCác khoản đã giữ không đổi.':'')
 }
 rosterMode.onchange=()=>{
  custom.hidden=rosterMode.value!=='custom'
  if(!custom.hidden){
   custom.replaceChildren(...newPeople().map(person=>{
    const key=fundPersonKey(person)
    const row=checkRow(memberLabel(person),chosen.has(key),checked=>{
     if(checked)chosen.add(key)
     else chosen.delete(key)
     $('amount').oninput()
    })
    row.append(element('small',person.teamName,'fundTeamLabel'))
    return row
   }))
   if(!custom.childElementCount)custom.append(element('p','Chưa có nhân viên đang hoạt động.'))
  }
  $('amount').oninput()
 }
 $('amount').oninput()
 $('roundForm').onsubmit=e=>{
  e.preventDefault()
  const rate=Number($('amount').value)
  if(r&&rate!==r.rate&&received(r)!==received({...r,rate})&&!confirm('Đổi tổng đã thu từ '+money(received(r))+' thành '+money(received({...r,rate}))+'?'))return
  const name=$('roundName').value.trim().replace(/\s+/g,' ')||'Đợt '+id
  const common=$('inCommon').checked
  if(rounds.some(item=>item.id!==id&&roundName(item).toLowerCase()===name.toLowerCase()))return alert('Tên này đã dùng cho đợt khác. Hãy nhập tên dễ phân biệt.')
  const updated={...r,id,name,collectionDate:$('collectionDate').value,common,people:selectedPeople(),rate,bills:r?.bills||[]}
  if(r&&common!==isCommon(r)){
   const before=rounds.filter(isCommon).reduce((sum,x)=>sum+left(x),0)
   const after=before+(common?left(updated):-left(r))
   if(!confirm('Đổi sang quỹ '+(common?'chung':'riêng')+'? Số dư chung từ '+money(before)+' thành '+money(after)+'. Các đợt sau sẽ tự tính lại.'))return
  }
  if(!r)$('fundSearchInput').value=''
  saveRound(updated,undefined,!r)
 }
 $('roundDialog').showModal()
}
$('newRound').onclick=()=>roundForm()
$('editRound').onclick=()=>roundForm(currentRound())
$('deleteRound').onclick=async()=>{
 const round=currentRound(),button=$('deleteRound')
 if(!round||!canDeleteRound(round)||!confirm('Xóa quỹ “'+roundName(round)+'” của '+currentTeamName()+'?'))return
 button.disabled=true
 try{
  await writeFundRound(round,{deleting:true})
  rounds=rounds.filter(item=>item.id!==round.id)
  selectFund(undefined)
  toast('Đã xóa quỹ '+roundName(round)+'.')
 }catch(error){
  alert(error==='conflict'?'Quỹ đã thay đổi. Hãy mở lại và kiểm tra.':'Chưa xóa được quỹ. Hãy thử lại.')
  loadFunds()
 }finally{button.disabled=false}
}
function selectFund(id){
 roundId=id
 $('fundSearchInput').value=''
 renderFunds()
 window.scrollTo(0,0)
}
$('allFunds').onclick=()=>selectFund(undefined)
const paymentOrder=r=>[...r.people].sort((a,b)=>Number(!!a.paid)-Number(!!b.paid))
function fundTile(r){
 const total=r.people.length,paid=r.people.filter(p=>p.paid).length
 const tile=action('',()=>selectFund(r.id),'fundTile')
 const head=element('span','','split')
 head.append(element('b',roundName(r)),element('span','›','fundArrow'))
 const date=r.collectionDate?formatDay(r.collectionDate):'Chưa chọn ngày'
 const info=element('span',(isCommon(r)?'Quỹ chung':'Quỹ riêng')+' · '+date+' · '+money(r.rate)+'/người','fundMeta')
 const progress=element('progress','')
 progress.max=total||1
 progress.value=paid
 progress.setAttribute('aria-label','Tiến trình đóng quỹ')
 const detail=element('span','','split')
 detail.append(element('span',paid+'/'+total+' đã đóng'),element('b',!total?'Chưa có người':paid===total?'Đã đóng đủ':(total-paid)+' người chưa đóng',paid===total?'':'needs'))
 tile.append(head,info,progress,detail)
 return listItem(tile,{name:roundName(r),date:r.collectionDate,amount:r.rate,state:paid===total&&total?'Đã đóng đủ':total?'Còn người chưa đóng':'Chưa có người'})
}
function renderFunds(){
 for(const url of urls)URL.revokeObjectURL(url)
 urls=[]
 const r=currentRound()
 const shared=rounds.filter(isCommon)
 const total=fn=>shared.reduce((s,item)=>s+fn(item),0)
 $('homeFundBalance').textContent=money(total(left))
 showMoney($('balance'),total(left),'','')
 showMoney($('allIncome'),total(received),'Thu ','')
 showMoney($('allSpent'),total(spent),'Chi ','')
 $('ledger').hidden=!r
 $('fundOverview').hidden=!!r
 $('fundPNG').disabled=false
 if(!r){
  $('fundEmpty').textContent=rounds.length?'Danh sách quỹ · '+rounds.length:'Tạo quỹ và nhập mức đóng mỗi người. Danh sách lấy từ tab Nhân sự.'
  $('fundList').replaceChildren(...[...rounds].reverse().map(fundTile))
  return
 }
 $('roundHeading').textContent=roundName(r)
 $('deleteRound').hidden=!canDeleteRound(r)
 const common=isCommon(r),opening=openingBalance(r),closing=opening+left(r)
 $('collectionLabel').textContent=r.collectionDate?formatDay(r.collectionDate):'Chưa chọn ngày'
 $('scopeLabel').textContent=common?'Quỹ chung':'Quỹ riêng'
 $('roundInfo').classList.toggle('separate',!common)
 $('openingLine').hidden=!common
 showMoney($('opening'),opening,'','')
 $('availableLabel').textContent=common?'Số dư đến hết đợt':'Số dư quỹ riêng'
 showMoney($('available'),closing,'','')
 $('available').classList.toggle('negative',closing<0)
 $('debts').textContent=r.people.filter(p=>!p.paid).length+' người chưa đóng'
 $('lateHint').hidden=rounds.length<2
 showMoney($('rate'),r.rate,'',' / người')
 $('paidCount').textContent=r.people.filter(p=>p.paid).length+'/'+r.people.length+' đã đóng'
 const roster=new Map(fundRoster().map(p=>[fundPersonKey(p),p]))
 const teamNames=new Map(teams().map(team=>[team.id,team.name]))
 $('contributors').replaceChildren(...paymentOrder(r).map(p=>{
  const key=fundPersonKey(p),member=roster.get(key)
  const name=fundMemberLabel(p,member,teamNames)
  const row=element('div','','split fundPerson')
  const check=checkRow(name,p.paid,paid=>{
   const people=r.people.map(x=>fundPersonKey(x)===key?{...x,paid}:x)
   $('fundPNG').disabled=true
   for(const control of $('contributors').querySelectorAll('input,button'))control.disabled=true
   saveRound({...r,people})
  })
  const remove=action('×',()=>removeFundPerson(r,p,name),'icon fundRemovePerson')
  remove.setAttribute('aria-label','Xóa '+name+' khỏi quỹ')
  row.append(check)
  if(p.paid)row.append(showMoney(element('b',''),contributionAmount(r,p)))
  row.append(remove)
  indexEmployee(row,member||p)
  return listItem(row,{name:member?.name||p.name,code:member?.code,state:p.paid?'Đã đóng':'Chưa đóng',group:Number(!!p.paid)})
 }))
 fundSearch()
 if(r.retained){
  const retained=element('div','','split retained')
  retained.append(element('span','Đã đóng · Ẩn danh'),showMoney(element('b',''),r.retained))
  $('contributors').append(retained)
 }
 if(!r.people.length&&![...roster.values()].some(p=>p.active))$('contributors').append(action('＋ Thêm nhân sự',()=>showTab('staff')))
 const kept=r.keptPayments||[],keptBox=$('fundKeptPayments')
 keptBox.hidden=!kept.length
 keptBox.replaceChildren(element('b','Khoản đóng giữ lại'))
 for(const payment of kept){
  const line=element('div','','split')
  line.append(element('span',payment.name),showMoney(element('b',''),payment.amount))
  keptBox.append(line)
 }
 $('include').disabled=!newPeople(r).length
 $('include').onclick=()=>addFundPeople(r)
 showMoney($('received'),received(r),'','')
 showMoney($('spent'),spent(r),'','')
 $('roundLabel').textContent=common?'Dư cuối đợt':'Dư quỹ riêng'
 showMoney($('remaining'),closing,'','')
 $('remaining').classList.toggle('negative',closing<0)
 $('bills').replaceChildren(...r.bills.map(b=>billRow(r,b)))
 if(!r.bills.length)$('bills').append(element('p','Chưa có khoản chi trong đợt này.'))
}
function billRow(r,b){
 const block=element('div','','bill'),line=element('div','','row')
 if(b.photo){
  const link=document.createElement('a'),img=new Image()
  link.href=URL.createObjectURL(b.photo)
  urls.push(link.href)
  link.onclick=showReceipt
  img.src=link.href;img.alt='Xem hóa đơn'
  link.append(img);line.append(link)
 }
 const title=element('div',b.title,'billText')
 title.append(element('small',formatDay(b.date)))
 line.append(title,showMoney(element('b',''),b.amount))
 const tools=element('div','','row')
 tools.append(action('Sửa',()=>billForm(r,b)),action('Xóa',()=>{
  if(confirm('Xóa khoản chi '+money(b.amount)+' và ảnh kèm theo?'))saveRound({...r,bills:r.bills.filter(x=>x.id!==b.id)})
 },'remove'))
 block.append(line,tools)
 return listItem(block,{name:b.title,date:b.date,amount:b.amount,state:b.photo?'Có ảnh':'Chưa có ảnh'})
}
function showReceipt(e){
 e.preventDefault()
 $('largePhoto').src=e.currentTarget.href
 $('notePicture').showModal()
}
$('fullImage').onclick=showReceipt
$('addBill').onclick=()=>billForm(currentRound())
function showPhoto(blob){
 if(previewURL)URL.revokeObjectURL(previewURL)
 previewURL=blob?URL.createObjectURL(blob):null
 $('fullImage').hidden=!blob
 if(blob)$('preview').src=$('fullImage').href=previewURL
 else $('preview').removeAttribute('src')
}
$('billDialog').onclose=()=>showPhoto(null)
function billForm(r,b){
 $('billForm').reset()
 $('billTitle').textContent=(b?'Sửa khoản chi':'Thêm khoản chi')+' · '+roundName(r)
 $('purpose').value=b?.title||''
 $('cost').value=b?.amount||''
 $('paidDate').value=b?.date||today
 $('paidDate').max=today
 showPhoto(b?.photo)
 $('photo').onchange=()=>showPhoto($('photo').files[0]||b?.photo)
 const balanceAfter=()=>closingBalance(r)+(b?.amount||0)-Number($('cost').value)
 $('cost').oninput=()=>{
  $('after').textContent='Còn lại sau khi chi: '+money(balanceAfter())
  $('after').classList.toggle('negative',balanceAfter()<0)
 }
 $('cost').oninput()
 $('billForm').onsubmit=async e=>{
  e.preventDefault()
  const photo=$('photo').files[0]||b?.photo
  if(photo){
   if(!/^image\/(png|jpeg|webp|gif|avif|bmp)$/i.test(photo.type))return alert('Chọn ảnh PNG, JPG hoặc WebP.')
   try{await $('preview').decode()}catch{return alert('Không đọc được ảnh. Hãy chọn ảnh khác.')}
  }
  if(balanceAfter()<0&&!confirm('Đợt này sẽ âm '+money(-balanceAfter())+'. Vẫn lưu khoản chi?'))return
  const bill={id:b?.id||crypto.randomUUID(),title:$('purpose').value.trim()||'Hóa đơn',date:$('paidDate').value,amount:Number($('cost').value),photo}
  saveRound({...r,bills:[bill,...r.bills.filter(x=>x.id!==bill.id)]},roundName(r)+' còn '+money(balanceAfter()))
 }
 $('billDialog').showModal()
}
