const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
 const p=await b.newPage({viewport:{width:390,height:844}})
 const errors=[]
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 p.setDefaultTimeout(3000)
 await p.goto('http://127.0.0.1:3000')
 const click=sel=>p.click(sel)
 const warn=()=>p.isVisible('#meAlert .membershipWarning')
 assert(await warn())
 const me={name:'Trần Minh An',code:'NV001',phone:''}
 const team={...me,active:true,id:'a'}
 async function set(profile,person){
  await p.evaluate(([m,t])=>{localStorage.setItem(meKey,JSON.stringify(m));storeMembers([t]);render()},[profile,person])
 }
 await set(me,{...team,name:'TRAN  MINH AN',code:'nv001'})
 assert(!await warn())
 assert.equal(await p.innerText('#meDetail'),'NV001')
 await click('#meOpen')
 assert.equal(await p.innerText('#meMatch'),'')
 await p.fill('#meCode','')
 assert(await p.isVisible('#meMatch .membershipWarning'))
 await click('#meCancel')
 for(const changes of [{active:false},{code:''},{name:''},{code:'NV002'},{name:'Lê Bình'}]){
  await set(me,{...team,...changes})
  assert(await warn(),JSON.stringify(changes))
 }
 await set({...me,code:''},team)
 assert(await warn())
 await set(me,{...team,code:''})
 await p.emulateMedia({colorScheme:'dark'})
 await p.screenshot({path:'Canh-bao-1.12.png'})
 await set(me,team)
 assert(!await warn())
 assert.equal(await p.innerText('#quick'),'Điểm danh')
 await p.screenshot({path:'Ca-nhan-1.12.png'})
 for(const m of [2,3,0]){
  await click('#quick')
  assert.equal(await p.evaluate(()=>read(today)),null)
  assert(await p.isDisabled('#save'))
  assert(await p.isHidden('#options [data-mode="5"]'))
  if(m!==0){
   await click('#halfDay')
   assert(await p.isDisabled('#save'))
   assert(await p.isVisible('#slots'))
  }
  await click('#options [data-mode="'+m+'"]')
  assert(await p.isEnabled('#save'))
  if(m===3)await p.screenshot({path:'Diem-danh-1.12.png'})
  await click('#save')
  assert.deepEqual(await p.evaluate(()=>{const r=read(today);return [r.mode,r.a,r.b,duration(r)]}),[m,...({0:['07:00','17:30',480],2:['07:00','11:00',240],3:['13:30','17:30',240]})[m]])
  assert.equal(await p.evaluate(()=>read(today,'a')),null)
  await click('#quick')
  assert(await p.isVisible('#options [data-mode="5"]'))
  await p.press('#save','Escape')
  await p.evaluate(()=>{localStorage.removeItem(storageKey(today));render()})
 }
 await click('#quick');await click('#halfDay');await p.keyboard.press('Escape')
 assert.equal(await p.evaluate(()=>read(today)),null)
 await click('#edit')
 assert(await p.isVisible('#options [data-mode="5"]'))
 assert.deepEqual(errors,[])
 console.log('PASS')
 }finally{await b.close()}
})()
