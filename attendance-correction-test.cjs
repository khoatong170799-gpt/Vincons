const {chromium}=require('playwright'),assert=require('node:assert/strict')

;(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.setDefaultTimeout(12000)
  await page.goto('http://127.0.0.1:3000')
  const otherTeam='8b3fce3f-bb85-41a9-af7a-820054e1aca0'
  const people=[
   {id:'an',name:'Đặng An',code:'NV01',active:true},
   {id:'binh',name:'Lê Bình',code:'NV02',active:true},
   {id:'quynh',name:'Hồ Quỳnh',code:'NV03',active:true},
   {id:'dung',name:'Đỗ Dũng',code:'NV04',active:true}
  ]
  await page.evaluate(({people,otherTeam})=>{
   storeMembers([...people,...Array.from({length:16},(_,i)=>({id:'extra'+i,name:'Nhân viên '+(i+5),active:true}))])
   localStorage.setItem(teamCatalogKey,JSON.stringify([initialTeam,{id:otherTeam,name:'Đội 2'}]))
   localStorage.setItem(storageKey(today,'quynh'),JSON.stringify({
    mode:0,a:'07:00',b:'17:30',quickAttendance:true,rank:'Thợ bậc 3',note:'Ghi chú mẫu'
   }))
   localStorage.setItem(storageKey(today,'dung'),JSON.stringify({
    mode:0,a:'07:00',b:'',pending:true,note:'Giữ ghi chú'
   }))
   render()
  },{people,otherTeam})

  const click=selector=>page.click(selector)
  const row=name=>page.locator('#rollList label').filter({hasText:name}).locator('input')
  const editButton=name=>page.getByRole('button',{name:new RegExp('^Sửa điểm danh cho '+name)})
  const plan=time=>page.getByRole('button',{name:time+' Check-in',exact:true}).click()
  const entry=id=>page.evaluate(id=>manualEntry(today,id),id)

  await click('#rollQuick')
  const visibleRows=await page.locator('#rollList label').evaluateAll(rows=>{
   const bottom=document.getElementById('rollList').getBoundingClientRect().bottom
   return rows.filter(row=>row.getBoundingClientRect().bottom<=bottom).length
  })
  assert(visibleRows>=12)
  await page.fill('#rollSearch','dang nv01')
  assert.equal(await page.locator('#rollList label:visible').count(),1)
  await row('Đặng An').check()
  assert.match(await page.innerText('#rollDraftNote'),/Đã lưu tạm/)
  await page.fill('#rollSearch','')
  await click('#rollRecorded')
  assert.equal(await editButton('Đặng An').count(),0)
  await click('#rollPick')
  assert(await row('Đặng An').isChecked())
  await click('#rollClose')
  await click('#dock [data-page="staff"]')
  await click('#rollQuick')
  assert(await row('Đặng An').isChecked())
  assert.equal(await entry('an'),null)

  await plan('13:30')
  assert(!(await row('Đặng An').isChecked()))
  await row('Lê Bình').check()
  await page.reload()
  await click('#rollQuick')
  assert(await row('Lê Bình').isChecked())
  const date=await page.inputValue('#rollDate')
  await page.fill('#rollDate',await page.evaluate(()=>offset(today,-1)))
  assert(!(await row('Lê Bình').isChecked()))
  await page.fill('#rollDate',date)
  assert(await row('Lê Bình').isChecked())

  await page.evaluate(otherTeam=>localStorage.setItem(selectedTeamKey,otherTeam),otherTeam)
  await page.reload()
  await page.evaluate(people=>{storeMembers(people);render()},people)
  await click('#rollQuick')
  assert(!(await row('Đặng An').isChecked()))
  assert(!(await row('Lê Bình').isChecked()))
  await page.evaluate(()=>localStorage.removeItem(selectedTeamKey))
  await page.reload()
  await click('#rollQuick')
  assert(await row('Lê Bình').isChecked())
  await plan('07:00')
  assert(await row('Đặng An').isChecked())
  await page.fill('#rollSearch','Lê Bình')
  assert.match(await page.innerText('#rollDraftNote'),/1 ngoài bộ lọc/)
  await click('#rollSave')
  assert.equal((await entry('an')).a,'07:00')
  await page.fill('#rollSearch','')
  await plan('13:30')
  assert(await row('Lê Bình').isChecked())
  await click('#rollRecorded')

  await editButton('Hồ Quỳnh').click()
  await page.fill('#rollCorrectionIn','07:10')
  await click('#rollCorrectionForm .primary')
  assert.equal((await entry('quynh')).a,'07:10')
  await editButton('Hồ Quỳnh').click()
  await click('#rollRemoveIn')
  await click('#rollRemoveCancel')
  assert.equal((await entry('quynh')).a,'07:10')
  await click('#rollRemoveIn')
  await click('#rollRemoveSave')
  assert.deepEqual(await page.evaluate(()=>{
   const record=read(today,'quynh')
   return [record.a,record.b,record.rank,record.note,duration(record)]
  }),['','17:30','Thợ bậc 3','Ghi chú mẫu',0])
  assert.match(await editButton('Hồ Quỳnh').innerText(),/Thiếu giờ vào/)

  await editButton('Đỗ Dũng').click()
  await click('#rollRemoveIn')
  await click('#rollRemoveSave')
  assert.deepEqual(await page.evaluate(()=>[
   read(today,'dung'),manualEntry(today,'dung').note,onDuty(today,'dung')
  ]),[null,'Giữ ghi chú',false])
  assert.equal(await editButton('Đỗ Dũng').count(),0)

  await click('#rollOptions > summary')
  await click('#rollDay')
  await page.locator('#roster .person').filter({hasText:'Đỗ Dũng'}).click()
  assert.equal(await page.inputValue('#note'),'Giữ ghi chú')
  await page.locator('#editor button[aria-label="Đóng"]').click()
  await page.locator('#roster .person').filter({hasText:'Hồ Quỳnh'}).click()
  assert(await page.isVisible('#rollCorrection[open]'))
  await page.fill('#rollCorrectionIn','07:00')
  await click('#rollCorrectionForm .primary')
  assert.equal(await page.evaluate(()=>duration(read(today,'quynh'))),480)
  assert.deepEqual(errors,[])
  console.log('PASS',visibleRows,'rows at 390×844')
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
