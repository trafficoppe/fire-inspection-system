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
// Report-only decisions for MLC, November 2569, from the operator-confirmed
// reconciliation of 16 conflicts. Key by stable asset ID, not sheet position.
// Entry format: [inspection date, confirmed result, other recorded result].
// N = normal, F = abnormal; positions: function test, battery.
// Both original results must still match; a new date or new result is not overridden.
const emergencyReportMlcNov2026 = new Map([
 ["0f88ebd7-6013-455e-b054-75ddfcfa5776",["2026-11-20","FF","NN"]],
 ["15e0b1b7-61d9-46e9-93e2-4dada7a230d1",["2026-11-20","FF","NN"]],
 ["a561662e-8004-43c2-97cb-6e2abba833b1",["2026-11-20","FF","NN"]],
 ["cc2cd34d-3b60-477b-aced-e0b4e96e73dc",["2026-11-23","NN","FF"]],
 ["a09558b2-d24b-4b31-abae-67280ea9043c",["2026-11-23","NN","FF"]],
 ["e3b693c8-e6d1-40e3-b436-a4caa200deef",["2026-11-23","NN","FF"]],
 ["ace62e9c-bb18-4ae3-8adf-df9df95e8664",["2026-11-23","NN","FF"]],
 ["c6f50e6b-046e-4b45-9441-48d1f2c42a90",["2026-11-23","NN","FF"]],
 ["7de299cb-57dd-44ac-8c17-af95c1c8e2f6",["2026-11-23","NN","FF"]],
 ["c9e3db03-87d7-4056-a8c8-f6b93c6b92e3",["2026-11-23","NN","FF"]],
 ["bcdb73fe-7fa5-4716-8ce5-79e8300c59ec",["2026-11-23","NN","FF"]],
 ["44d2c9fe-309b-4ddb-909b-f892a73194e1",["2026-11-23","NN","FF"]],
 ["f5fb8842-850a-48f7-a938-ef1a95ebc70d",["2026-11-23","NN","FF"]],
 ["bf8c63d1-16c1-4f10-816e-27351a0da714",["2026-11-24","NN","FF"]],
 ["692a7b80-0c98-4e67-a760-d7b46e62fc48",["2026-11-24","FF","NN"]],
 ["4d025ccc-6d76-4c8a-8967-d2894a2c67c1",["2026-11-24","FF","NN"]]
]);
function emergencyReportResultKey(row){
 const code=value=>value==='ปกติ'?'N':value==='ไม่ปกติ'?'F':'?';
 return code(row.testStatus)+code(row.batteryStatus);
}

function summarizeEmergencyLightMonth(history,month,confirmed){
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
 if(conflict&&confirmed&&date===confirmed[0]){
  const keys=new Set(history.filter(row=>row.inspectionDate===date).map(emergencyReportResultKey));
  if(keys.size===2&&keys.has(confirmed[1])&&keys.has(confirmed[2]))return confirmed[1]==='NN'?'ready':'notReady';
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
  for(const [id,records] of assets){
   try{
    const confirmed=month==='2026-11'&&name==='ศูนย์การเรียนรู้มหิดล'?emergencyReportMlcNov2026.get(id):undefined;
    const outcome=summarizeEmergencyLightMonth(records,month,confirmed);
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
