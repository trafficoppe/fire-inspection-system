'use strict';
let cache=null,run=0,loaded=false;
const deptMap={traffic:'งานจราจรและความปลอดภัย',salaya:'อาคารศาลายา กองกายภาพฯ',mlc:'ศูนย์การเรียนรู้มหิดล',sitthakarn:'อาคารมหิดลสิทธาคาร',siriwittaya:'อาคารสิริวิทยา',substation:'สถานีไฟฟ้าย่อยมหิดล',wastewater:'อาคารบำบัดน้ำเสีย',environment:FireReport.environmentName};
const requestedScope=new URLSearchParams(location.search).get('dept')||'';
const fixedReportScopes=[FireReport.pmhLabel,FireReport.pairedScope,FireReport.siriName,FireReport.environmentName];
const reportScopesExcludingFixed=rows=>[...new Set(rows.map(r=>r['หน่วยงาน']).filter(n=>n&&!FireReport.pmhNames.includes(n)&&!fixedReportScopes.includes(n)))];
let initialScope=deptMap[requestedScope]||requestedScope;
const el=id=>document.getElementById(id);
const escapeHTML=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function read(url){return FireSheet.read(url);}
function controls(){el('printButton').disabled=!loaded;}
function clear(){el('combinedSummary').textContent='';el('scopeSummary').textContent='';loaded=false;controls();el('fireExtinguisherTable').tBodies[0].innerHTML='';for(const id of ['sumUnknown','sumUninspected'])el(id).textContent='—';}
const reportPage=document.querySelector('.page');
const reportTemplate=reportPage.innerHTML;
let reportEdited=false,lastRendered=null;
reportPage.addEventListener('input',()=>{reportEdited=true;});
reportPage.addEventListener('paste',event=>{event.preventDefault();document.execCommand('insertText',false,event.clipboardData.getData('text/plain'));});
function resetManual(){reportPage.innerHTML=reportTemplate;reportEdited=false;}
async function updateReport(force=false){if(reportEdited&&!window.confirm('การเปลี่ยนเดือน หน่วยงาน หรือโหลดใหม่ จะล้างข้อความที่แก้ในรายงาน ต้องการดำเนินการต่อหรือไม่?')){if(lastRendered){el('monthPicker').value=lastRendered.month;el('buildingPicker').value=lastRendered.scope;}return;}const seq=++run;resetManual();clear();el('reportStatus').hidden=true;el('reportStatus').textContent='กำลังโหลดข้อมูล';try{
 if(force||!cache){const [inventory,inspections]=await Promise.all([read(EXTINGUISHER_TOTAL_URL),read(INSPECTION_DATA_URL)]);if(seq!==run)return;if(!inventory.length||!('หน่วยงาน' in inventory[0]))throw Error('หัวทะเบียนไม่ตรง');if(inspections.length&&!('สรุปผล' in inspections[0]))throw Error('หัวผลตรวจไม่ตรง');cache={inventory,inspections};const previousScope=initialScope||el('buildingPicker').value;const selected=FireReport.pmhNames.includes(previousScope)?FireReport.pmhLabel:previousScope;initialScope='';el('buildingPicker').innerHTML='<option value="">ทั้งหมด</option><option value="งานสาธารณูปโภคและระบบอาคาร">งานสาธารณูปโภคและระบบอาคาร (โหลด 3 อาคาร)</option>'+fixedReportScopes.concat(reportScopesExcludingFixed(inventory)).map(n=>`<option value="${escapeHTML(n)}">${escapeHTML(n)}</option>`).join('');if(selected&&selected!==FireReport.utilityScope&&!fixedReportScopes.includes(selected)&&!reportScopesExcludingFixed(inventory).includes(selected)){const option=document.createElement('option');option.value=selected;option.textContent='ไม่พบ: '+selected;option.disabled=true;el('buildingPicker').appendChild(option);}el('buildingPicker').value=selected;}
 if(seq!==run)return;const month=el('monthPicker').value,scope=el('buildingPicker').value,report=FireReport.build(cache.inventory,cache.inspections,month,scope);
 setReportDepartment(scope);
 el('scopeSummary').hidden=!scope;el('combinedSummary').hidden=!!scope;if(!scope)el('combinedSummary').textContent=extinguisherReportSummary(report,scope);
 const monthText=new Date(+month.slice(0,4),+month.slice(5)-1,1).toLocaleDateString('th-TH',{month:'long',year:'numeric'});
 setReportSigner(scope);
 if(scope)el('scopeSummary').textContent=extinguisherReportSummary(report,scope);
 el('monthText').textContent=monthText;el('subjectMonthText').textContent=monthText;
 el('fireExtinguisherTable').tBodies[0].innerHTML=report.rows.map(g=>`<tr><td style="text-align:left">${escapeHTML(g.department)}</td><td>${g.missingInventory?'—':g.total}</td><td>${g.missingInventory?'—':g.ready}</td><td>${g.missingInventory?'—':g.notReady}</td></tr>`).join('');
 for(const [id,key] of Object.entries({sumUnknown:'unknown',sumUninspected:'uninspected'}))el(id).textContent=report.totals[key];
 const invalidWarning=report.invalidDates?` • อ่านวันที่ไม่ได้ ${report.invalidDates} รายการในขอบเขตที่เลือก (ไม่ทราบเดือน จึงไม่รวมในยอด)`:'';
 el('reportStatus').textContent=`โหลดข้อมูลแล้ว${invalidWarning}${report.unmatched?` • มีผลตรวจ ${report.unmatched} รายการที่จับคู่ทะเบียนไม่ได้ ไม่รวมในยอด`:''}`;
 el('sourceNote').textContent=`แหล่งข้อมูล: ทะเบียนถังดับเพลิงปัจจุบัน และผลตรวจเดือน${monthText} จากฐานข้อมูลงานจราจร ใช้ผลล่าสุดต่อถังที่จับคู่ได้แน่ชัด ไม่ใช่จำนวนครั้งตรวจ${invalidWarning}${report.unmatched?` • ผลตรวจจับคู่ไม่ได้ ${report.unmatched} รายการ`:''}`;
 document.title=`รายงานผลการตรวจถังดับเพลิงและโคมไฟฟ้าแสงสว่างฉุกเฉิน_${scope||'รวมทุกอาคาร'}_${month}`;lastRendered={month,scope};await loadEmergencyLightReport(month,scope,()=>seq===run,report.rows.map(row=>row.department));if(seq!==run)return;loaded=true;controls();
 }catch(error){if(seq!==run)return;clear();el('reportStatus').hidden=false;el('reportStatus').textContent='ไม่สามารถแสดงรายงาน: '+error.message;console.error(error);}}
function printReport(){if(!loaded)return;window.print();}
const bangkokDate = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit'});
function bangkokToday(now=new Date()){
 const parts=Object.fromEntries(bangkokDate.formatToParts(now).map(({type,value})=>[type,value]));
 return [parts.year,parts.month,parts.day].join('-');
}
function extinguisherReportSummary(report,scope){
 const t=report.totals;
 const site=scope?' ในขอบเขต '+scope:' ของอาคารที่อยู่ในความดูแลของกองกายภาพและสิ่งแวดล้อม';
 const missing=report.missingInventory||[];
 if(missing.length&&missing.length===report.rows.length)return 'จากการรวบรวมผลการตรวจถังดับเพลิงและโคมไฟฟ้าแสงสว่างฉุกเฉิน'+site+' ยังไม่พบข้อมูลทะเบียนถังดับเพลิงของ '+missing.join(' และ ')+' จึงยังสรุปจำนวนและความพร้อมของถังดับเพลิงไม่ได้';
 return 'จากการรวบรวมผลการตรวจถังดับเพลิงและโคมไฟฟ้าแสงสว่างฉุกเฉิน'+site+' มีถังดับเพลิงตามทะเบียน '+t.total+' ถัง พบว่าพร้อมใช้งาน '+t.ready+' ถัง และไม่พร้อมใช้งาน '+t.notReady+' ถัง'+(missing.length?' (ยังไม่รวม '+missing.join(' และ ')+' เนื่องจากไม่พบข้อมูลทะเบียน)':'');
}
window.addEventListener('DOMContentLoaded',()=>{
 const today=bangkokToday();
 el('monthPicker').value=today.slice(0,7);
 updateReport();
});

function setReportDepartment(scope){
 const reportingUnit=scope===FireReport.environmentName?'งานภูมิทัศน์และสิ่งแวดล้อม':['อาคารบำบัดน้ำเสีย','สถานีไฟฟ้าย่อยมหิดล','อาคารสิริวิทยา','อาคารศาลายา กองกายภาพฯ',FireReport.libraryName,FireReport.pairedScope].includes(scope)?'งานสาธารณูปโภคและระบบอาคาร':FireReport.pmhNames.includes(scope)?FireReport.pmhLabel:scope;
 const headerUnit=scope===FireReport.siriName?FireReport.siriName:(reportingUnit||'งานจราจรและความปลอดภัย');
 el('headerDepartment').textContent=headerUnit;
 el('headerPhone').textContent=scope===FireReport.siriName?'โทร. 02-441-4400 ต่อ 1222':FireReport.pmhNames.includes(scope)?'โทร. 02-849-6565 ต่อ 6610':reportingUnit===FireReport.utilityScope?'โทร. 02-441-4400 ต่อ 1205':'โทร. 02-441-4400 ต่อ 1253';
 el('introDepartment').textContent=reportingUnit||'งานจราจรและความปลอดภัย กองกายภาพและสิ่งแวดล้อม';
 el('senderDepartment').textContent=reportingUnit||'งานจราจรและความปลอดภัย';
 el('introScope').textContent=scope===FireReport.utilityScope?'ภายในอาคารบำบัดน้ำเสีย สถานีไฟฟ้าย่อยมหิดล และอาคารศาลายา':scope===FireReport.pairedScope?'ภายในศูนย์การเรียนรู้มหิดลและอาคารสิริวิทยา':scope?'เฉพาะพื้นที่ของ'+scope:'ภายในอาคารที่อยู่ในความดูแลของกองกายภาพและสิ่งแวดล้อม';
}

function setReportSigner(scope){
 const utilityLayout=scope===FireReport.utilityScope;
 el('utilitySignatures').hidden=!utilityLayout;
 el('defaultSignature').hidden=utilityLayout;
 reportPage.classList.toggle('page-utility-report',utilityLayout);
 if(utilityLayout)return;
 const utility=['งานสาธารณูปโภคและระบบอาคาร','อาคารบำบัดน้ำเสีย','สถานีไฟฟ้าย่อยมหิดล','อาคารสิริวิทยา','อาคารศาลายา กองกายภาพฯ',FireReport.pairedScope,FireReport.libraryName].includes(scope);
 const administration=scope==='งานบริหารและพัฒนาระบบ';
 const traffic=!scope||scope===deptMap.traffic;
 const auditorium=FireReport.pmhNames.includes(scope);
 el('signerName').textContent=scope===FireReport.environmentName?'(นายมนัสชาย ประเดิมชัย)':auditorium?'(นายจักรยศนันท์ เตียวตระกูล)':administration?'(นางสาวอรวรรณ ไพรี)':utility?'(ว่าที่ร้อยตรีอัครนันท์ เซี่ยงเห็น)':traffic?'(นายยุทธภูมิ ญานเพิ่ม)':'(นายพุฒิเศรษฐ์ ตันติเมธิน)';
 el('signerPosition').textContent=scope===FireReport.environmentName?'หัวหน้างานภูมิทัศน์และสิ่งแวดล้อม':auditorium?'หัวหน้างานบริหารอาคารมหิดลสิทธาคาร':administration?'รักษาการแทนหัวหน้างานบริหารและพัฒนาระบบ':utility?'หัวหน้างานสาธารณูปโภคและระบบอาคาร':traffic?'หัวหน้างานจราจรและความปลอดภัย':'ผู้อำนวยการกองกายภาพและสิ่งแวดล้อม';
}
