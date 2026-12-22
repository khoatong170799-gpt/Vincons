const {chromium}=require('playwright')
const assert=require('node:assert/strict')

;(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto('http://127.0.0.1:3000')
  const press=time=>page.evaluate(time=>window.VinconsBack.press(time),time)
  const current=()=>page.evaluate(()=>({tab,daily}))
  assert.equal(await press(1000),'handled')
  assert.equal(await press(1800),'handled')
  assert.equal(await press(2000),'exit')

  await page.click('nav #crew')
  await page.click('nav #staff')
  assert.equal(await press(3000),'handled')
  assert.deepEqual(await current(),{tab:'crew',daily:false})
  assert.equal(await press(3200),'handled')
  assert.deepEqual(await current(),{tab:'home',daily:false})

  await page.click('#homeAttendance')
  assert.deepEqual(await current(),{tab:'crew',daily:true})
  await press(4000)
  assert.deepEqual(await current(),{tab:'crew',daily:false})
  await press(4200)
  assert.deepEqual(await current(),{tab:'home',daily:false})
  assert.equal(await press(4300),'handled')
  assert.equal(await press(4500),'exit')

  await page.evaluate(()=>{
   $('info').showModal()
   $('manageTeams').showModal()
  })
  await press(6000)
  assert(await page.isVisible('#info'))
  assert(!await page.isVisible('#manageTeams'))
  await press(6200)
  assert(!await page.isVisible('#info'))

  await page.evaluate(()=>{
   $('info').showModal()
   $('info').oncancel=event=>event.preventDefault()
  })
  await press(8000)
  await press(8200)
  assert(await page.isVisible('#info'))
  await page.evaluate(()=>$('info').close())

  await page.click('nav #crew')
  assert.equal(await press(9000),'handled')
  assert.deepEqual(await current(),{tab:'home',daily:false})
  assert.equal(await press(9200),'handled')
  assert.equal(await press(9300),'handled')
  assert.equal(await press(9500),'exit')

  await page.click('#homeAttendance')
  await page.click('nav #staff')
  await press(11000)
  assert.deepEqual(await current(),{tab:'crew',daily:true})
  assert.deepEqual(errors,[])
  console.log('PASS Android Back routing')
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
