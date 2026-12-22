const listMetadata=new WeakMap()
let listSequence=0
function listItem(row,data){
 listMetadata.set(row,{...data,sequence:listMetadata.get(row)?.sequence??listSequence++})
 return row
}
const listRowHidden=row=>row.hidden||row.hasAttribute('data-list-filtered')

document.addEventListener('DOMContentLoaded',()=>{
 const definitions=[
  {ids:['homeWorkers'],label:'Danh sách làm việc hôm nay',fields:['name','code','time']},
  {ids:['statusRows'],label:'Trạng thái làm việc',fields:['name','code','time']},
  {ids:['activeList','pastList'],anchor:'activeSection',label:'Nhân sự',fields:['name','code','rank']},
  {ids:['roster'],label:'Chấm công ngày',fields:['name','code','hours']},
  {ids:['workerRows'],label:'Công từng người',fields:['name','code','hours']},
  {ids:['dutyList'],label:'Giao việc',fields:['date','name']},
  {ids:['otList'],label:'Tăng ca',fields:['name','time','hours']},
  {ids:['proofList'],label:'Ảnh đối chiếu',fields:['name','date']},
  {ids:['myOTReport'],anchor:'myOTReport',inside:true,label:'Tăng ca trong kỳ',fields:['date','hours']},
  {ids:['jobList'],label:'Ghi chú',fields:['date','name'],group:true},
  {ids:['fundList'],label:'Danh sách quỹ',fields:['date','name','amount']},
  {ids:['fundAddPeople'],label:'Thêm người đóng quỹ',fields:['name','code']},
  {ids:['contributors'],label:'Đóng quỹ',fields:['name','code'],group:true},
  {ids:['bills'],label:'Khoản chi',fields:['date','name','amount']},
  {containers:['#teamContacts .book','#workContacts .book','#emergencyContacts .book'],anchor:'teamContacts',label:'Liên lạc',fields:['name','code']},
  {ids:['albumGrid'],label:'Album ảnh',fields:['date','name']},
  {ids:['rollList'],anchor:'rollFilterSlot',inside:true,label:'Điểm danh',fields:['name','code']},
  {ids:['copyRoster'],label:'Sao chép nhân viên',fields:['name','code']},
  {ids:['importRows'],label:'Nhập nhân sự',fields:['name','code']},
  {ids:['pickList'],label:'Chọn người giao việc',fields:['name','code']},
  {ids:['otPeople'],label:'Chọn người tăng ca',fields:['name','code']},
  {ids:['rankList'],label:'Cấp bậc',fields:['name']},
  {ids:['teamOptions'],label:'Danh sách đội',fields:['name']},
  {ids:['reconcileRows'],label:'Đối chiếu công',fields:['date','hours']}
 ]
 const labels={name:['Tên A–Z','Tên Z–A'],code:['Mã A–Z','Mã Z–A'],rank:['Cấp bậc A–Z','Cấp bậc Z–A'],
  date:['Cũ trước','Mới trước'],hours:['Số giờ tăng dần','Số giờ giảm dần'],
  time:['Giờ sớm trước','Giờ muộn trước'],amount:['Số tiền tăng dần','Số tiền giảm dần']}
 const alpha=new Intl.Collator('vi',{numeric:true,sensitivity:'base'})
 for(const definition of definitions){
  const {ids,containers,anchor,label:section,fields,group,inside}=definition
  const lists=(ids?ids.map($):containers.map(selector=>document.querySelector(selector))).filter(Boolean)
  if(!lists.length)continue
  const controls=element('details','','listTools'),content=element('div','','listToolFields')
  controls.append(element('summary','Sắp xếp / Lọc'))
  controls.setAttribute('aria-label','Sắp xếp và lọc '+section)
  const sort=document.createElement('select'),filter=document.createElement('select'),search=document.createElement('input')
  sort.setAttribute('aria-label','Sắp xếp '+section)
  sort.append(new Option('Thứ tự mặc định',''))
  for(const field of fields)labels[field].forEach((label,i)=>sort.append(new Option(label,field+':'+(i?-1:1))))
  filter.setAttribute('aria-label','Trạng thái '+section)
  search.type='search';search.placeholder='Lọc nội dung';search.setAttribute('aria-label','Lọc '+section)
  const clear=action('Đặt lại',()=>{sort.value=filter.value=search.value='';apply(true)},'secondary')
  const count=element('span','','listToolCount')
  count.setAttribute('role','status')
  const countLine=element('div','','split')
  countLine.append(count,clear)
  content.append(sort,filter,search,countLine)
  controls.append(content)
  const position=anchor?$(anchor):lists[0].closest('table')?.parentElement||lists[0]
  function apply(notify=false){
   if(inside&&!controls.isConnected)position.prepend(controls)
   const all=lists.flatMap(list=>[...list.children].filter(row=>listMetadata.has(row)))
   controls.hidden=!all.length||lists.every(list=>list.hidden)
   const states=[...new Set(all.map(row=>listMetadata.get(row).state).filter(Boolean))].sort(alpha.compare)
   const saved=filter.value
   if(saved&&!states.includes(saved))states.push(saved)
   filter.replaceChildren(new Option('Mọi trạng thái',''),...states.map(state=>new Option(state,state)))
   filter.value=saved
   filter.hidden=!states.length
   const tokens=normalizedText(search.value).split(' ')
   const [field,dir]=sort.value.split(':')
   const normalize=value=>normalizedText(String(value??''))
   let matched=0
   for(const list of lists){
    const before=[...list.children].filter(row=>listMetadata.has(row))
    const pairs=before.map(row=>({row,info:listMetadata.get(row)}))
    for(const {row,info} of pairs){
     const text=normalize([row.textContent,info.name,info.code,info.rank,info.date,info.state].join(' '))
     const matches=(!filter.value||filter.value===info.state)&&tokens.every(token=>text.includes(token))
     row.toggleAttribute('data-list-filtered',!matches)
     if(matches)matched++
    }
    const ordered=pairs.sort((a,b)=>{
     const first=group?(a.info.group||0)-(b.info.group||0):0
     const x=a.info[field],y=b.info[field]
     const comparison=field?Number(dir)*(typeof x==='number'&&typeof y==='number'?x-y:alpha.compare(x??'',y??'')):0
     return first||comparison||a.info.sequence-b.info.sequence
    }).map(item=>item.row)
    for(let i=0;i<ordered.length;i++){
     if(before[i]===ordered[i])continue
     const index=before.indexOf(ordered[i],i)
     list.insertBefore(ordered[i],before[i])
     before.splice(index,1);before.splice(i,0,ordered[i])
    }
    if(notify||filter.value||search.value)list.dispatchEvent(new Event('listfilter'))
   }
   count.textContent=matched+'/'+all.length+' mục'
   controls.dataset.filtered=String(Boolean(search.value||filter.value))
  }
  if(inside)position.prepend(controls)
  else position.before(controls)
  const observer=new MutationObserver(()=>apply())
  for(const list of lists)observer.observe(list,{childList:true,attributes:true,attributeFilter:['hidden']})
  for(const list of lists)list.addEventListener('listmetadata',()=>apply())
  sort.onchange=filter.onchange=search.oninput=()=>apply(true)
  apply()
 }
})
