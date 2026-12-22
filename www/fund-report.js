function drawFundReport(round){
 const canvas=document.createElement('canvas')
 const ctx=canvas.getContext('2d')
 const width=900, padding=48, lineHeight=38
 const lines=[]
 const roster=new Map(fundRoster().map(person=>[fundPersonKey(person),person.name]))
 const teamsById=new Map(teams().map(team=>[team.id,team.name]))
 const people=paymentOrder(round)
 const unpaid=people.filter(person=>!person.paid).length

 function text(value,{size=24,bold=false,color='#233053',advance=lineHeight}={}){
  const font=(bold?'700 ':'')+size+'px Arial, sans-serif'
  ctx.font=font
  let line=''
  // Wrap long names and descriptions without clipping the PNG.
  for(const word of String(value).split(/\s+/)){
   const next=line?line+' '+word:word
   if(ctx.measureText(next).width>width-2*padding&&line){
    lines.push({line,font,color,advance});line=word
   }else line=next
  }
  lines.push({line,font,color,advance})
 }
 const heading={size:27,bold:true,color:'#293d77',advance:47}
 text('VINCONS   /   '+currentTeamName(),{...heading,size:20})
 text(roundName(round),{...heading,size:36,advance:54})
 text([isCommon(round)?'Quỹ chung':'Quỹ riêng',round.collectionDate?formatDay(round.collectionDate):'Chưa chọn ngày'].join(' · '))
 text('Mức đóng '+money(round.rate)+' / người')
 text('Đã đóng '+(people.length-unpaid)+'/'+people.length+' · Chưa đóng '+unpaid+' người',{bold:true,advance:50})
 if(isCommon(round))text('Dư từ các đợt trước   '+money(openingBalance(round)))
 text('Thu trong đợt   '+money(received(round)))
 text('Chi trong đợt   '+money(spent(round)))
 text('Số dư cuối đợt   '+money(closingBalance(round)),{bold:true,advance:56})
 for(const paid of [false,true]){
  const group=people.filter(person=>!!person.paid===paid)
  text((paid?'Đã đóng':'Chưa đóng')+' · '+group.length,heading)
  if(!group.length)text('—')
  for(const person of group){
   const name=roster.get(fundPersonKey(person))||String(person.name||'').split(' · ')[0]
   text('• '+fundMemberLabel(person,{name},teamsById))
  }
  if(paid&&round.retained)text('Khoản đóng ẩn danh   '+money(round.retained))
  text('',{advance:14})
 }
 if(round.keptPayments?.length){
  text('Khoản đóng giữ lại',heading)
  for(const p of round.keptPayments)text('• '+p.name+' · '+money(p.amount))
 }
 if(round.bills.length){
  text('Khoản chi',heading)
  for(const bill of round.bills)text('• '+bill.title+' · '+money(bill.amount))
 }
 canvas.width=width
 canvas.height=padding*2+lines.reduce((sum,line)=>sum+line.advance,0)
 if(canvas.height>32767)throw Error('Quỹ có quá nhiều dòng để xuất một ảnh.')
 ctx.fillStyle='#ffffff'
 ctx.fillRect(0,0,width,canvas.height)
 ctx.fillStyle='#293d77'
 ctx.fillRect(0,0,width,12)
 ctx.textBaseline='top'
 let y=padding
 for(const {line,font,color,advance} of lines){
  ctx.font=font;ctx.fillStyle=color
  ctx.fillText(line,padding,y,width-2*padding)
  y+=advance
 }
 return canvas
}
$('fundPNG').onclick=async()=>{
 const round=currentRound()
 if(!round)return
 $('fundPNG').disabled=true
 try{
  const canvas=drawFundReport(round)
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
  if(!blob)throw Error('Không tạo được ảnh PNG.')
  await saveFile(blob,'VINCONS-Quy-'+round.id+'-'+today+'.png')
  toast('Đã xuất ảnh '+roundName(round))
 }catch(error){alert(error.message||'Không xuất được ảnh quỹ.')}
 finally{$('fundPNG').disabled=false}
}
