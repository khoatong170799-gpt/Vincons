function normalizedText(value){
 return value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
  .replaceAll('đ','d').trim().replace(/\s+/g,' ')
}
const employeeText=new WeakMap()
function indexEmployee(row,person){
 employeeText.set(row,normalizedText(memberLabel(person)))
}
function employeeSearch(id,lists,onFilter,include=()=>true){
 const host=$(id)
 host.className='employeeSearch'
 const field=document.createElement('input')
 field.type='search'
 field.id=id+'Input'
 field.autocomplete='off'
 field.spellcheck=false
 field.placeholder='Tìm theo mã hoặc tên nhân viên'
 field.setAttribute('aria-label',field.placeholder)
 const clear=document.createElement('button')
 clear.type='button'
 clear.textContent='×'
 clear.setAttribute('aria-label','Xóa tìm kiếm')
 const status=document.createElement('small')
 status.setAttribute('role','status')
 host.append(field,clear,status)
 function filter(){
  const query=normalizedText(field.value)
  const tokens=query.split(' ')
  const counts=[]
  let total=0
  for(const list of lists){
   let found=0
   for(const row of $(list).children){
    const text=employeeText.get(row)
    if(text===undefined)continue
    const included=include(row)
    if(included)total++
    row.hidden=!included||!tokens.every(token=>text.includes(token))
    if(!row.hidden)found++
   }
   counts.push(found)
  }
  const matched=counts.reduce((a,b)=>a+b,0)
  status.hidden=!query
  status.textContent=matched?'Tìm thấy '+matched+'/'+total+' người':'Không tìm thấy nhân viên phù hợp.'
  clear.hidden=!field.value
  if(onFilter)onFilter(Boolean(query),counts)
 }
 clear.onclick=()=>{field.value='';filter();field.focus()}
 field.oninput=filter
 field.onkeydown=e=>{if(e.key==='Enter')field.blur()}
 return filter
}
const staffSearch=employeeSearch('staffSearch',['activeList','pastList'],(searching,[active,past])=>{
 const entries=[...$('activeList').querySelectorAll('.staffEntry:not([hidden])')]
 const incomplete=entries.filter(row=>row.dataset.incomplete==='true')
 const filter=$('needInfo')
 const onlyMissing=filter.getAttribute('aria-pressed')==='true'&&incomplete.length>0
 filter.hidden=!incomplete.length
 filter.setAttribute('aria-pressed',onlyMissing)
 filter.textContent=onlyMissing?'Xem tất cả':'Cần bổ sung · '+incomplete.length
 $('activeSection').hidden=searching&&!active
 $('past').hidden=!past||onlyMissing
 if(onlyMissing)for(const row of entries)row.hidden=row.dataset.incomplete!=='true'
 $('activeTitle').textContent=onlyMissing?'Cần bổ sung · '+incomplete.length:'Trong đội · '+active
 if(onlyMissing&&searching)$('staffSearch').querySelector('small').textContent='Cần bổ sung '+incomplete.length+' trong '+active+' người tìm thấy'
})
$('needInfo').onclick=()=>{
 const button=$('needInfo')
 button.setAttribute('aria-pressed',button.getAttribute('aria-pressed')!=='true')
 staffSearch()
}
const crewSearch=employeeSearch('crewSearch',['roster'],(searching,[count])=>{
 $('crewRosterEmpty').hidden=searching||!!count||!$('roster').querySelector('.person')
},row=>$('crewShowAbsent').checked||!row.hasAttribute('data-absent'))
$('crewShowAbsent').onchange=crewSearch
const fundSearch=employeeSearch('fundSearch',['contributors'])
const fundAddSearch=employeeSearch('fundAddSearch',['fundAddPeople'])
const closingSearch=employeeSearch('closingSearch',['workerRows'])
