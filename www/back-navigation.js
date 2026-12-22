;(()=>{
 const doublePressMs=650
 const history=[]
 const dialogs=[]
 let lastPress=null,returning=false

 function updateDialogs(records){
  for(const {target} of records){
   if(target.tagName!=='DIALOG')continue
   const i=dialogs.indexOf(target)
   if(i!==-1)dialogs.splice(i,1)
   if(target.open)dialogs.push(target)
  }
 }
 const observer=new MutationObserver(updateDialogs)
 observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']})
 function topDialog(){
  updateDialogs(observer.takeRecords())
  return dialogs.findLast(dialog=>dialog.open&&dialog.isConnected)
 }

 function closeDialog(dialog){
  if(dialog.requestClose)dialog.requestClose()
  else if(dialog.dispatchEvent(new Event('cancel',{cancelable:true})))dialog.close()
  return !dialog.open
 }

 function rememberTab(next){
  if(returning)return
  lastPress=null
  if(next==='home'){
   history.length=0
   return
  }
  history.push({
   tab,profile:profileId,month,
   day:daily?workDateInput.value:null,
   fund:tab==='fund'?roundId:undefined
  })
 }

 function goHome(){
  history.length=0
  if(tab!=='home')showTab('home')
 }

 function previousView(){
  if(tab==='crew'&&daily)$('returnCalendar').click()
  else if(tab==='staff'&&profileId)showTab('staff')
  else if(tab==='fund'&&roundId!==undefined)selectFund(undefined)
  else{
   const view=history.pop()
   if(!view){goHome();return}
   const id=view.profile&&members().some(p=>p.id===view.profile)?view.profile:null
   showTab(view.tab,id)
   if(view.tab==='crew'&&view.day)setDay(view.day)
   else if(view.tab==='fund'&&rounds.some(round=>round.id===view.fund))selectFund(view.fund)
   else if((view.tab==='crew'||view.tab==='mine'||id)&&month!==view.month){
    month=view.month
    render()
   }
  }
 }

 function press(time=performance.now()){
  const dialog=topDialog()
  const atHome=tab==='home'&&!dialog
  const double=lastPress&&time-lastPress.time>=0&&time-lastPress.time<=doublePressMs
  returning=true
  try{
   if(double){
    const exit=lastPress.atHome&&atHome
    lastPress=null
    if(exit)return 'exit'
    // Treat a dialog that rejects Cancel as busy, even on a double press.
    for(let open=topDialog();open;open=topDialog())if(!closeDialog(open))return 'handled'
    goHome()
   }else{
    lastPress={time,atHome}
    if(dialog){
     if(!closeDialog(dialog))lastPress=null
    }else if(!atHome)previousView()
   }
   return 'handled'
  }finally{returning=false}
 }

 window.VinconsBack={press,rememberTab}
})()
