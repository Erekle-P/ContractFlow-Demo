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
    id,title,party,stage,due:dayAt(offset,today),revision:1,
    history:[{label:'Created demo record',date:dayAt(-5,today)}, ...(stage === 'Draft' ? [] : [{label:'Mock stage: '+stage,date:dayAt(-1,today)}])]
  }));
}
export function isDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d=new Date(s+'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === s;
}
// Relative calendar days, not elapsed 24-hour periods. Convert date-only strings
// to UTC midnight after obtaining today's local date to avoid DST drift.
export const DEADLINES = Object.freeze(['overdue','today','soon','scheduled','complete']);
export function deadlineInfo(record, today = new Date()) {
  if (record.stage === 'Executed') return {bucket:'complete', days:null, label:'Complete'};
  const days=(Date.parse(record.due+'T00:00:00Z')-Date.parse(dayAt(0,today)+'T00:00:00Z'))/86400000;
  if (days<0) return {bucket:'overdue',days,label:Math.abs(days)+' day'+(days===-1?'':'s')+' overdue'};
  if (days===0) return {bucket:'today',days,label:'Due today'};
  return {bucket:days<=7?'soon':'scheduled',days,label:'In '+days+' day'+(days===1?'':'s')};
}
export function risk(record, today = new Date()) {
  return deadlineInfo(record,today).bucket;
}
export function triageCounts(records, today = new Date()) {
  const counts=Object.fromEntries(DEADLINES.map(bucket=>[bucket,0]));
  for (const record of records) counts[risk(record,today)]++;
  return counts;
}
export function filterRecords(records, {query='',stage='',deadline='',sort='priority'} = {}, today = new Date()) {
  const term=query.trim().toLocaleLowerCase();
  return records.filter(r => (!term || [r.title,r.party,r.id].some(s=>s.toLocaleLowerCase().includes(term))) &&
    (!stage || r.stage === stage) && (!deadline || risk(r,today) === deadline))
    .sort((a,b) => (sort==='priority' ? DEADLINES.indexOf(risk(a,today))-DEADLINES.indexOf(risk(b,today)) : 0) ||
      a.due.localeCompare(b.due) || a.id.localeCompare(b.id));
}
export function summary(records, today = new Date()) {
  return {total:records.length,review:records.filter(r=>r.stage==='Review').length,overdue:records.filter(r=>risk(r,today)==='overdue').length,complete:records.filter(r=>r.stage==='Executed').length};
}
export function createRecord(records, {title,party,due}, today = new Date()) {
  ({title,party,due}=metadata({title,party,due}));
  const number=1+Math.max(0,...records.map(r=>Number(r.id.slice(5))).filter(Number.isFinite));
  return {id:'DEMO-'+String(number).padStart(3,'0'),title,party,due,stage:'Draft',revision:1,history:[{label:'Created mock contract',date:dayAt(0,today)}]};
}
export function advance(record, today = new Date()) {
  const next=STAGES[STAGES.indexOf(record.stage)+1];
  if (!STAGES.includes(record.stage) || !next) return record;
  return {...record,stage:next,revision:record.revision+1,history:[...record.history,{label:'Mock stage: '+next,date:dayAt(0,today)}]};
}
// A deliberately simplified mock change log, not a legal audit record.
const fields=Object.freeze({title:'Agreement title',party:'Fictional counterparty',due:'Due date'});
function metadata({title,party,due}) {
  if (typeof title !== 'string' || typeof party !== 'string') throw new Error('Enter a fictional title, counterparty and valid date.');
  title=title.trim(); party=party.trim();
  if (!title || title.length>80 || !party || party.length>60 || !isDate(due)) throw new Error('Enter a fictional title, counterparty and valid date.');
  return {title,party,due};
}
export const canEdit=record=>!!record && ['Draft','Review'].includes(record.stage);
export function editMetadata(record, input, expectedRevision, today = new Date()) {
  if (!record || record.revision !== expectedRevision) throw new Error('This mock record changed since you opened it. Reload the latest revision before editing.');
  if (!canEdit(record)) throw new Error('Metadata editing is available only in Draft or Review.');
  const next=metadata(input);
  const changes=Object.keys(fields).filter(key=>record[key]!==next[key]).map(key=>({field:fields[key],from:record[key],to:next[key]}));
  if (!changes.length) return record;
  return {...record,...next,revision:record.revision+1,history:[...record.history,{label:'Edited mock metadata',date:dayAt(0,today),changes}]};
}
const validChanges=changes=>changes===undefined || (Array.isArray(changes) && changes.length>=1 && changes.length<=3 && changes.every(c=>c && Object.values(fields).includes(c.field) && typeof c.from==='string' && c.from.length<=80 && typeof c.to==='string' && c.to.length<=80));
const validEntry=r=>r && /^DEMO-\d+$/.test(r.id) && typeof r.title==='string' && r.title.length>0 && r.title.length<=80 && typeof r.party==='string' && r.party.length>0 && r.party.length<=60 && isDate(r.due) && STAGES.includes(r.stage) && (r.revision===undefined || (Number.isSafeInteger(r.revision) && r.revision>=1)) && Array.isArray(r.history) && r.history.length>0 && r.history.every(e=>e && isDate(e.date) && typeof e.label==='string' && validChanges(e.changes));
export function readStoredRecords(storage) {
  try {
    const rows=JSON.parse(storage.getItem(STORAGE_KEY));
    // Older demo state remains available after upgrading from the original version.
    if (Array.isArray(rows) && rows.length && rows.every(validEntry) && new Set(rows.map(r=>r.id)).size===rows.length) return rows.map(r=>r.revision===undefined?{...r,revision:1}:r);
  } catch {}
  return null;
}
export function loadRecords(storage, today = new Date()) {
  return readStoredRecords(storage) ?? seed(today);
}
export function storeRecords(storage,records) {
  try {storage.setItem(STORAGE_KEY,JSON.stringify(records)); return true;} catch {return false;}
}
