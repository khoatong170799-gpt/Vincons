// Show feedback inside the active dialog, including when the card is scrolled.
async function copyStaffValue(text,dialog,source){
 if(!text)return false
 let ok=false
 try{
  if(window.VinconsFiles?.copyStaffText)ok=VinconsFiles.copyStaffText(text)
  else{await navigator.clipboard.writeText(text);ok=true}
 }catch{}
 if(!dialog.open)return ok
 if(!ok){
  if(source.tagName==='TEXTAREA')source.select()
  else{
   const selection=window.getSelection()
   selection.removeAllRanges()
   selection.selectAllChildren(source)
  }
 }
 dialog.querySelector('.copyFeedback')?.remove()
 const feedback=element('div',ok?'Đã sao chép':'Nhấn giữ nội dung đã chọn để sao chép.','copyFeedback')
 feedback.setAttribute('role','status')
 dialog.append(feedback)
 const remove=()=>feedback.remove()
 dialog.addEventListener('close',remove,{once:true})
 setTimeout(()=>{remove();dialog.removeEventListener('close',remove)},ok?1700:3500)
 return ok
}

;(()=>{
 const dialog=$('staffCopy'),list=$('copyRoster'),preview=$('staffLines')
 const all=$('copySelect'),reset=$('copyReset'),copy=$('copyStaffNow')
 let rows=[]
 const visible=()=>rows.filter(r=>!listRowHidden(r.line)&&!r.box.disabled)
 function update(){
  const selected=rows.filter(r=>r.box.checked)
  const shown=visible()
  $('copyCount').textContent='Đã chọn '+selected.length
  all.disabled=!shown.length
  all.textContent=shown.length&&shown.every(r=>r.box.checked)?'Bỏ chọn nhóm':$('copySearchInput').value?'Chọn kết quả':'Chọn tất cả'
  copy.disabled=reset.disabled=!selected.length
  preview.value=selected.map(r=>r.text).join('\n')
  $('staffPreview').hidden=!selected.length
 }
 const filter=employeeSearch('copySearch',['copyRoster'],update)
 all.onclick=()=>{
  const group=visible(),checked=!group.every(r=>r.box.checked)
  for(const r of group)r.box.checked=checked
  update()
 }
 reset.onclick=()=>{
  for(const r of rows)r.box.checked=false
  update()
 }
 copy.onclick=()=>copyStaffValue(preview.value,dialog,preview)
 $('staffCopyClose').onclick=()=>dialog.close()
 $('copyStaff').onclick=()=>{
  rows=members().filter(p=>p.active).map(person=>{
   const name=person.name.trim().replace(/\s+/g,' ')
   const code=String(person.code??'').trim().replace(/[\r\n]+/g,' ')
   const line=checkRow(name,false,update),box=line.firstChild
   indexEmployee(line,person)
   line.append(element('b',code||'Chưa có mã',code?'':'needs'))
   box.disabled=!code
   listItem(line,{name,code,state:code?'Có mã':'Chưa có mã'})
   return {line,box,text:name+' ('+code+')'}
  })
  list.replaceChildren(...rows.map(r=>r.line))
  if(!rows.length)list.append(element('p','Chưa có nhân viên trong đội.'))
  $('copySearchInput').value=''
  filter()
  dialog.showModal()
  list.scrollTop=0
 }
 list.addEventListener('listfilter',update)
 dialog.onclose=()=>{
  rows=[];list.replaceChildren();preview.value='';$('copySearchInput').value=''
 }
})()
