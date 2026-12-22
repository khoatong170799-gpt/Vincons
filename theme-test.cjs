const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
 const p=await b.newPage({viewport:{width:390,height:844}})
 const errors=[]
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 p.setDefaultTimeout(3000)
 await p.goto('http://127.0.0.1:3000')
  assert.equal(await p.getAttribute('html','data-theme'),'dark')
 await p.emulateMedia({colorScheme:'dark'})
 await p.waitForSelector('#brand .nightLogo')
 for(const mode of ['dark','light']){
  await p.click('nav #home')
  await p.screenshot({path:mode+'.png'})
  for(const button of await p.$$('nav button')){
   await button.click()
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  await p.click('#themeSwitch')
  await p.reload()
  assert.notEqual(await p.getAttribute('html','data-theme'),mode)
 }
 await p.click('#brand',{clickCount:5})
 assert(await p.evaluate(()=>tab==='album'))
 assert.deepEqual(errors,[])
 console.log('PASS')
 }finally{await b.close()}
})()
