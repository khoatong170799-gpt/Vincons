const cashFormat=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:0})
const money=n=>cashFormat.format(typeof n==='bigint'?n:Number(n))+' đ'
function phoneValue(value){
 const raw=String(value??'').trim()
 return /^\+?[\d ().-]+$/.test(raw)?raw.replace(/[ ().-]/g,''):raw
}
function displayPhone(value){
 const raw=phoneValue(value)
 return raw.replace(/^(\d{4}|\+?84\d{3})(\d{3})(\d{3})$/,'$1.$2.$3')
}
async function writeValue(text){
 if(window.VinconsFiles?.copyStaffText){
  if(!VinconsFiles.copyStaffText(text))throw Error('clipboard')
 }else await navigator.clipboard.writeText(text)
}
function enableCopy(node,text,phone=false){
 node.classList.add(phone?'readPhone':'readMoney')
 node.tabIndex=0
 node.setAttribute('role','button')
 node.title=phone?'Sao chép số điện thoại':'Sao chép số tiền'
 node.onclick=async e=>{
  e.preventDefault()
  if(phone)return copyPhone(text)
  try{await writeValue(text);toast('Đã sao chép')}
  catch{prompt('Sao chép số tiền',text)}
 }
 node.onkeydown=e=>{
  if(e.key==='Enter'||e.key===' '){e.preventDefault();node.click()}
 }
 return node
}
function showMoney(node,amount,prefix='',suffix=''){
 node.textContent=prefix+money(amount)+suffix
 return enableCopy(node,cashFormat.format(amount))
}
// Keep the same phone format on the clipboard for long-press selection.
document.addEventListener('copy',e=>{
 const selection=getSelection()
 if(!selection?.rangeCount||!e.clipboardData)return
 const parent=selection.getRangeAt(0).commonAncestorContainer
 if(!(parent.closest?parent:parent.parentElement)?.closest('.readPhone'))return
 e.clipboardData.setData('text/plain',phoneValue(selection.toString()))
 e.preventDefault()
})
