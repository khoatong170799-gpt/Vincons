const productionBaseKey='team.production.v1'
const maxProductionRate=999999999999
const maxProductionQuantity=999999999999

function validProductionItems(items){
 return Array.isArray(items)&&items.every(item=>
  typeof item?.id==='string'&&!!item.id&&typeof item.name==='string'&&
  !!item.name.trim()&&item.name.length<=80&&typeof item.unit==='string'&&
  !!item.unit.trim()&&item.unit.length<=20&&Number.isSafeInteger(item.rate)&&
  item.rate>=0&&item.rate<=maxProductionRate&&Number.isSafeInteger(item.quantity)&&
  item.quantity>=0&&item.quantity<=maxProductionQuantity
 )&&new Set(items.map(item=>item.id)).size===items.length
}

;(()=>{
 const dialog=$('production'),editor=$('productionEditor'),key=teamKey(productionBaseKey)
 const form=$('productionForm'),error=$('productionError')
 const items=()=>JSON.parse(localStorage.getItem(key)||'[]')
 // Quantity is stored in thousandths. Round each line to whole đồng.
 const amount=item=>(BigInt(item.quantity)*BigInt(item.rate)+500n)/1000n

 function persist(rows){
  try{localStorage.setItem(key,JSON.stringify(rows));return true}
  catch{alert('Không lưu được sản lượng. Hãy kiểm tra dung lượng trên máy.');return false}
 }
 function parseRate(text){
  const value=text.trim()
  if(!/^\d+$/.test(value)&&!/^\d{1,3}(?:\.\d{3})+$/.test(value))return null
  const number=Number(value.replaceAll('.',''))
  return number<=maxProductionRate?number:null
 }
 function parseQuantity(text){
  const value=text.trim()
  if(!value)return 0
  if(!/^\d{1,9}(?:[,.]\d{1,3})?$/.test(value))return null
  const [whole,decimal='']=value.split(/[,.]/)
  return Number(whole)*1000+Number(decimal.padEnd(3,'0'))
 }
 const quantityText=value=>value?String(value/1000).replace('.',','):''
 function updateTotal(){
  $('productionTotal').textContent=money(items().reduce((sum,item)=>sum+amount(item),0n))
 }

 function draw(){
  const rows=items()
  $('productionEmpty').hidden=!!rows.length
  $('productionList').replaceChildren(...rows.map(item=>{
   const row=element('div','','productionItem')
   const top=element('div','','split'),title=element('div','','productionItemTitle')
   title.append(element('b',item.name),element('span',money(item.rate)+' / '+item.unit))
   const edit=action('Sửa',()=>editItem(item),'secondary')
   edit.setAttribute('aria-label','Sửa '+item.name)
   top.append(title,edit)

   const bottom=element('div','','split productionItemValues')
   const quantity=document.createElement('input')
   quantity.type='text'
   quantity.inputMode='decimal'
   quantity.placeholder='0'
   quantity.maxLength=13
   quantity.setAttribute('aria-label','Số lượng '+item.name+' ('+item.unit+')')
   quantity.value=quantityText(item.quantity)
   const inputLabel=element('label','Số lượng')
   inputLabel.append(quantity)
   const subtotal=element('strong',money(amount(item)),'productionSubtotal')
   bottom.append(inputLabel,subtotal)
   quantity.oninput=()=>{
    const value=parseQuantity(quantity.value)
    if(value===null){
     quantity.setAttribute('aria-invalid','true')
     subtotal.textContent='Số lượng chưa hợp lệ'
     return
    }
    quantity.removeAttribute('aria-invalid')
    const rows=items(),saved=rows.find(row=>row.id===item.id)
    if(!saved){draw();return}
    saved.quantity=value
    if(!persist(rows)){draw();return}
    subtotal.textContent=money(amount(saved))
    updateTotal()
   }
   quantity.onblur=()=>{
    const saved=items().find(row=>row.id===item.id)
    if(saved){
     quantity.value=quantityText(saved.quantity)
     quantity.removeAttribute('aria-invalid')
     subtotal.textContent=money(amount(saved))
    }
   }
   row.append(top,bottom)
   return row
  }))
  updateTotal()
 }

 function editItem(item){
  $('productionEditorTitle').textContent=item?'Sửa công việc':'Thêm công việc'
  $('productionName').value=item?.name||''
  $('productionUnit').value=item?.unit||''
  $('productionRate').value=item?cashFormat.format(item.rate):''
  $('productionDelete').hidden=!item
  error.hidden=true
  const validationError=message=>{
   error.textContent=message
   error.hidden=false
  }
  form.onsubmit=e=>{
   e.preventDefault()
   const name=$('productionName').value.trim(),unit=$('productionUnit').value.trim()
   const rate=parseRate($('productionRate').value)
   if(!name||!unit||rate===null){validationError('Nhập tên, đơn vị và đơn giá hợp lệ.');return}
   const rows=items(),existing=rows.find(row=>row.id===item?.id)
   if(item&&!existing){validationError('Công việc đã được xóa.');return}
   if(existing)Object.assign(existing,{name,unit,rate})
   else rows.push({id:crypto.randomUUID(),name,unit,rate,quantity:0})
   if(persist(rows)){editor.close();draw()}
  }
  $('productionDelete').onclick=()=>{
   if(item&&confirm('Xóa công việc “'+item.name+'”?')&&persist(items().filter(row=>row.id!==item.id))){
    editor.close()
    draw()
   }
  }
  editor.showModal()
 }

 $('homeProductionShortcut').onclick=()=>{
  $('productionTeam').textContent=currentTeamName()
  draw()
  dialog.showModal()
 }
 $('productionAdd').onclick=()=>editItem()
 $('productionClose').onclick=()=>dialog.close()
 $('productionCancel').onclick=()=>editor.close()
})()
