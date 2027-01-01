import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import { seed, dayAt, risk, deadlineInfo, triageCounts, filterRecords, summary, createRecord, advance, canEdit, editMetadata, readStoredRecords, loadRecords, storeRecords, STORAGE_KEY, isDate } from './model.js';
const now=new Date(2026,11,30,12);
test('seed has five fictional agreements with relative dates',()=>{const rows=seed(now);assert.equal(rows.length,5);assert.equal(rows[0].due,'2026-12-28');assert.equal(dayAt(3,now),'2027-01-02');assert.ok(rows.every(r=>r.party.startsWith('Fictional ')));});
test('deadline classification excludes executed and includes today and seven-day boundary',()=>{const rows=seed(now);assert.equal(risk(rows[0],now),'overdue');assert.equal(risk({...rows[0],due:dayAt(0,now)},now),'today');assert.equal(risk(rows[2],now),'soon');assert.equal(risk({...rows[3],due:dayAt(-1,now)},now),'complete');});
test('compound filters are case-insensitive and preserve original order',()=>{const rows=seed(now).reverse();assert.deepEqual(filterRecords(rows,{query:'  CLOUD ',stage:'Review',deadline:'overdue'},now).map(r=>r.id),['DEMO-001']);assert.equal(filterRecords(rows,{stage:'Draft',deadline:'overdue'},now).length,0);assert.deepEqual(filterRecords(rows,{},now).map(r=>r.id),['DEMO-001','DEMO-002','DEMO-003','DEMO-005','DEMO-004']);assert.equal(rows[0].id,'DEMO-005');});
test('summary matches queue',()=>assert.deepEqual(summary(seed(now),now),{total:5,review:2,overdue:1,complete:1}));
test('mock intake validates blank, invalid date and long titles, trims valid input',()=>{const rows=seed(now);assert.throws(()=>createRecord(rows,{title:' ',party:'Fiction',due:'2027-01-01'},now));assert.throws(()=>createRecord(rows,{title:'a'.repeat(81),party:'Fiction',due:'2027-01-01'},now));assert.throws(()=>createRecord(rows,{title:'Test',party:'Fiction',due:'2027-02-31'},now));assert.equal(isDate('2028-02-29'),true);const r=createRecord(rows,{title:' Example ',party:' Fictional Client ',due:'2027-01-04'},now);assert.deepEqual([r.id,r.title,r.party,r.stage,r.history.length],['DEMO-006','Example','Fictional Client','Draft',1]);});
test('forward-only stage changes preserve history and terminal state',()=>{const r=seed(now)[1];const review=advance(r,now),approved=advance(review,now),executed=advance(approved,now);assert.deepEqual([r.stage,review.stage,approved.stage,executed.stage],['Draft','Review','Approved','Executed']);assert.equal(executed.history.length,4);assert.equal(advance(executed,now),executed);});
function storage(){const map=new Map;return {getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};}
test('storage reload and reset retain records safely',()=>{const s=storage(),rows=seed(now);const changed=[...rows,createRecord(rows,{title:'Fictional Addendum',party:'Fictional Test Co.',due:dayAt(2,now)},now)];assert.equal(storeRecords(s,changed),true);assert.deepEqual(loadRecords(s,now),changed);storeRecords(s,rows);assert.deepEqual(loadRecords(s,now),rows);});
test('corrupt, duplicate and blocked browser storage fall back to seed',()=>{const s=storage();s.setItem(STORAGE_KEY,'not json');assert.deepEqual(loadRecords(s,now),seed(now));s.setItem(STORAGE_KEY,JSON.stringify([seed(now)[0],seed(now)[0]]));assert.deepEqual(loadRecords(s,now),seed(now));assert.deepEqual(loadRecords(undefined,now),seed(now));assert.equal(storeRecords(undefined,seed(now)),false);});

test('draft and review edits record exact before and after fields and increment revision',()=>{
  const r=seed(now)[1], edited=editMetadata(r,{title:' Revised engagement ',party:'Fictional New Company',due:'2027-01-05'},r.revision,now);
  assert.equal(r.title,'Consulting engagement');assert.equal(r.revision,1);assert.equal(edited.revision,2);
  assert.equal(edited.stage,r.stage);assert.equal(edited.id,r.id);assert.equal(edited.history.length,r.history.length+1);
  assert.deepEqual(edited.history.at(-1),{label:'Edited mock metadata',date:'2026-12-30',changes:[
    {field:'Agreement title',from:'Consulting engagement',to:'Revised engagement'},
    {field:'Fictional counterparty',from:'Fictional Blue Harbor Co.',to:'Fictional New Company'},
    {field:'Due date',from:'2027-01-02',to:'2027-01-05'}
  ]});
  const review=advance(edited,now);
  assert.equal(review.revision,3);assert.equal(canEdit(review),true);
  const changed=editMetadata(review,{title:review.title,party:review.party,due:'2027-01-06'},review.revision,now);
  assert.equal(changed.revision,4);assert.equal(changed.history.at(-1).changes.length,1);
});
test('whitespace-only no-op preserves identity, history, revision; invalid edits do not mutate original',()=>{
  const r=seed(now)[1];
  assert.equal(editMetadata(r,{title:' '+r.title+' ',party:r.party,due:r.due},r.revision,now),r);
  assert.throws(()=>editMetadata(r,{title:' ',party:r.party,due:r.due},r.revision,now),/fictional title/);
  assert.throws(()=>editMetadata(r,{title:r.title,party:r.party,due:'2027-02-31'},r.revision,now),/valid date/);
  assert.throws(()=>editMetadata(r,{title:r.title,party:'x'.repeat(61),due:r.due},r.revision,now),/fictional title/);
  assert.equal(r.revision,1);assert.equal(r.history.length,1);
});
test('sequential stale editor cannot overwrite a newer metadata edit or stage advance',()=>{
  const r=seed(now)[1], updated=editMetadata(r,{title:'New title',party:r.party,due:r.due},1,now);
  assert.throws(()=>editMetadata(updated,{title:'Stale draft',party:r.party,due:r.due},1,now),/changed since/);
  const review=advance(updated,now);
  assert.throws(()=>editMetadata(review,{title:'Stale draft',party:r.party,due:r.due},2,now),/changed since/);
  assert.equal(review.title,'New title');assert.equal(review.revision,3);
  assert.throws(()=>editMetadata(undefined,{title:'Stale draft',party:r.party,due:r.due},1,now),/changed since/);
});
test('approved and executed records are read-only even with current revision',()=>{
  for(const r of seed(now).filter(r=>['Approved','Executed'].includes(r.stage))){
    assert.equal(canEdit(r),false);
    assert.throws(()=>editMetadata(r,{title:'Not allowed',party:r.party,due:r.due},r.revision,now),/only in Draft or Review/);
  }
});
test('edited revision, field change history and calculated deadline risk survive simulated reload',()=>{
  const s=storage(),rows=seed(now),r=rows[1];
  const edited=editMetadata(r,{title:r.title,party:r.party,due:'2026-12-29'},r.revision,now);
  assert.equal(storeRecords(s,rows.map(item=>item.id===r.id?edited:item)),true);
  const reloaded=loadRecords(s,now).find(item=>item.id===r.id);
  assert.deepEqual(reloaded,edited);assert.equal(risk(reloaded,now),'overdue');
});
test('legacy local records migrate without losing prior activity; invalid revision or malformed change history falls back',()=>{
  const s=storage(),rows=seed(now).map(({revision,...r})=>r);
  s.setItem(STORAGE_KEY,JSON.stringify(rows));
  const upgraded=readStoredRecords(s);
  assert.equal(upgraded[0].revision,1);assert.deepEqual(upgraded[0].history,rows[0].history);
  s.setItem(STORAGE_KEY,JSON.stringify([{...rows[0],revision:-1}]));
  assert.equal(readStoredRecords(s),null);
  s.setItem(STORAGE_KEY,JSON.stringify([{...rows[0],revision:1,history:[{date:'2026-12-30',label:'bad',changes:[{field:'unknown',from:'a',to:'b'}]}]}]));
  assert.equal(readStoredRecords(s),null);
});

test('deadline triage assigns exclusive calendar-day buckets, including executed regardless of age',()=>{
  const r=seed(now)[0];
  for(const [offset,bucket,label] of [
    [-2,'overdue','2 days overdue'],[-1,'overdue','1 day overdue'],[0,'today','Due today'],
    [1,'soon','In 1 day'],[7,'soon','In 7 days'],[8,'scheduled','In 8 days']
  ]) assert.deepEqual(deadlineInfo({...r,due:dayAt(offset,now)},now),{bucket,days:offset,label});
  assert.deepEqual(deadlineInfo({...r,stage:'Executed'},now),{bucket:'complete',days:null,label:'Complete'});
});
test('triage days remain whole calendar days across DST weekends and year boundary',()=>{
  const r=seed(now)[0];
  for(const base of [new Date(2027,2,13,23,45),new Date(2027,10,6,1),now]) {
    assert.equal(deadlineInfo({...r,due:dayAt(2,base)},base).days,2);
    assert.equal(deadlineInfo({...r,due:dayAt(-2,base)},base).days,-2);
  }
});
test('triage totals are exhaustive and update after editing or executing',()=>{
  const rows=seed(now),draft=rows[1],approved=rows[2];
  assert.deepEqual(triageCounts(rows,now),{overdue:1,today:0,soon:2,scheduled:1,complete:1});
  const edited=editMetadata(draft,{title:draft.title,party:draft.party,due:dayAt(0,now)},draft.revision,now);
  const changed=rows.map(r=>r.id===draft.id?edited:r.id===approved.id?advance(r,now):r);
  const counts=triageCounts(changed,now);
  assert.deepEqual(counts,{overdue:1,today:1,soon:0,scheduled:1,complete:2});
  assert.equal(Object.values(counts).reduce((a,b)=>a+b),changed.length);
});
test('priority sort puts completed agreements last, date sort is chronological and stable',()=>{
  const rows=seed(now).reverse(), executed={...rows.find(r=>r.id==='DEMO-004'),due:dayAt(-20,now)};
  const input=rows.map(r=>r.id===executed.id?executed:r);
  assert.deepEqual(filterRecords(input,{},now).map(r=>r.id),['DEMO-001','DEMO-002','DEMO-003','DEMO-005','DEMO-004']);
  assert.deepEqual(filterRecords(input,{sort:'date'},now).map(r=>r.id),['DEMO-004','DEMO-001','DEMO-002','DEMO-003','DEMO-005']);
  assert.deepEqual(filterRecords(input,{deadline:'complete'},now).map(r=>r.id),['DEMO-004']);
  assert.deepEqual(filterRecords(input,{deadline:'soon',stage:'Draft',query:'consulting'},now).map(r=>r.id),['DEMO-002']);
  assert.equal(input[0].id,'DEMO-005');
  const tied=[{...input.at(-1),id:'DEMO-009'},{...input.at(-1),id:'DEMO-006'}];
  assert.deepEqual(filterRecords(tied,{},now).map(r=>r.id),['DEMO-006','DEMO-009']);
});

// Cache-bust the static module graph with the same release version.
test('static release assets use a consistent version',()=>{
  const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
  const app=readFileSync(new URL('./app.js',import.meta.url),'utf8');
  const versions=[...`${html}\n${app}`.matchAll(/\.\/(?:styles\.css|app\.js|model\.js)\?v=([^"']+)/g)].map(match=>match[1]);
  assert.equal(versions.length,3); assert.equal(new Set(versions).size,1);
});
