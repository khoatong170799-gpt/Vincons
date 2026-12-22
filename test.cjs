const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
const p=await b.newPage({viewport:{width:390,height:844}})
p.on('pageerror',console.log)
await p.clock.setFixedTime(new Date('2026-12-12T09:00:00'))
await p.goto('http://127.0.0.1:3000')
p.setDefaultTimeout(3200)
p.on('dialog',async d=>{console.log(d.message());await d.accept()})
const click=s=>p.click(s)
await click('#edit')
await click('[data-mode="5"]')
await click('#save')
assert.equal(await p.innerText('#summary div:last-child b'),'0h')
assert.equal(await p.locator('#days .annual').count(),1)
await click('#quick')
await click('[data-mode="0"]')
await click('#save')
await click('#staff')
for(const name of ['Nguyễn Văn An','Trần Thị Bình','Phan Minh','Lê Vũ']){
 await click('#add')
 await p.fill('#memberName',name)
 if(name==='Nguyễn Văn An'){
  await p.fill('#code','001')
  await p.selectOption('#rank','Thợ bậc 3')
  await p.fill('#salary','350000')
  await p.fill('#phone','0901234567')
 }
 await click('#memberForm .primary')
}
await click('#crew')
await click('#days .today')
assert.equal(await p.inputValue('#workDate'),'2026-12-12')
for(const [n,mode] of [[1,2],[2,1],[3,5]]){
 await click('#roster button:nth-child('+n+')')
 if(mode===2){
  await click('#halfDay')
  assert(await p.isDisabled('#save'))
  await p.screenshot({path:'/tmp/slots.png'})
 }
 await click('[data-mode="'+mode+'"]')

 await click('#save')
}
await click('#roster button:nth-child(4)')
await click('#save')
await p.screenshot({path:'/tmp/crew.png'})
await click('#returnCalendar')
assert(await p.isVisible('#days .today.full'))
await click('#staff')
await click('#activeList .person')
await click('#activeList .calendarLink:visible')
assert.equal(await p.innerText('#summary b'),'0,5')
await click('#rename')
assert.equal(await p.inputValue('#code'),'001')
await p.selectOption('#rank','Thợ bậc 2')
await click('#memberForm .primary')
await click('#leave')
await p.reload()
assert.equal(await p.innerText('#summary b'),'1')
await click('#crew')
await click('#days .today')
assert.equal(await p.inputValue('#workDate'),'2026-12-12')
assert.equal(await p.locator('#roster button').count(),3)
await p.evaluate(()=>{
 const people=members()
 for(let i=2;i<=11;i++){
  people.slice(1).forEach((p,j)=>{
   if(j===1&&i===10)return
   const mode=i%7===5?1:(i+j)%6===0?3:0
   const [,a,b]=shifts[mode]
   localStorage.setItem(storageKey('2026-12-'+pad(i),p.id),JSON.stringify({mode,a,b,note:''}))
  })
 }
})
for(const period of ['weekly','monthly']){
 await click('#export')
 await click('#'+period)
 const down=p.waitForEvent('download')
 await click('#download')
 await (await down).saveAs('/tmp/'+period+'.xlsx')
}
await click('#staff')
assert((await p.innerText('#pastList')).includes('Thợ bậc 2'))
await click('#pastList .person')
assert((await p.innerText('#pastList')).includes('0901.234.567'))
await click('#pastList .calendarLink')
await click('#leave')
assert.equal(await p.locator('#activeList .person').count(),4)
await p.setViewportSize({width:320,height:700})
for(const name of ['mine','crew','staff']){
 await click('#'+name)
 assert(await p.evaluate(()=>document.body.scrollWidth<=320))
}
console.log('PASS')
}finally{await b.close()}
})()
