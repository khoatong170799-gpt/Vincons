const meKey='vincons.personalProfile.v1'
function myProfile(){
 return JSON.parse(localStorage.getItem(meKey)||'null')
}
function validProfile(p){
 return !!p&&typeof p.name==='string'&&!!p.name.trim()&&p.name.length<=60&&
  typeof p.code==='string'&&p.code.length<=24&&typeof p.phone==='string'&&p.phone.length<=25&&
  (!p.memberId||typeof p.memberId==='string')
}
const profileCode=p=>String(p?.code||'').replace(/\s/g,'').toUpperCase()
// Membership requires both fields. Export can still deduplicate unfinished profiles.
function teamMembership(me,rows){
 const code=profileCode(me),name=normalizedText(me?.name||'')
 if(!code||!name)return
 return rows.find(p=>p.active&&profileCode(p)===code&&normalizedText(p.name||'')===name)
}
function membershipWarning(){
 return $('membershipWarning').content.cloneNode(true)
}
function matchProfile(me,rows){
 if(!me)return {}
 const code=profileCode
 const phone=p=>String(p.phone||'').replace(/\D/g,'').replace(/^84(\d{9})$/,'0$1')
 const sameName=p=>normalizedText(p.name||'')===normalizedText(me.name||'')
 const exact=code(me)?rows.filter(p=>code(p)===code(me)):[]
 if(exact.length===1)return {person:exact[0],by:'mã nhân viên',different:!sameName(exact[0])}
 const possible=exact.length?exact:rows.filter(p=>sameName(p)&&(!code(p)||!code(me)))
 const picked=possible.find(p=>p.id===me.memberId)
 if(picked)return {person:picked,by:'hồ sơ đã chọn'}
 const samePhone=possible.filter(p=>phone(me)&&phone(me)===phone(p))
 if(samePhone.length===1)return {person:samePhone[0],by:'tên và số điện thoại'}
 if(possible.length===1&&!exact.length){
  const p=possible[0]
  if(!phone(me)||!phone(p))return {person:p,by:'họ tên'}
 }
 return {ambiguous:possible.length>0}
}
window.personalEditor=(()=>{
 const dialog=$('meDialog'),pick=$('mePick'),name=$('meName'),code=$('meCode'),phone=$('mePhone')
 let rows=[],afterSave
 function readForm(){
  return {name:name.value.trim().replace(/\s+/g,' '),code:code.value.trim(),phone:phone.value.trim(),memberId:pick.value}
 }
 function check(){
  const me=readForm(),match=matchProfile(me,rows)
  const msg=$('meMatch')
  msg.replaceChildren()
  if(!teamMembership(me,rows))msg.append(membershipWarning())
  if(match.ambiguous)msg.append(element('div','Chọn đúng hồ sơ trong danh sách đội hoặc kiểm tra mã nhân viên.'))
  return match
 }
 function fill(p){
  name.value=p?.name||'';code.value=p?.code||'';phone.value=p?.phone||''
  check()
 }
 function open(callback){
  afterSave=callback
  rows=members()
  const me=myProfile(),matched=matchProfile(me,rows).person
  const choices=rows.filter(p=>p.active||p.id===matched?.id)
  $('meFromTeam').hidden=!choices.length
  pick.replaceChildren(new Option('Tự nhập thông tin',''),...choices.map(p=>new Option(memberLabel(p)+(p.active?'':' (đã rời đội)'),p.id)))
  pick.value=matched?.id||''
  fill(me)
  dialog.showModal();dialog.scrollTop=0
 }
 function refreshCard(){
  const me=myProfile(),matched=teamMembership(me,members())
  $('meLabel').textContent=me?.name||'Hồ sơ cá nhân'
  $('meDetail').textContent=me?.code||''
  $('meDetail').hidden=!me?.code
  $('meAlert').replaceChildren()
  if(!matched)$('meAlert').append(membershipWarning())
  return matched?.id
 }
 $('meOpen').onclick=()=>open()
 $('meClose').onclick=$('meCancel').onclick=()=>dialog.close()
 pick.onchange=()=>fill(rows.find(p=>p.id===pick.value))
 for(const input of [name,code,phone])input.oninput=()=>{
  if(input!==phone)pick.value=''
  check()
 }
 $('meForm').onsubmit=e=>{
  e.preventDefault()
  rows=members()
  const me=readForm(),match=check()
  if(!validProfile(me)){name.focus();return}
  if(match.ambiguous)return
  if(match.different&&!confirm('Mã này thuộc '+memberLabel(match.person)+'. Bạn có chắc đây là hồ sơ của mình?'))return
  me.memberId=match.person?.id||''
  try{localStorage.setItem(meKey,JSON.stringify(me))}
  catch{return alert('Không lưu được hồ sơ. Hãy kiểm tra dung lượng máy.')}
  dialog.close()
  if(afterSave){refreshCard();afterSave()}
  else{render();toast('Đã lưu hồ sơ cá nhân')}
 }
 refreshCard()
 return {open,refreshCard}
})()
