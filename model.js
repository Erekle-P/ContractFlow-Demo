// ContractFlow demonstration data/model. Deliberately simplified, independent of private implementation.
export const STAGES = Object.freeze(['Draft', 'Review', 'Approved', 'Executed']);
export const STORAGE_KEY = 'contractflow-fictitious-demo-v1';

export function dayAt(offset = 0, base = new Date()) {
  const date = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}
export function seed(today = new Date()) {
  return [
    ['DEMO-001','Cloud hosting agreement','Fictional Northstar Co.', 'Review', -2],
    ['DEMO-002','Consulting engagement','Fictional Blue Harbor Co.', 'Draft', 3],
    ['DEMO-003','Supply framework','Fictional Atlas Co.', 'Approved', 7],
    ['DEMO-004','Mutual confidentiality','Fictional Greenbridge Co.', 'Executed', 12],
    ['DEMO-005','Support services renewal','Fictional Meadow Co.', 'Review', 18]
  ].map(([id,title,party,stage,offset])=>({
    id,title,party,stage,due:dayAt(offset,today),
    history:[{label:'Created demo record',date:dayAt(-5,today)}, ...(stage === 'Draft' ? [] : [{label:'Mock stage: '+stage,date:dayAt(-1,today)}])]
  }));
}
export function isDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d=new Date(s+'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === s;
}
export function risk(record, today = new Date()) {
  if (record.stage === 'Executed') return 'complete';
  if (record.due < dayAt(0,today)) return 'overdue';
  if (record.due <= dayAt(7,today)) return 'soon';
  return 'scheduled';
}
export function filterRecords(records, {query='',stage='',deadline=''} = {}, today = new Date()) {
  const term=query.trim().toLocaleLowerCase();
  return records.filter(r => (!term || [r.title,r.party,r.id].some(s=>s.toLocaleLowerCase().includes(term))) &&
    (!stage || r.stage === stage) && (!deadline || risk(r,today) === deadline))
    .sort((a,b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id));
}
export function summary(records, today = new Date()) {
  return {total:records.length,review:records.filter(r=>r.stage==='Review').length,overdue:records.filter(r=>risk(r,today)==='overdue').length,complete:records.filter(r=>r.stage==='Executed').length};
}
export function createRecord(records, {title,party,due}, today = new Date()) {
  title=title.trim(); party=party.trim();
  if (!title || title.length>80 || !party || party.length>60 || !isDate(due)) throw new Error('Enter a fictional title, counterparty and valid date.');
  const number=1+Math.max(0,...records.map(r=>Number(r.id.slice(5))).filter(Number.isFinite));
  return {id:'DEMO-'+String(number).padStart(3,'0'),title,party,due,stage:'Draft',history:[{label:'Created mock contract',date:dayAt(0,today)}]};
}
export function advance(record, today = new Date()) {
  const next=STAGES[STAGES.indexOf(record.stage)+1];
  if (!STAGES.includes(record.stage) || !next) return record;
  return {...record,stage:next,history:[...record.history,{label:'Mock stage: '+next,date:dayAt(0,today)}]};
}
const validEntry=r=>r && /^DEMO-\d+$/.test(r.id) && typeof r.title==='string' && r.title.length>0 && r.title.length<=80 && typeof r.party==='string' && r.party.length>0 && r.party.length<=60 && isDate(r.due) && STAGES.includes(r.stage) && Array.isArray(r.history) && r.history.length>0 && r.history.every(e=>e && isDate(e.date) && typeof e.label==='string');
export function loadRecords(storage, today = new Date()) {
  try {
    const rows=JSON.parse(storage.getItem(STORAGE_KEY));
    if (Array.isArray(rows) && rows.length && rows.every(validEntry) && new Set(rows.map(r=>r.id)).size===rows.length) return rows;
  } catch {}
  return seed(today);
}
export function storeRecords(storage,records) {
  try {storage.setItem(STORAGE_KEY,JSON.stringify(records)); return true;} catch {return false;}
}
