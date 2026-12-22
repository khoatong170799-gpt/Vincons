const teamCatalogKey='vincons.teams.v1'
const selectedTeamKey='vincons.activeTeam.v1'
const firstTeam='default'
const initialTeam={id:firstTeam,name:'Đội 1'}
function teams(){
 try{
  const saved=JSON.parse(localStorage.getItem(teamCatalogKey)||'null')
  if(validTeams(saved))return saved
 }catch{}
 return [initialTeam]
}
function validTeams(items){
 return Array.isArray(items)&&items.length>0&&items[0]?.id===firstTeam&&
  items.every(team=>team&&/^(?:default|[a-f0-9-]{36})$/.test(team.id)&&
   typeof team.name==='string'&&!!team.name.trim()&&team.name.length<=48)&&
  new Set(items.map(team=>team.id)).size===items.length
}
// The original team keeps its unprefixed keys and database names.
const activeTeam=teams().find(team=>team.id===localStorage.getItem(selectedTeamKey))?.id||firstTeam
const teamKey=(key,id=activeTeam)=>id===firstTeam?key:'vincons.team.'+id+'.'+key
const currentTeamName=()=>teams().find(team=>team.id===activeTeam)?.name||initialTeam.name

function reloadApp(){
 if(typeof window.VinconsFiles?.reloadApp==='function')window.VinconsFiles.reloadApp()
 else location.reload()
}

document.addEventListener('DOMContentLoaded',()=>{
 const dialog=$('manageTeams'),editor=$('teamEditor'),input=$('teamNameInput')
 const status=$('teamManageStatus')
 let editing
 function draw(){
  $('currentTeamName').textContent=currentTeamName()
  $('teamOptions').replaceChildren(...teams().map(team=>{
   const row=element('div','','split teamOption')
   const select=action(team.name,()=>activate(team.id),'teamPick')
   const rename=action('Đổi tên',()=>edit(team),'secondary')
   rename.setAttribute('aria-label','Đổi tên '+team.name)
   const actions=element('div','','row teamOptionActions')
   if(team.id===activeTeam){
    select.setAttribute('aria-current','true')
    select.append(element('small','Đang chọn'))
   }else{
    const choose=action('Chọn',()=>activate(team.id),'secondary selectTeam')
    choose.setAttribute('aria-label','Chọn '+team.name)
    actions.append(choose)
   }
   actions.append(rename)
   row.append(select,actions)
   return listItem(row,{name:team.name,state:team.id===activeTeam?'Đang chọn':'Đội khác'})
  }))
 }
 function activate(id){
  if(id===activeTeam){dialog.close();return}
  try{
   localStorage.setItem(selectedTeamKey,id)
   // Reload team-specific reports and restore any saved attendance selections for the new team.
   try{
    sessionStorage.setItem('vincons.switchTab',['home','crew','staff','fund','contacts'].includes(tab)?tab:'crew')
   }catch{}
   status.textContent='Đang chuyển đội…'
   reloadApp()
  }catch{status.textContent='Không chuyển được đội. Kiểm tra dung lượng máy.'}
 }
 function edit(team){
  editing=team
  editor.hidden=false
  input.value=team?.name||''
  $('teamSave').textContent=team?'Lưu tên':'Tạo đội'
  status.textContent=''
  input.focus()
 }
 editor.onsubmit=e=>{
  e.preventDefault()
  const name=input.value.trim().replace(/\s+/g,' ')
  if(!name){input.focus();return}
  const items=teams()
  if(items.some(team=>team.id!==editing?.id&&normalizedText(team.name)===normalizedText(name))){
   status.textContent='Tên đội này đã được dùng.'
   return
  }
  const updated={id:editing?.id||crypto.randomUUID(),name}
  try{
   localStorage.setItem(teamCatalogKey,JSON.stringify(editing?
    items.map(team=>team.id===editing.id?updated:team):[...items,updated]))
  }catch{status.textContent='Không lưu được đội. Kiểm tra dung lượng máy.';return}
  editor.hidden=true
  if(editing?.id===activeTeam)render()
  draw()
  status.textContent=editing?'Đã đổi tên đội.':'Đã tạo đội. Chạm tên đội để chuyển sang.'
 }
 $('addTeam').onclick=()=>edit()
 $('closeTeams').onclick=()=>dialog.close()
 $('cancelTeamEdit').onclick=()=>{editor.hidden=true;status.textContent='';$('addTeam').focus()}
 $('teamSwitcher').onclick=()=>{editor.hidden=true;status.textContent='';draw();dialog.showModal()}
 draw()
 const tabToOpen=sessionStorage.getItem('vincons.switchTab')
 sessionStorage.removeItem('vincons.switchTab')
 if(['home','crew','staff','fund','contacts'].includes(tabToOpen))showTab(tabToOpen)
})
