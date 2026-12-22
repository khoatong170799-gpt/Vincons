const {chromium}=require('playwright')
const assert=require('node:assert/strict')

;(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
  const page=await browser.newPage({viewport:{width:320,height:820}})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto('http://127.0.0.1:3000')
  await page.evaluate(()=>{
   storeMembers(Array.from({length:12},(_,i)=>({id:'motion'+i,name:'Nhân viên '+i,active:true})))
   for(const person of members()){
    localStorage.setItem(storageKey(today,person.id),JSON.stringify({mode:0,pending:true,a:'07:00',b:''}))
   }
   render()
  })

  const rows=page.locator('#homeWorkers > div')
  assert.equal(await rows.count(),12)
  assert.deepEqual(await rows.evaluateAll(items=>items.slice(0,7).map(item=>getComputedStyle(item).animationName)),[
   'vcRow','vcRow','vcRow','vcRow','vcRow','vcRow','none'
  ])
  assert.equal(await rows.nth(5).evaluate(row=>getComputedStyle(row).animationDelay),'0.1s')
  assert.equal(await page.locator('#homeAttendance').evaluate(button=>getComputedStyle(button).transitionDuration),'0.15s, 0.15s')

  for(const id of ['crew','staff','jobs','fund','contacts','home']){
   await page.click('nav #'+id)
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  await page.click('#homeStatusToggle')
  assert(!await page.isVisible('#homeWorkers'))
  await page.click('#homeStatusToggle')
  assert(await page.isVisible('#homeWorkers'))

  const closeState=await page.evaluate(()=>{
   const dlg=$('roll'),button=$('rollQuick')
   button.click()
   const entered=getComputedStyle(dlg).transitionDuration.includes('0.24s')
   dlg.getBoundingClientRect()
   dlg.close()
   const style=getComputedStyle(dlg)
   return [entered,dlg.open,style.pointerEvents,style.transitionDuration.includes('0.2s')]
  })
  assert.deepEqual(closeState,[true,false,'none',true])
  await page.click('#rollQuick')
  assert(await page.isVisible('#roll[open]'))
  await page.click('#rollClose')

  await page.emulateMedia({reducedMotion:'reduce'})
  assert.equal(await rows.first().evaluate(row=>getComputedStyle(row).animationName),'none')
  assert.equal(await page.locator('.sceneHome').evaluate(hero=>getComputedStyle(hero,'::before').animationName),'none')
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.evaluate(()=>document.documentElement.dataset.motion='off')
  await page.click('#rollQuick')
  assert.equal(await page.locator('#roll').evaluate(dlg=>getComputedStyle(dlg).transitionDuration),'0s')
  await page.click('#rollClose')
  assert.equal(await rows.first().evaluate(row=>getComputedStyle(row).animationName),'none')
  assert.deepEqual(errors,[])
  console.log('PASS motion, quick clicks, narrow tabs and reduced motion')
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
