const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto')
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
;(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
 const errors=[]
 async function page(){
 const p=await b.newPage({viewport:{width:360,height:800}})
 p.setDefaultTimeout(6000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('dialog',d=>d.accept())
 await p.goto('http://127.0.0.1:3000')
 return p
 }
 const p=await page()
 await p.click('#crew')
 const big=await p.evaluate(()=>{
 const canvas=document.createElement('canvas')
 canvas.width=1800;canvas.height=1600
 const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(1800,1600)
 for(let i=0;i<pixels.data.length;i++)pixels.data[i]=i%4===3?255:Math.random()*256
 ctx.putImageData(pixels,0,0)
 return canvas.toDataURL('image/jpeg',0.95).split(',')[1]
 })
 fs.writeFileSync('/tmp/large.jpg',Buffer.from(big,'base64'))
 const pick=p.waitForEvent('filechooser')
 await p.click('#addProof')
 await (await pick).setFiles(['Tang-ca.png','/tmp/large.jpg'])
 await p.waitForSelector('#proofList img:nth-child(1)')
 assert.equal(await p.locator('#proofList img').count(),2)
 await p.click('#prevOT')
 await p.waitForFunction(()=>document.querySelector('#proofCount').textContent.endsWith('0'))
 await p.reload()
 await p.click('#crew')
 await p.waitForSelector('#proofList img')
 await p.locator('#overtime').screenshot({path:'/tmp/ot-img.png'})
 async function verify(q){
 for(let i=0;i<2;i++){
 await q.locator('#proofList img').nth(i).click()
 const original=(await q.innerText('#proofName')).includes('large')?'/tmp/large.jpg':'Tang-ca.png'
 const d=q.waitForEvent('download')
 await q.click('#saveProof')
 await (await d).saveAs('/tmp/result-image')
 assert.equal(hash(original),hash('/tmp/result-image'))
 console.log(original,fs.statSync(original).size,hash(original))
 await q.click('#proofView .cancel')
 }
 }
 await verify(p)
 await p.click('header .icon')
 const down=p.waitForEvent('download')
 await p.click('#backup')
 await (await down).saveAs('/tmp/proofs.json')
 const q=await page()
 await q.click('header .icon')
 await q.setInputFiles('#restoreFile','/tmp/proofs.json')
 await q.waitForSelector('#info',{state:'hidden'})
 await q.click('#crew')
 await verify(q)
 const bytes=await q.evaluate(async()=>{
 const photos=await proofStore('readonly',s=>s.getAll())
 const image=photos.find(p=>p.name==='large.jpg').image
 let chunks=[]
 window.VinconsFiles={begin:()=>true,append:x=>{chunks.push(atob(x));return true},finish:(n,len)=>chunks.join('').length===len}
 await saveFile(image,'test.jpg')
 const out=Uint8Array.from(chunks.join(''),ch=>ch.charCodeAt(0))
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',out)))
 })
 assert.equal(Buffer.from(bytes).toString('hex'),hash('/tmp/large.jpg'))
 await q.click('#proofList button')
 await q.click('#deleteProof')
 await q.waitForFunction(()=>document.querySelectorAll('#proofList img').length===1)
 assert.deepEqual(errors,[])
 console.log('PASS')
}finally{await b.close()}
})()
