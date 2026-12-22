const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
 const p=await b.newPage({viewport:{width:390,height:844}})
 const errors=[]
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 p.setDefaultTimeout(3000)
 await p.goto('http://127.0.0.1:3000')
 await p.evaluate(()=>storeMembers(['Trần Minh An','Nguyễn Văn Bình','Lê Quang Nam','Phan Hoàng Duy','Mai Lan'].map((name,i)=>({id:'p'+i,name,active:i<4,rank:i===3?'':'Thợ bậc 2',code:i===3?'':'NV00'+i,salary:i===1?'':'18000000',basis:'Tháng',phone:i===1?'':'0900000000'}))))
 const click=s=>p.click(s)
 assert.deepEqual(await p.evaluate(()=>['liệt Nam. . Ñ','iệt Nam. . Ñ','Việt Nam','VietNam','Nhật Bản'].map(cardNationality)),['Việt Nam','Việt Nam','Việt Nam','Việt Nam','Nhật Bản'])
 assert.equal(await p.evaluate(()=>cardName('TRẦN MINHAN','Trần Minh An')),'TRẦN MINH AN')
 assert.equal(await p.evaluate(()=>cardBirthValid('0999-07-17')),false)
 await click('#staff')
 await click('#activeList .person');await click('#activeList .editStaff:visible')
 assert(await p.isHidden('#idView'))
 await click('#idOpen');await click('#idPhotos')
 const sample=await p.evaluate(()=>{
  function pic(lines){
   const canvas=document.createElement('canvas');canvas.width=1240;canvas.height=780
   const ctx=canvas.getContext('2d')
   ctx.fillStyle='white';ctx.fillRect(0,0,1240,780)
   for(const [text,x,y,size=36,color='black'] of lines){
    ctx.font=size+'px Arial';ctx.fillStyle=color;ctx.fillText(text,x,y)
   }
   return canvas.toDataURL().split(',')[1]
  }
  return [pic([['000123456789',395,405,48],['TRẦN MINH AN',395,515,48],['01/01/2000',395,615],['Nam',1072,568],['Việt Nam',645,651]]),
   pic([['Tổ 1, Khu phố 2',433,70],['Phường A, Thành phố B',85,120],['Thành phố B',85,227],['10/04/2025',428,316],['01/01/2040',405,390],['BỘ CÔNG AN',365,427,26,'#243781']])]
 })
 for(const [i,side] of ['front','back'].entries())await p.setInputFiles('#'+side+'File',{name:side+'.png',mimeType:'image/png',buffer:Buffer.from(sample[i],'base64')})
 await p.waitForFunction(()=>!document.querySelector('#idApply').disabled,null,{timeout:60000})
 console.log(await p.innerText('#idProgress'),await p.evaluate(()=>Object.fromEntries(new FormData(document.querySelector('#identityForm')))))
 assert.equal(await p.inputValue('#identity [name=number]'),'000123456789')
 assert.equal(await p.evaluate(()=>Object.values(Object.fromEntries(new FormData(document.querySelector('#identityForm')))).filter(Boolean).length),10)
 assert.equal(await p.inputValue('#identity [name=nationality]'),'Việt Nam')
 await p.fill('#identity [name=number]','000123456789')
 await click('#idApply');await click('#memberForm .primary')
 await p.reload();await click('#staff');await click('#activeList .person');await click('#activeList .editStaff:visible')
 await p.click('#member button[onclick]')
 await p.emulateMedia({colorScheme:'dark'})
 await click('#activeList .editStaff:visible')
 await p.screenshot({path:'Sua-ho-so-1.11.1.png'})
 await click('#idView')
 assert.equal(await p.locator('#idData dd').count(),10)
 assert((await p.innerText('#idData')).includes('Việt Nam'))
 assert((await p.innerText('#idData')).includes('01/01/2000'))
 assert.equal(await p.locator('#idSummary input').count(),0)
 await p.screenshot({path:'Xem-CCCD-1.11.1.png'})
 await click('#idViewEdit');await click('#idManual')
 assert.equal(await p.inputValue('#identity [name=number]'),'000123456789')
 await p.fill('#identity [name=residence]','Địa chỉ mẫu')
 await click('#idApply');await click('#memberForm .primary')
 assert.equal(await p.evaluate(()=>members()[0].identity.residence),'Địa chỉ mẫu')
 await p.evaluate(()=>{
  const rows=members()
  Object.assign(rows[0].identity,{nationality:'liệt Nam. . Ñ',fullName:'TRẦN MINHAN',birth:'0999-07-17'})
  storeMembers(rows)
 })
 await click('#activeList .editStaff:visible')
 await click('#idOpen')
 assert((await p.innerText('#idWarning')).includes('ngày sinh'))
 await click('#idSuggest')
 assert.equal(await p.inputValue('#identity [name=nationality]'),'Việt Nam')
 assert.equal(await p.inputValue('#identity [name=fullName]'),'TRẦN MINH AN')
 await click('#idCancel');await click('#member button[onclick]')
 assert.equal(await p.evaluate(()=>members()[0].identity.birth),'0999-07-17')
 await click('#add');assert(await p.isHidden('#idView'));await click('#idOpen');await click('#idManual')
 assert.equal(await p.inputValue('#identity [name=number]'),'')
 await p.fill('#identity [name=number]','000123456789')
 await click('#idApply');await p.fill('#memberName','Test')
 let blocked=false
 p.once('dialog',async d=>{blocked=d.message().includes('đã có');await d.accept()})
 await click('#memberForm .primary');assert(blocked)
 assert.deepEqual(errors,[]);console.log('PASS')
 }finally{await b.close()}
})()
