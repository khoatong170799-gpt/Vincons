const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
 const p=await b.newPage({viewport:{width:390,height:844}})
 const errors=[]
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 p.setDefaultTimeout(15000)
 await p.clock.setFixedTime(new Date('2026-12-13T11:00:00'))
 await p.goto('http://127.0.0.1:3000')
 const click=s=>p.click(s)
 const data=await p.evaluate(()=>{
  const rows=['Trần Minh An','Nguyễn Văn Bình','Lê Quang Nam','Phan Hoàng Duy','Mai Lan','Bùi Minh Quân'].map((name,i)=>({id:'p'+i,name,active:true,code:i===5?'9000001':'NV00'+i}))
  storeMembers(rows)
  localStorage.setItem(meKey,JSON.stringify({name:rows[5].name,code:rows[5].code,phone:''}))
  for(const [i,mode] of [0,2,3,5,1,2,0].entries()){
   localStorage.setItem(storageKey(today,rows[i]?.id),JSON.stringify({mode,a:shifts[mode][1],b:shifts[mode][2]}))
  }
  localStorage.setItem(storageKey('2026-12-12','p1'),JSON.stringify({mode:3,a:'13:30',b:'17:30'}))
  const entry={day:today,start:'18:00',end:'22:00',night:false}
  localStorage.setItem(otKey,JSON.stringify([{...entry,worker:'p2',end:'02:00',night:true},{...entry,worker:'p5',end:'23:00'}]))
  localStorage.setItem(personalOTKey,JSON.stringify([{...entry,worker:myWorker}]))
  render()
  const {roster,overtime}=dailyImageData(today)
  return [roster.map((row,i)=>imageColumns(row,i)),overtime.map((row,i)=>imageColumns(row,i,true))]
 })
 assert.equal(data[0].length,6)
 assert.equal(data[0][0][2],'Bùi Minh Quân')
 assert.deepEqual(data[0][0].slice(3,8),['07:00','','','','17:30'])
 assert.deepEqual(data[0][2].slice(3,8),['07:00','11:00','','',''])
 assert.deepEqual(data[0][3].slice(3,8),['','','','13:30','17:30'])
 assert.equal(data[0][4][12],'')
 assert(data[0][5].slice(3).every(x=>x===''))
 assert.deepEqual(data[1].map(r=>r.slice(0,3)),data[0].map(r=>r.slice(0,3)))
 for(const i of [1,2,4,5])assert(data[1][i].slice(3).every(x=>x===''))
 assert.deepEqual(data[1][0].slice(6,8),['18:00','22:00'])
 assert.deepEqual(data[1][3].slice(6,8),['18:00','02:00'])
 assert(data[1].every(row=>row[12]===''))
 assert.equal(await p.evaluate(()=>imageColumns({t:{night:false,end:'01:30'}},0)[12]),'')
 await p.evaluate(()=>{
  storeMembers([...members(),{id:'missing',name:'Nhân viên chưa chấm',active:true},{id:'pending',name:'Nhân viên đang làm',active:true}])
  localStorage.setItem(storageKey(today,'pending'),JSON.stringify({mode:0,pending:true,a:'06:54',note:'Tự ghi · đang đối chiếu'}))
  render()
 })
 const exact=await p.evaluate(async()=>{
  const saved=members()
  const workers=[
   {id:'only-in',name:'Lượt thiếu giờ ra',entry:{mode:0,pending:true,a:'06:57',b:'',note:'Đi cổng B'}},
   {id:'only-out',name:'Lượt thiếu giờ vào',entry:{mode:4,a:'',b:'17:42',quickAttendance:true,note:''}},
   {id:'odd-hours',name:'Lượt có đủ giờ',entry:{mode:0,a:'06:47',b:'18:12',note:'Ghi chú tự nhập'}},
   {id:'annual',name:'Lượt phép năm',entry:{mode:5,a:'',b:'',note:''}}
  ]
  storeMembers([...saved,...workers.map(w=>({id:w.id,name:w.name,active:true}))])
  for(const w of workers)localStorage.setItem(storageKey(today,w.id),JSON.stringify(w.entry))
  const source=createReport([today],true)
  const xlsx=new ExcelJS.Workbook()
  await xlsx.xlsx.load(await source.xlsx.writeBuffer())
  const details=xlsx.getWorksheet('Chi tiết')
  const main=xlsx.getWorksheet('Bảng công')
  const color=(sheet,row,column)=>sheet.getCell(row,column).fill.fgColor.argb
  const bands={
   main:[color(main,5,2),color(main,6,2),color(main,8,2),color(main,9,2)],
   details:[color(details,2,1),color(details,3,5),color(details,3,8),color(details,4,1)],
   overtime:[color(xlsx.getWorksheet('Tăng ca'),2,1),color(xlsx.getWorksheet('Tăng ca'),3,1)]
  }
  const detail=workers.map(w=>{
   const row=details.getRows(2,details.rowCount-1).find(r=>r.getCell(1).value===w.name)
   return [row.getCell(4).text,row.getCell(5).text,row.getCell(8).text]
  })
  const images=dailyImageData(today).roster.filter(p=>workers.some(w=>w.name===p.name))
   .map((row,i)=>imageColumns(row,i))
  const overnight=imageColumns({t:{start:'19:15',end:'01:45',night:true}},0)
  storeMembers(saved);render()
  return {detail,bands,images:images.map(row=>[...row.slice(3,8),row[12]]),overnight:overnight.slice(6,8)}
 })
 assert.deepEqual(exact.detail,[
  ['06:57','','Đi cổng B'],['','17:42',''],['06:47','18:12','Ghi chú tự nhập'],['','','']
 ])
 assert.deepEqual(exact.images,[
  ['06:57','','','','','Đi cổng B'],['','','','','17:42',''],
  ['06:47','','','','18:12','Ghi chú tự nhập'],['','','','','','']
 ])
 assert.deepEqual(exact.overnight,['19:15','01:45'])
 assert.deepEqual(exact.bands,{
  main:['FFFFFFFF','FFF2F2F2','FFE8DDFF','FFE6E9E7'],
  details:['FFFFFFFF','FFF2F2F2','FFF2F2F2','FFFFFFFF'],
  overtime:['FFDBECE1','FFF2F2F2']
 })
 const headers=await p.evaluate(()=>{
  return [false,true].map(ot=>{
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
   const labels=[]
   ctx.fillText=(text,x,y)=>{if(y<174)labels.push([text,x/canvas.width])}
   drawAttendanceImage(canvas,{day:today,ot,rows:[{name:'Trần Minh An',self:true}],teamName:'Đội mẫu'})
   return labels
  })
 })
 for(const labels of headers){
  assert(!labels.some(([text])=>text.includes('Đội mẫu')))
  assert(labels.some(([text,x])=>text.startsWith('Tổ trưởng:')&&text.includes('Trần Minh An')&&x>.75))
 }
 await click('#crew');await click('#imgOpen')
 await click('[data-kind=regular]')
 const dailyFile=p.waitForEvent('download',{timeout:15000})
 await click('#imgSave')
 const daily=await dailyFile
 assert.equal(daily.suggestedFilename(),'Bang-cong-2026-12-13.png')
 await daily.saveAs('Bang-cong-1.21.5.png')
 const png=require('node:fs').readFileSync(await daily.path()).toString('base64')
 const colors=await p.evaluate(async payload=>{
  const blob=new Blob([Uint8Array.from(atob(payload),char=>char.charCodeAt(0))],{type:'image/png'})
  const bitmap=await createImageBitmap(blob)
  const canvas=document.createElement('canvas')
  canvas.width=bitmap.width;canvas.height=bitmap.height
  const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0)
  const rowColor=i=>Array.from(ctx.getImageData(100,174+94+i*51+7,1,1).data)
  return [0,1,4,5,6,7,8,9].map(rowColor)
 },png)
 assert.deepEqual(colors,[
  [255,255,255,255], // Normal shift
  [242,242,242,255], // Alternate row
  [255,242,184,255], // Annual leave
  [255,220,220,255], // Unpaid leave
  [255,220,220,255], // No attendance on file
  [242,242,242,255], // Working
  [255,255,255,255], // Empty template row
  [242,242,242,255]  // Alternate empty template row
 ])
 assert.equal(await p.evaluate(()=>imageColumns({name:'Chưa chấm'},0)[12]),'')
 await click('[data-kind=both]')
 await click('[data-date="2026-12-12"]')
 assert.equal(await p.innerText('#imgCount'),'2 ngày · 3 ảnh PNG')
 await click('#sampleNext')
 await p.screenshot({path:'/tmp/Xuat-anh-1.21.2.png'})
 await click('#imgZoom');await click('#zoomClose')
 const wait=p.waitForEvent('download',{timeout:12000})
 await click('#imgSave')
 await (await wait).saveAs('/tmp/report-test.zip')
 await click('#imgClose')
 await click('#rollQuick');await click('#rollOptions > summary');await click('#imgRoll')
 await click('[data-kind=ot]')
 await p.screenshot({path:'/tmp/ot-image.png'})
 const single=p.waitForEvent('download',{timeout:12000})
 await click('#imgSave')
 assert.equal((await single).suggestedFilename(),'Tang-ca-2026-12-13.png')
 await click('#imgClose');await click('#rollClose')
 await click('#imgOpen')
 await click('#imgPrev')
 await click('[data-date="2026-11-30"]')
 assert.equal(await p.innerText('#imgCount'),'2 ngày · 3 ảnh PNG')
 await click('#imgClose')
 await click('#imgOpen')
 await click('[data-kind=regular]')
 await click('#imgClear')
 await click('#imgRange summary')
 await p.fill('#imgRangeStart','2026-11-30')
 await p.fill('#imgRangeEnd','2026-12-02')
 await click('#imgRangeForm button')
 assert.equal(await p.innerText('#imgCount'),'3 ngày · 3 ảnh PNG')
 await p.getByRole('button',{name:'Bỏ chọn ngày 01/12/2026',exact:true}).click()
 assert.equal(await p.innerText('#imgCount'),'2 ngày · 2 ảnh PNG')
 const batchWait=p.waitForEvent('download',{timeout:15000})
 await click('#imgSave')
 const batch=await batchWait
 const batchBytes=require('node:fs').readFileSync(await batch.path()).toString('base64')
 const names=await p.evaluate(async data=>Object.keys((await JSZip.loadAsync(data,{base64:true})).files),batchBytes)
 assert.deepEqual(names,['Bang-cong-2026-11-30.png','Bang-cong-2026-12-02.png'])
 await click('#imgClose')
 const tmp=await p.evaluate(()=>{
  const saved=members()
  storeMembers([{name:'Bùi Minh Quân',code:'1234567',active:true,id:'other'}])
  const two=dailyImageData(today).roster
  storeMembers([])
  const one=dailyImageData(today).roster
  storeMembers(saved)
  return [two.map(p=>p.code),one.map(p=>p.code)]
 })
 assert.deepEqual(tmp,[['9000001','1234567'],['9000001']])
 await p.addInitScript(()=>{
  window.reportTest=[]
  window.VinconsFiles={begin:()=>true,append:()=>true,chooseReportFolder(){setTimeout(()=>reportFolderChosen(true));return true},writeReport(name,size){reportTest.push([name,size]);setTimeout(()=>reportWritten(true));return true},endReports(){}}
 })
 await p.reload();await click('#crew');await click('#imgOpen')
 await click('#imgMarked')
 await click('#imgSave')
 await p.waitForFunction(()=>window.reportTest.length===3,null,{timeout:15000})
 assert.deepEqual(await p.evaluate(()=>reportTest.map(a=>a[0])),['Bang-cong-2026-12-12.png','Bang-cong-2026-12-13.png','Tang-ca-2026-12-13.png'])
 assert.deepEqual(errors,[])
 console.log('PASS')
 }finally{await b.close()}
})()
