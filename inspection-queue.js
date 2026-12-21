(() => {
 'use strict';
 const monthFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone:'Asia/Bangkok', calendar:'gregory', numberingSystem:'latn', year:'numeric', month:'2-digit'
 });
 const monthOf = at => {
  const parts = Object.fromEntries(monthFormatter.formatToParts(at).map(({type,value}) => [type,value]));
  return parts.year+'-'+parts.month;
 };
 function create(scope) {
  const key = 'oppe.inspection-queue.v1.'+scope;
  let memory = new Map(), activeMonth = '';
  function snapshot() {
   const month = monthOf(Date.now());
   if (month !== activeMonth) { memory = new Map(); activeMonth = month; }
   const result = new Map(memory);
   try {
    const saved = JSON.parse(window.localStorage.getItem(key) || 'null');
    if (saved?.month === month && Array.isArray(saved.entries)) {
     for (const entry of saved.entries) {
      if (!Array.isArray(entry) || entry.length !== 3) continue;
      const [id, at, outcome] = entry;
      if (typeof id !== 'string' || !id || !Number.isSafeInteger(at) || at < 0 ||
          (outcome !== 'pass' && outcome !== 'fail')) continue;
      if (at >= (result.get(id)?.at ?? -1)) result.set(id,{at,outcome});
     }
    }
   } catch (_) { /* A blocked or corrupt cache never prevents inspection. */ }
   memory = result;
   return result;
  }
  function confirm(id, inspectionDate, outcome) {
   if (!id || inspectionDate.slice(0,7) !== monthOf(Date.now())) return;
   const rows = snapshot();
   let at = Date.now();
   for (const item of rows.values()) at = Math.max(at,item.at+1);
   rows.set(id,{at,outcome});
   try {
    window.localStorage.setItem(key,JSON.stringify({
     month:activeMonth, entries:[...rows].map(([asset,{at,outcome}]) => [asset,at,outcome])
    }));
   } catch (_) { /* Keep the current page's queue working in memory. */ }
  }
  return Object.freeze({snapshot,confirm});
 }
 function ordered(rows,idOf,checks) {
  const open = [], done = [];
  for (const row of rows) {
   const state = checks.get(idOf(row));
   if (state) done.push({row,at:state.at}); else open.push(row);
  }
  done.sort((a,b) => a.at-b.at);
  return open.concat(done.map(item => item.row));
 }
 window.FireInspectionQueue = Object.freeze({create,ordered});
})();
