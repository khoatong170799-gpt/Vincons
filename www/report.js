let weekly=true
function datesInPeriod(d,week){
 const [y,m]=d.split('-').map(Number)
 const start=week?offset(d,-((new Date(d+'T12:00').getDay()+6)%7)):d.slice(0,7)+'-01'
 return Array.from({length:week?7:new Date(y,m,0).getDate()},(_,i)=>offset(start,i))
}
function period(week){
 weekly=week
 $('weekly').setAttribute('aria-pressed',week)
 $('monthly').setAttribute('aria-pressed',!week)
 const d=$('reference').value
 $('download').disabled=!d||d>today||d<'1900-01-01'
 if($('download').disabled){$('period').textContent='Chọn ngày hợp lệ đến hôm nay.';return}
 const ds=datesInPeriod(d,week)
 $('period').textContent=formatDay(ds[0])+' – '+formatDay(ds.at(-1))+(week?'':' · Kèm chốt công '+monthName(cycleMonth(d)))
}
$('export').onclick=()=>{
 $('reference').value=daily||workDateInput.value.startsWith(month)?workDateInput.value:month===today.slice(0,7)?today:month+'-01'
 if(!daily&&cycleMonth($('reference').value)!==shownCycle){
  $('reference').value=month===shownCycle?month+'-25':month+'-26'
 }
 $('reference').min='1900-01-01'
 $('reference').max=today
 period(weekly)
 $('report').showModal()
}
$('reference').oninput=()=>period(weekly)
$('weekly').onclick=()=>period(true)
$('monthly').onclick=()=>period(false)
const reportRowFill=index=>index%2?'F2F2F2':'FFFFFF'

function styleCell(cell,bg='FFFFFF',bold=false,left=false,fg='214536'){
 cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF'+bg}}
 cell.font={name:'Calibri',size:11,bold,color:{argb:'FF'+fg}}
 cell.alignment={horizontal:left?'left':'center',vertical:'middle',wrapText:true}
 const edge={style:'thin',color:{argb:'FFDDE6DF'}}
 cell.border={bottom:edge,right:edge}
}
function header(row){
 row.height=23
 row.eachCell(c=>styleCell(c,'245944',true,false,'FFFFFF'))
}
function createReport(ds,week,cycle=ds[0].slice(0,7)){
 const data=members().map(p=>({...p,logs:ds.map(d=>read(d,p.id)),entries:ds.map(d=>manualEntry(d,p.id))})).filter(p=>p.active||p.logs.some(Boolean)||p.entries.some(Boolean))
 if(!data.length)throw Error('Kỳ này chưa có nhân sự để xuất.')
 const book=new ExcelJS.Workbook()
 const newSheet=(name,ySplit)=>book.addWorksheet(name,{
  views:[{state:'frozen',xSplit:1,ySplit,showGridLines:false}],
  pageSetup:{orientation:'landscape',paperSize:9,fitToPage:true,fitToWidth:1,fitToHeight:0,printTitlesRow:'1:'+ySplit}
 })
 const sheet=newSheet('Bảng công',4)
 const detail=newSheet('Chi tiết',1)
 const n=ds.length+4
 sheet.getColumn(1).width=30
 sheet.getColumn(n-2).width=9
 ds.forEach((_,i)=>sheet.getColumn(i+2).width=week?10:5.8)
 sheet.getColumn(n-1).width=9
 sheet.getColumn(n).width=11
 ;[27,15,19,12,12,12,12,36].forEach((w,i)=>detail.getColumn(i+1).width=w)
 header(detail.addRow(['Họ tên','Ngày','Ca','Vào','Ra','Giờ làm','Công','Ghi chú']))
 function banner(i,text){
  sheet.mergeCells(i,1,i,n)
  const row=sheet.getRow(i)
  row.height=i===1?28:32
  row.getCell(1).value=text
  styleCell(row.getCell(1),i===1?'DBECE1':'FFF2DB',i===1,true)
 }
 banner(1,'  BẢNG CÔNG · '+currentTeamName()+'   •   '+formatDay(ds[0])+' – '+formatDay(ds.at(-1)))
 banner(2,'  1 = đủ công   ·   S / C = sáng / chiều (½)   ·   K = không công   ·   P = phép năm   ·   h:mm = giờ lẻ   ·   V/R = thiếu giờ ra/vào   ·   * = đã rời đội')
 const dow=d=>['CN','T2','T3','T4','T5','T6','T7'][new Date(d+'T12:00').getDay()]
 header(sheet.addRow(['Họ tên',...ds.map(d=>week?d.slice(8)+'/'+d.slice(5,7):d.slice(8)),'Ngày làm','Công','Phép']))
 header(sheet.addRow(['',...ds.map(dow),'','','']))
 for(const i of [1,n-2,n-1,n])sheet.mergeCells(3,i,4,i)
 sheet.getCell(3,n-2).value='Ngày làm'
 sheet.getCell(3,n-1).value='Công'
 sheet.getCell(3,n).value='Phép'
 for(const [index,p] of data.entries()){
  const name=memberLabel(p)+(p.active?'':' *')
  const base=reportRowFill(index)
  const row=sheet.addRow([name])
  row.height=22*Math.ceil(name.length/20)
  styleCell(row.getCell(1),base,true,true)
  let total=0,count=0
  p.logs.forEach((r,i)=>{
   const cell=row.getCell(2+i)
   const entry=p.entries[i]
   const {start,end,note}=recordedPunches(entry)
   if(!r&&!entry){styleCell(cell,base);return}
   const missingIn=!!end&&!start,missingOut=!!start&&!end
   const min=r?duration(r):0
   const time=Math.floor(min/60)+':'+pad(min%60)
   total+=min
   if(min)count++
   cell.value=r?.night?1:missingOut||entry?.pending?'V':missingIn?'R':[1,'K','S','C',time,'P'][r?.mode]
   const fill=!r||missingIn||missingOut?'D9EFFB':r.mode===1?'E6E9E7':r.mode===5?'E8DDFF':base
   styleCell(cell,fill,true)
   const shift=r?.night?'Phân ca':missingIn?'Thiếu giờ vào':missingOut||entry?.pending?'Đang làm':r?shifts[r.mode][0]:''
   const line=detail.addRow([memberLabel(p),formatDay(ds[i]),shift,start,end,r?min/1440:null,r?min/480:null,note])
   line.height=21*Math.max(Math.ceil(name.length/20),Math.ceil(note.length/30))
   const detailFill=reportRowFill(line.number-2)
   line.eachCell({includeEmpty:true},(c,j)=>styleCell(c,detailFill,false,j===1||j===8))
   line.getCell(6).numFmt='[h]:mm'
   line.getCell(7).numFmt='0.000'
  })
  row.getCell(n-2).value=count
  row.getCell(n).value=p.logs.filter(r=>r?.mode===5).length
  row.getCell(n-1).value=total/480
  row.getCell(n-1).numFmt='0.000'
  for(const i of [n-2,n-1,n])styleCell(row.getCell(i),'CFE7DA',true)
 }
 detail.autoFilter='A1:H'+detail.rowCount
 addSummarySheets(newSheet,ds,week,cycle)
 return book
}
$('download').onclick=async()=>{
 const week=weekly,ds=datesInPeriod($('reference').value,week)
 $('download').disabled=true
 try{
  const book=createReport(ds,week,cycleMonth($('reference').value))
  const blob=new Blob([await book.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
  await saveFile(blob,'Bang-cong-'+(week?'tuan-':'thang-')+ds[0]+'.xlsx')
  $('report').close()
 }catch(e){alert('Không thể xuất bảng công. '+e.message)}
 finally{$('download').disabled=false}
}
function addSummarySheets(newSheet,ds,week,cycle){
 const rows=members()
 const entries=ds.flatMap(teamOTOn)
 if(entries.length){
  const overtime=newSheet('Tăng ca',1)
  ;[15,32,11,11,18,18,20].forEach((w,i)=>overtime.getColumn(i+1).width=w)
  header(overtime.addRow(['Ngày bắt đầu','Nhân viên','Từ','Đến','Ngày kết thúc','Giờ tăng ca','Phân ca · 1 công']))
  for(const t of entries){
   const p=rows.find(x=>x.id===t.worker)
   if(!p)continue
   const end=t.end?formatDay(t.end<t.start?offset(t.day,1):t.day):''
   const row=overtime.addRow([formatDay(t.day),memberLabel(p),t.start,t.end,end,t.night||!t.end?'':otMinutes(t)/1440,t.night?(t.personalSource?'Sổ cá nhân · '+formatDay(offset(t.day,1)):formatDay(offset(t.day,1))):''])
   row.height=22*Math.ceil(memberLabel(p).length/22)
   row.eachCell({includeEmpty:true},(cell,i)=>styleCell(cell,t.night?'DBECE1':reportRowFill(row.number-2),false,i===2))
   row.getCell(6).numFmt='[h]:mm'
  }
  overtime.autoFilter='A1:G'+overtime.rowCount
 }
 const dailySheet=newSheet('Công việc đội',1)
 const ranks=reportRanks(ds,rows)
 ;[15,12,...ranks.map(name=>Math.max(14,name.length+3)),11,12,14,48].forEach((w,i)=>dailySheet.getColumn(i+1).width=w)
 header(dailySheet.addRow(['Ngày','Đi làm',...ranks,'Công','Phép năm','Không công','Ghi chú công việc']))
 for(const d of ds){
  const {total,counts,minutes,annual,unpaid}=crewDay(d,rows,ranks,true)
  const memo=dayNote(d)
  const row=dailySheet.addRow([formatDay(d),...((total||annual||unpaid)?[total,...counts,minutes/480,annual,unpaid]:Array(ranks.length+4).fill(null)),memo])
  row.height=Math.min(400,20*memo.split('\n').reduce((a,t)=>a+Math.max(1,Math.ceil(t.length/38)),0))
  row.eachCell({includeEmpty:true},(c,i)=>styleCell(c,reportRowFill(row.number-2),false,i===ranks.length+6))
  row.getCell(ranks.length+3).numFmt='0.000'
 }
 const assignments=getDuties().filter(t=>ds.includes(t.date)).sort((a,b)=>a.date.localeCompare(b.date))
 if(assignments.length){
  const sheet=newSheet('Giao việc',1)
  ;[16,32,70].forEach((w,i)=>sheet.getColumn(i+1).width=w)
  header(sheet.addRow(['Ngày','Nhân viên','Công việc và địa điểm']))
  for(const t of assignments){
   const p=rows.find(person=>person.id===t.worker)
   if(!p)continue
   const text=dutyText(t)
   const row=sheet.addRow([formatDay(t.date),memberLabel(p),text])
   row.height=Math.min(400,21*Math.max(2,Math.ceil(text.length/55)+text.split('\n').length-1))
   row.eachCell({includeEmpty:true},(cell,i)=>styleCell(cell,reportRowFill(row.number-2),false,i>1))
  }
  sheet.autoFilter='A1:C'+sheet.rowCount
 }
 if(week)return
 const {days,workers}=closingData(cycle,rows)
 const sheet=newSheet('Chốt công',2)
 sheet.getColumn(1).width=32
 for(let i=2;i<=10;i++)sheet.getColumn(i).width=14
 const titles=['Tháng '+monthName(cycle),'Lần 1 · '+formatDay(days[0])+' – '+formatDay(cycle+'-10'),'Lần 2 · '+formatDay(cycle+'-11')+' – '+formatDay(days.at(-1)),'Tổng kỳ công']
 sheet.getRow(1).height=28
 titles.forEach((t,i)=>{
  const col=i===0?1:3*i-1
  if(i)sheet.mergeCells(1,col,1,col+2)
  const cell=sheet.getCell(1,col)
  cell.value=t
  styleCell(cell,'DBECE1',true)
 })
 header(sheet.addRow(['Nhân sự',...Array(3).fill(['Công','Phép năm','Không công']).flat()]))
 function addTotals(name,[a,b,c,d,e,f],bold=false){
  const row=sheet.addRow([name,a/480,b,c,d/480,e,f,(a+d)/480,b+e,c+f])
  row.height=22*Math.ceil(name.length/22)
  row.eachCell((cell,i)=>styleCell(cell,bold||i>=8?'DBECE1':reportRowFill(row.number-3),bold,i===1))
  for(const i of [2,5,8])row.getCell(i).numFmt='0.000'
 }
 for(const {p,values} of workers)addTotals(memberLabel(p),values)

}
