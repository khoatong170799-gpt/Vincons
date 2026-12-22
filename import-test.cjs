const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
 const p=await b.newPage({viewport:{width:390,height:844}})
 const errors=[]
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 p.setDefaultTimeout(3000)
 await p.goto('http://127.0.0.1:3000')
 p.setDefaultTimeout(45000)
 p.on('console',m=>console.log(m.text().slice(0,1400)))
 const fs=require('fs'),files=process.argv.slice(2)
 await p.click('#staff')
 async function load(file,input='sheetInput'){
  await p.click('#importStaff')
  await p.setInputFiles('#'+input,file)
  await p.waitForFunction(()=>!document.querySelector('#importActions').hidden||!document.querySelector('#importPick').hidden)
  console.log(await p.innerText('#importStatus'))
  return p.evaluate(()=>[...document.querySelectorAll('.importLine')].map(l=>[...l.querySelectorAll('input')].slice(1).map(i=>i.value)))
 }
 const rows=await load(files[0])
 assert.equal(rows.length,20)
 assert.equal(await p.evaluate(()=>members().length),0)
 const pic=await p.evaluate(rows=>{
  const c=document.createElement('canvas'),g=c.getContext('2d')
  c.width=591;c.height=1280;g.fillStyle='white';g.fillRect(0,0,591,1280)
  g.fillStyle='black';g.fillRect(0,0,591,158);g.fillRect(0,158,53,980);g.fillRect(0,1130,591,150)
  g.font='18px "Times New Roman"';g.textAlign='center'
  g.fillStyle="#b0aeac";g.fillRect(53,303,520,32);g.fillStyle="black";g.fillText("MÃ NHÂN",196,271);g.fillText("VIÊN",196,295);g.fillText("HỌ TÊN NV VÀO/RA CA",425,282);g.fillText("Ca Trực…Ngày…/…/2026",301,230)
  for(let x of [53,118,275,573])g.fillRect(x,244,1.5,885)
  rows.forEach(([name,code],i)=>{
   let y=303+32*i
   g.fillRect(53,y,520,1.5);g.fillText(i+1,86,y+23);g.fillText(code,197,y+23);g.fillText(name,425,y+23)
  })
  return c.toDataURL().split(',')[1]
 },rows)
 await p.click('#saveImport')
 assert.equal(await p.evaluate(()=>members().length),20)
 assert.equal((await load(files[1])).length,28)
 console.log(await p.innerText('#saveImport'))
 assert.equal(await p.locator('.importLine input:disabled').count(),20)
 await p.click('#cancelImport')
 const result=await load({name:'table.png',mimeType:'image/png',buffer:Buffer.from(pic,'base64')},'photoInput')
 console.log('Matched codes',result.filter(x=>rows.some(y=>x[1]===y[1])).length,'matched names',result.filter(x=>rows.some(y=>x[0]===y[0])).length)
 console.log(result.filter(x=>!rows.some(y=>x[1]===y[1])).map(x=>x[1]))
 assert.equal(result.length,20)
 await p.locator('.importLine input[placeholder="Mã NV"]').first().fill('00123')
 assert.equal(await p.locator(".importLine input[type=checkbox]").first().isChecked(),false)
 await p.locator('.importLine input[placeholder="Họ tên"]').first().fill('Nguyễn Văn An')
 await p.screenshot({path:'/tmp/import-view.png'})
 await p.click('#saveImport')
 assert(await p.evaluate(()=>members().some(p=>p.code==='00123')))
 assert.deepEqual(errors,[])
 console.log('PASS')
 }finally{await b.close()}
})()
