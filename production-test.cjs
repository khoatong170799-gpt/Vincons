const {chromium}=require('playwright')
const assert=require('node:assert/strict')

;(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
  const page=await browser.newPage({viewport:{width:320,height:800},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto('http://127.0.0.1:3000')
  await page.click('#homeProductionShortcut')
  assert(await page.isVisible('#productionEmpty'))
  for(const [name,unit,rate] of [['Giàn giáo','m²','14.000'],['Bao che','m²','3.000'],['Dầm I','cây','140000']]){
   await page.click('#productionAdd')
   await page.fill('#productionName',name)
   await page.fill('#productionUnit',unit)
   await page.fill('#productionRate',rate)
   await page.click('#productionForm .primary')
  }
  const quantity=name=>page.getByRole('textbox',{name:new RegExp('^Số lượng '+name)})
  await quantity('Giàn giáo').fill('12,5')
  await quantity('Bao che').fill('3.25')
  await quantity('Dầm I').fill('2')
  assert.equal(await page.innerText('#productionTotal'),'464.750 đ')
  await page.getByRole('button',{name:'Sửa Bao che',exact:true}).click()
  await page.fill('#productionRate','4.000')
  await page.click('#productionForm .primary')
  assert.equal(await page.innerText('#productionTotal'),'468.000 đ')
  assert(await page.locator('#production').evaluate(dialog=>dialog.scrollWidth<=dialog.clientWidth))

  await page.reload()
  await page.click('#homeProductionShortcut')
  assert.equal(await quantity('Giàn giáo').inputValue(),'12,5')
  assert.equal(await page.innerText('#productionTotal'),'468.000 đ')
  await quantity('Dầm I').fill('abc')
  assert.equal(await quantity('Dầm I').getAttribute('aria-invalid'),'true')
  await quantity('Dầm I').press('Tab')
  assert.equal(await quantity('Dầm I').inputValue(),'2')

  const backup=await page.evaluate(async()=>{
   window.saveFile=async blob=>{window.capturedProductionBackup=await blob.text()}
   await exportBook()
   return window.capturedProductionBackup
  })
  assert(JSON.parse(backup).records.some(([key])=>key==='team.production.v1'))
  const restored=await browser.newPage()
  restored.once('dialog',dialog=>dialog.accept())
  await restored.goto('http://127.0.0.1:3000')
  await restored.evaluate(text=>importBook(new File([text],'backup.json')),backup)
  await restored.click('#homeProductionShortcut')
  assert.equal(await restored.innerText('#productionTotal'),'468.000 đ')

  await page.click('#productionClose')
  await page.evaluate(()=>{
   const id=crypto.randomUUID()
   localStorage.setItem(teamCatalogKey,JSON.stringify([initialTeam,{id,name:'Đội Hai'}]))
   localStorage.setItem(selectedTeamKey,id)
  })
  await page.reload()
  await page.click('#homeProductionShortcut')
  assert.equal(await page.innerText('#productionTeam'),'Đội Hai')
  assert(await page.isVisible('#productionEmpty'))
  assert.deepEqual(errors,[])
  console.log('PASS production rates, decimals, editing, restore and team isolation')
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
