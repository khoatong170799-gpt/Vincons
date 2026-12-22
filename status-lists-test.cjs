const assert=require('node:assert/strict')
const {chromium}=require('playwright')
;(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},colorScheme:'dark'})
 page.setDefaultTimeout(15000)
 const errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 await page.goto('http://127.0.0.1:3000')
 await page.evaluate(()=>{
  storeMembers([{id:'mai',name:'Mai Anh',code:'NV02',phone:'0901234567',active:true},
   {id:'an',name:'An Vi',code:'NV01',phone:'0912345678',active:true},{id:'lan',name:'Lan',active:true}])
  write(today,{mode:0,a:'07:00',b:'',pending:true},'mai')
  write(today,{mode:2,a:'07:00',b:'11:00',quickAttendance:true},'an')
  window.VinconsFiles={
   dialNumber(phone){window.dialed=phone},
   copyStaffText(text){window.copied=text;return true}
  }
 })
 await page.click('#crew')
 assert(await page.isVisible('#statusCounts'))
 assert(await page.isHidden('#workStatusBody'))
 await page.locator('#workStatus').screenshot({path:'Trang-thai-thu-gon-1.21.1.png'})
 await page.click('#workStatusToggle')
 assert(await page.isVisible('#workStatusBody'))
 assert.equal(await page.locator('#statusRows tr').count(),2)
 assert.match(await page.innerText('#statusRows'),/Mai Anh.*NV02.*Đang làm/s)
 assert.match(await page.innerText('#statusRows'),/An Vi.*NV01.*Đã check-out/s)
 assert.match(await page.innerText('#statusRows'),/11:00/)
 await page.locator('#workStatus').screenshot({path:'Trang-thai-mo-rong-1.21.1.png'})
 await page.locator('#workStatus .listTools summary').click()
 await page.getByLabel('Trạng thái Trạng thái làm việc',{exact:true}).selectOption('Đang làm')
 assert.equal(await page.locator('#statusRows tr:visible').count(),1)
 await page.click('#workStatusToggle')
 assert(await page.isHidden('#workStatusBody'))
 await page.click('#workStatusToggle')
 assert.equal(await page.locator('#statusRows tr:visible').count(),1)
 await page.click('#statusOpenDay')
 assert(await page.isHidden('#workStatus'))
 await page.evaluate(()=>{
  const day=workDateInput.value
  storeMembers([...members(),{id:'off',name:'Nghỉ không công mẫu',active:true},{id:'leave',name:'Phép năm mẫu',active:true}])
  write(day,{mode:1,a:'',b:''},'off')
  write(day,{mode:5,a:'',b:''},'leave')
 })
 assert.equal(await page.locator('#roster .person:visible').count(),5)
 await page.getByRole('switch',{name:'Hiện người chưa chấm hoặc nghỉ'}).uncheck()
 assert.equal(await page.locator('#roster .person:visible').count(),2)
 await page.click('#imgDay')
 assert.equal(await page.innerText('#imgCount'),'1 ngày · 1 ảnh PNG')
 assert.match(await page.innerText('#imgCaption'),/Công ngày/)
 assert.equal(await page.evaluate(()=>dailyImageData(workDateInput.value).roster.length),5)
 await page.click('#imgClose')
 await page.getByRole('switch',{name:'Hiện người chưa chấm hoặc nghỉ'}).check()
 assert.equal(await page.locator('#roster .person:visible').count(),5)
 const unmarked=page.locator('#roster .person').filter({hasText:'Lan'})
 assert.equal(await unmarked.locator('em').innerText(),'Nghỉ')
 assert.equal(await page.locator('#roster .person').filter({hasText:'Mai Anh'}).locator('em').innerText(),'Đang làm')
 assert.equal(await page.locator('#roster .person').filter({hasText:'An Vi'}).locator('em').innerText(),'½ sáng')
 await unmarked.click()
 assert(await page.isVisible('#editor'))
 await page.evaluate(()=>$('editor').close())
 assert.equal(await page.evaluate(()=>manualEntry(today,'lan')),null)

 await page.click('#staff')
 await page.locator('#people .listTools summary').click()
 await page.getByLabel('Sắp xếp Nhân sự',{exact:true}).selectOption('name:1')
 assert.match(await page.locator('#activeList .staffEntry').first().innerText(),/An Vi/)
 await page.getByLabel('Lọc Nhân sự',{exact:true}).fill('mai anh')
 assert.equal(await page.locator('#activeList .staffEntry:visible').count(),1)
 await page.evaluate(()=>storeMembers(members().filter(p=>!['off','leave'].includes(p.id))))
 await page.click('#contacts')
 await page.getByRole('button',{name:'Gọi Mai Anh',exact:true}).click()
 await page.getByRole('button',{name:'Sao chép số của Mai Anh',exact:true}).click()
 assert.deepEqual(await page.evaluate(()=>[window.dialed,window.copied]),['0901234567','0901234567'])
 await page.locator('#teamContacts').screenshot({path:'Lien-lac-1.21.png'})
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await page.click('#rollQuick')
 await page.getByRole('button',{name:'17:30 Check-out',exact:true}).click()
 assert.equal(await page.getAttribute('#rollOut','aria-pressed'),'true')
 await page.locator('#rollOptions > summary').click()
 await page.locator('#roll .listTools summary').click()
 await page.getByLabel('Lọc Điểm danh',{exact:true}).fill('An Vi')
 assert(await page.isDisabled('#rollSelectAll'))
 await page.getByLabel('Lọc Điểm danh',{exact:true}).fill('Mai Anh')
 await page.locator('#rollOptions > summary').click()
 await page.click('#rollSelectAll')
 await page.click('#rollSave')
 assert.equal(await page.evaluate(()=>read(today,'mai').b),'17:30')
 await page.click('#rollClose')
 await page.evaluate(()=>{
  const fixtures=[
   ['manual','Ca cũ đã có hai mốc',{mode:0,a:'07:00',b:'17:30'}],
   ['work','Có giờ vào',{mode:0,a:'13:30',b:'',pending:true}],
   ['no-in','Chỉ có giờ ra',{mode:4,a:'',b:'11:00',quickAttendance:true}],
   ['legacy','Chưa lưu giờ',{mode:0,a:'',b:'',pending:true}],
   ['leave','Nghỉ phép',{mode:5,a:'',b:''}],
   ['off','Nghỉ không công',{mode:1,a:'',b:''}]
  ]
  storeMembers([...members(),...fixtures.map(([id,name])=>({id,name,active:true})),{id:'night',name:'Công phân ca',active:true}])
  for(const [id,,entry] of fixtures)localStorage.setItem(storageKey(today,id),JSON.stringify(entry))
  localStorage.setItem(otKey,JSON.stringify([{worker:'night',day:offset(today,-1),start:'18:00',end:'02:00',night:true}]))
  showTab('crew')
 })
 assert.equal(await page.innerText('#statusCounts'),'4 người · 1 đang làm · 4 đã check-out')
 await page.locator('#workStatus').screenshot({path:'Dem-trang-thai-1.21.3.png'})

 assert.deepEqual(errors,[])
 console.log('PASS')
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
