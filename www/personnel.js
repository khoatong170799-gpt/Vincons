const ranksKey=teamKey('team.ranks')
const unknownRank='Chưa rõ bậc'
const rankNames=()=>JSON.parse(localStorage.getItem(ranksKey)||'null')??['Thợ bậc 2','Thợ bậc 3','Thợ phụ']
function reportRanks(days,rows){
 const names=new Set(rankNames())
 for(const d of days)for(const p of rows){
  const record=read(d,p.id)
  if(record?.rank&&duration(record))names.add(record.rank)
 }
 return [...names,unknownRank]
}
function attendanceKeys(id){
 const start=storageKey('',id)
 return Object.keys(localStorage).filter(k=>k.startsWith(start))
}
function drawRanks(){
 const rows=members()
 $('rankList').replaceChildren(...rankNames().map(name=>{
  const row=element('div','','split')
  const count=rows.filter(p=>p.rank===name).length
  row.append(element('span',name+' · '+count+' người'),action('Xóa',()=>deleteRank(name),'remove'))
  return listItem(row,{name,state:count?'Đang dùng':'Chưa dùng'})
 }))
 if(!$('rankList').childElementCount)$('rankList').append(element('p','Chưa có cấp bậc.'))
}
$('manageRanks').onclick=()=>{
 $('newRank').value=''
 drawRanks()
 $('rankDialog').showModal()
}
$('rankForm').onsubmit=e=>{
 e.preventDefault()
 const name=$('newRank').value.trim().replace(/\s+/g,' ').normalize()
 if(!name)return alert('Hãy nhập tên cấp bậc.')
 const current=rankNames()
 if([...current,unknownRank].some(r=>r.toLowerCase()===name.toLowerCase()))return alert('Tên cấp bậc này đã có.')
 try{localStorage.setItem(ranksKey,JSON.stringify([...current,name]))}
 catch{return alert('Không đủ dung lượng để lưu cấp bậc.')}
 $('newRank').value=''
 drawRanks()
}
function deleteRank(name){
 const rows=members(),affected=rows.filter(p=>p.rank===name)
 const notice=affected.length?' '+affected.length+' hồ sơ sẽ chuyển sang chưa chọn cấp bậc. Ngày công cũ vẫn giữ bậc đã ghi.':''
 if(!confirm('Xóa cấp bậc “'+name+'”?'+notice))return
 try{
  for(const p of affected){
   // Older records used the current profile rank instead of storing a snapshot.
   for(const k of attendanceKeys(p.id)){
    const record=JSON.parse(localStorage.getItem(k))
    if(!record.rank)localStorage.setItem(k,JSON.stringify({...record,rank:name}))
   }
   p.rank=''
  }
  if(affected.length&&!storeMembers(rows))return
  localStorage.setItem(ranksKey,JSON.stringify(rankNames().filter(r=>r!==name)))
 }catch{return alert('Chưa xóa được cấp bậc. Kiểm tra dung lượng lưu trữ.')}
 drawRanks()
 render()
}
async function retainContributions(id){
 const key=fundPersonKey({id})
 for(const team of teams())await retainTeamContributions(team.id,key)
}
async function retainTeamContributions(owner,key){
 const db=await openFunds(owner)
 const matches=person=>fundPersonKey(person,owner)===key
 await new Promise((resolve,reject)=>{
  const tx=db.transaction('rounds','readwrite')
  tx.oncomplete=resolve
  tx.onabort=()=>reject(tx.error)
  const req=tx.objectStore('rounds').openCursor()
  req.onsuccess=()=>{
   const cursor=req.result
   if(!cursor)return
   const round=cursor.value
   const entries=round.people.filter(matches)
   const kept=(round.keptPayments||[]).filter(matches)
   if(entries.length||kept.length){
    round.retained=(round.retained||0)+entries.reduce((sum,p)=>sum+contributionAmount(round,p),0)+kept.reduce((sum,p)=>sum+p.amount,0)
    if(kept.length)round.keptPayments=round.keptPayments.filter(p=>!matches(p))
    round.people=round.people.filter(p=>!matches(p))
    round.revision=(round.revision||0)+1
    cursor.update(round)
   }
   cursor.continue()
  }
 })
}
$('purge').onclick=()=>{
 const person=members().find(p=>p.id===profileId&&!p.active)
 if(!person)return
 $('purgeText').textContent='Xóa hồ sơ và toàn bộ lịch sử giao việc, tăng ca, chấm công, nghỉ phép của '+memberLabel(person)+'?'
 $('confirmPurge').onclick=()=>purgePerson(person.id)
 $('purgeDialog').showModal()
}
async function purgePerson(id){
 const dialog=$('purgeDialog')
 if(!members().some(p=>p.id===id&&!p.active))return dialog.close()
 for(const b of dialog.querySelectorAll('button'))b.disabled=true
 dialog.oncancel=e=>e.preventDefault()
 try{
  // Finish all fund updates first. A retry finds no matching contribution to add twice.
  await retainContributions(id)
  const rows=members()
  if(rows.some(p=>p.id===id&&p.active))return alert('Nhân sự đã được đưa lại vào đội. Khoản đóng cũ đã ẩn danh.')
  const ot=getOvertime()
  if(ot.some(t=>t.worker===id))localStorage.setItem(otKey,JSON.stringify(ot.filter(t=>t.worker!==id)))
  removeEmployeeDuties(id)
  for(const k of attendanceKeys(id))localStorage.removeItem(k)
  await cardImages(id,null)
  if(!storeMembers(rows.filter(p=>p.id!==id)))return
  rounds=[]
  $('contributors').replaceChildren()
  $('memberForm').reset()
  $('record').reset()
  $('title').textContent=$('personName').textContent=$('personInfo').textContent=''
  $('purgeText').textContent=''
  showTab('staff')
  toast('Đã xóa hồ sơ và giữ tiền quỹ đã đóng.')
 }catch{alert('Chưa hoàn tất xóa nhân sự. Kiểm tra bộ nhớ và thử lại.')}
 finally{
  dialog.oncancel=null
  for(const b of dialog.querySelectorAll('button'))b.disabled=false
  dialog.close()
 }
}
