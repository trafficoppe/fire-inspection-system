'use strict';
function emergencyReportState(message){
 const status=document.getElementById('emergencyLightReportStatus');
 status.textContent=message;
 status.hidden=!message;
 document.getElementById('emergencyLightNarrative')?.remove();
 document.getElementById('emergencyLightReportRows').replaceChildren();
}
function renderEmergencyLightSummary(rows,total,ready,notReady,note,all,byBuilding){
 emergencyReportState(note);
 const table=document.getElementById('emergencyLightReportTable');
 table.tHead.rows[0].cells[0].textContent=all||byBuilding?'อาคาร':'รายการ';
 for(const result of rows){
  const row=document.createElement('tr'), label=document.createElement('th');
  label.scope='row';
  const shortNames = new Map([
   ['งานจราจรและความปลอดภัย','งานจราจรฯ'],
   ['อาคารศาลายา กองกายภาพฯ','อาคารศาลายา'],
   ['อาคารอนุรักษ์สิ่งแวดล้อม','อาคารอนุรักษ์ฯ']
  ]);
  label.textContent=(all&&shortNames.get(result.name))||result.name;
  if(label.textContent!==result.name)label.title=result.name;
  row.append(label);
  for(const value of [result.total,result.ready,result.notReady]){
   const cell=document.createElement('td');cell.textContent=value==null?'—':String(value);row.append(cell);
  }
  document.getElementById('emergencyLightReportRows').append(row);
 }
 if([total,ready,notReady].every(Number.isSafeInteger)){
  const scoped=document.getElementById('scopeSummary');
  const paragraph=scoped.hidden?document.getElementById('combinedSummary'):scoped;
  const narrative=document.createElement('span');
  narrative.id='emergencyLightNarrative';
  narrative.textContent=` และมีโคมไฟฟ้าแสงสว่างฉุกเฉิน${all?'ในหน่วยงานที่มีข้อมูล':'ทั้งหมด'} ${total} ตัว พร้อมใช้งาน ${ready} ตัว และไม่พร้อมใช้งาน ${notReady} ตัว`;
  const unconfirmed=total-ready-notReady;
  if(unconfirmed>0)narrative.textContent+=` และยังไม่มีผลตรวจที่ยืนยันได้ ${unconfirmed} ตัว`;
  paragraph.append(narrative);
 }
}
function summarizeEmergencyLightMonth(history,month){
 const statuses=['ปกติ','ไม่ปกติ'];
 let date='',outcome=null,conflict=false;
 for(const row of history){
  if(!row||typeof row.inspectionDate!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(row.inspectionDate))throw Error('invalid inspection date');
  const d=new Date(row.inspectionDate+'T00:00:00Z');
  if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==row.inspectionDate)throw Error('invalid inspection date');
  if(row.inspectionDate.slice(0,7)!==month)continue;
  const next=[row.testStatus,row.batteryStatus].every(v=>statuses.includes(v))?(row.testStatus==='ปกติ'&&row.batteryStatus==='ปกติ'?'ready':'notReady'):null;
  if(row.inspectionDate>date){date=row.inspectionDate;outcome=next;conflict=false;}
  else if(row.inspectionDate===date&&outcome!==next)conflict=true;
 }
 return conflict?null:outcome;
}

// Report-only reads of the same registry and history used by the inspection page.
// Project only asset ID, department, date and the two status fields at Google;
// never request locations, inspector names, notes or request fingerprints.
const emergencyReportFeedBase='https://docs.google.com/spreadsheets/d/1LD5AVbwLV2RplbUYNlzY529rkN41dgvvqcXzGjBFBW8/gviz/tq';
const emergencyReportFeeds={
 registry:{gid:'1700011002',cols:'A,C',heads:['รหัสโคมไฟ','หน่วยงาน']},
 history:{gid:'1700011003',cols:'C,D,G,H,L',heads:['หน่วยงาน','วันที่ตรวจ','ทดสอบการทำงาน','สถานะแบตเตอรี่','รหัสโคมไฟ']}
};
const emergencyReportPending=new Map();
const emergencyReportTimeoutMs=15000;
function fetchEmergencyReportFeed(feed,groups){
 const {gid,cols,heads}=emergencyReportFeeds[feed];
 const url=new URL(emergencyReportFeedBase);
 const where=groups.map(name=>'C = '+JSON.stringify(name)).join(' or ');
 url.search=new URLSearchParams({gid,headers:'1',tqx:'out:csv',tq:'select '+cols+' where '+where}).toString();
 if(emergencyReportPending.has(url.href))return emergencyReportPending.get(url.href);
 // One absolute deadline, including redirects and reading the response body.
 let timer;
 const controller=new AbortController();
 const value=Promise.race([
  (async()=>{
   const response=await fetch(url.href,{signal:controller.signal,mode:'cors',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
   if(!response.ok||!/^text\/csv(?:;|$)/i.test(response.headers.get('content-type')??''))throw Error('source unavailable');
   if(response.url&&new URL(response.url).hostname!=='docs.google.com')throw Error('unexpected source');
   const [columns,...rows]=FireSheet.parseCSV(await response.text());
   if(!columns||columns.length!==heads.length||heads.some((value,index)=>columns[index].trim()!==value))throw Error('unexpected columns');
   if(rows.some(row=>row.length!==heads.length))throw Error('unexpected row');
   return rows;
  })(),
  new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('read timeout'));},emergencyReportTimeoutMs);})
 ]).finally(()=>{clearTimeout(timer);emergencyReportPending.delete(url.href);});
 emergencyReportPending.set(url.href,value);
 return value;
}
function emergencyReportDateCell(value){
 // The existing Sheets source exports YYYY-MM-DD; allow the other canonical
 // date form produced by Google Charts without guessing slash-date ordering.
 const m=String(value??'').trim().match(/^Date\((\d{4}),\s*(\d{1,2}),\s*(\d{1,2})\)$/);
 if(!m)return String(value??'').trim();
 const [,y,month,d]=m;
 if(+month>11||+d<1||+d>31)return '';
 return [y,String(+month+1).padStart(2,'0'),d.padStart(2,'0')].join('-');
}
function buildEmergencyLightRows(registry,history,groups,month){
 const idsByDept=new Map(groups.map(name=>[name,new Map()]));
 const invalidRegistry=new Set();
 const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
 for(const [id,dept] of registry??[]){
  const assets=idsByDept.get(dept);
  if(!assets)continue;
  const key=id.toLowerCase();
  if(!uuid.test(key)||assets.has(key)){invalidRegistry.add(dept);continue;}
  assets.set(key,[]);
 }
 for(const [dept,date,testStatus,batteryStatus,id] of history??[]){
  // Only exact asset identity in the current department registry is accepted.
  // Blank IDs, unknown assets, and moved/deleted assets must not change counts.
  const records=idsByDept.get(dept)?.get(id.toLowerCase());
  if(records)records.push({inspectionDate:emergencyReportDateCell(date),testStatus,batteryStatus});
 }
 return groups.map(name=>{
  const assets=idsByDept.get(name);
  if(!registry||invalidRegistry.has(name))return {name,total:null,ready:null,notReady:null};
  const total=assets.size;
  if(!history)return {name,total,ready:null,notReady:null};
  const row={name,total,ready:0,notReady:0};
  for(const records of assets.values()){
   try{
    const outcome=summarizeEmergencyLightMonth(records,month);
    if(outcome)row[outcome]++;
   }catch(_){
    return {name,total,ready:null,notReady:null};
   }
  }
  return row;
 });
}
async function loadEmergencyLightReport(month,scope,isCurrent,buildingOrder){
 const all=!scope;
 const byBuilding=scope===FireReport.utilityScope;
 const buildings=byBuilding?(buildingOrder?.length?buildingOrder:FireReport.departments(scope)):[];
 const unavailable=name=>({name,total:null,ready:null,notReady:null});
 const combined='ไฟฉุกเฉิน';
 const hasGroups=typeof ALARM_DEPTS==='object' && ALARM_DEPTS!==null;
 const configured=hasGroups?[...new Set(Object.values(ALARM_DEPTS))]:[];
 const groups=configured.filter(name=>all||FireReport.includes(scope,name));
 const environment=FireReport.environmentName;
 const unsupported=all&&environment&&!groups.includes(environment)?[unavailable(environment)]:[];
 const orderRows=rows=>byBuilding?buildings.map(name=>rows.find(row=>row.name===name)??unavailable(name)):rows;
 const render=(rows,total,ready,notReady,note)=>renderEmergencyLightSummary(rows,total,ready,notReady,note,all,byBuilding);
 const emptyRows=()=>byBuilding?orderRows([]):all?groups.map(unavailable).concat(unsupported):[unavailable(combined)];
 emergencyReportState('กำลังอ่านทะเบียนและผลตรวจโคมไฟฉุกเฉิน…');
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)){render(emptyRows(),null,null,null,'เดือนรายงานไม่ถูกต้อง');return;}
 if(typeof FireSheet!=='object'||!hasGroups){render(emptyRows(),null,null,null,'ยังเชื่อมทะเบียนโคมไฟฉุกเฉินไม่ได้');return;}
 if(!groups.length){render(emptyRows(),null,null,null,'ยังไม่มีแหล่งข้อมูลทะเบียนโคมไฟฉุกเฉินของหน่วยงานที่เลือก');return;}
 const reads=await Promise.allSettled(['registry','history'].map(feed=>fetchEmergencyReportFeed(feed,groups)));
 if(!isCurrent())return;
 const [registry,history]=reads.map(result=>result.status==='fulfilled'?result.value:null);
 const rows=buildEmergencyLightRows(registry,history,groups,month);
 const displayRows=orderRows(rows);
 const totals=Object.fromEntries(['total','ready','notReady'].map(k=>[k,displayRows.every(row=>Number.isSafeInteger(row[k]))?displayRows.reduce((sum,row)=>sum+row[k],0):null]));
 const {total,ready,notReady}=totals;
 const note=total===null?'อ่านทะเบียนโคมไฟฉุกเฉินบางหน่วยงานไม่สำเร็จ (— คือไม่มีข้อมูลยืนยัน)':
  ready===null?'อ่านผลตรวจโคมไฟฉุกเฉินบางหน่วยงานไม่ครบ (— คือไม่มีข้อมูลยืนยัน)':
  total===0?'ไม่พบรายการในทะเบียนโคมไฟฉุกเฉินของหน่วยงานที่เลือก':'';
 render(byBuilding?displayRows:all?rows.concat(unsupported):[{name:combined,...totals}],total,ready,notReady,note);
}
