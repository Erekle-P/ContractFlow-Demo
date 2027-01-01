import { STAGES, dayAt, seed, deadlineInfo, triageCounts, filterRecords, summary, createRecord, advance, canEdit, editMetadata, readStoredRecords, loadRecords, storeRecords, STORAGE_KEY } from './model.js?v=20270101-triage';
const $=id=>document.getElementById(id);
function el(tag, text, className) {
  const node=document.createElement(tag);
  if (text!==undefined) node.textContent=text;
  if (className) node.className=className;
  return node;
}
let storage;
try { storage=window.localStorage; } catch {}
let records=loadRecords(storage);
let selected=records[0]?.id;
const announce=text=>{$('status').textContent=text;};
let localOnly=false;
const persist=()=>{const saved=storeRecords(storage,records);localOnly=!saved;return saved;};
let editSnapshot;
const refresh=()=>{if(localOnly)return;records=readStoredRecords(storage)??records;};
const unchanged=(record,snapshot)=>!!record && JSON.stringify(record)===JSON.stringify(snapshot);
const focusDetail=()=>{const title=$('detail-title');title?.setAttribute('tabindex','-1');title?.focus();};
const clearFilters=()=>{for (const id of ['query','stage-filter','deadline-filter']) $(id).value='';};
const shortDate=s=>new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(s+'T00:00:00Z'));
function stageTag(stage) {return el('span',stage,'tag tag-'+stage.toLowerCase());}
function render() {
  const today=new Date();
  const sort=$('sort').value;
  const deadline=$('deadline-filter').value;
  const visible=filterRecords(records,{query:$('query').value,stage:$('stage-filter').value,deadline,sort},today);
  const counts=triageCounts(records,today);
  $('triage-date').textContent='As of '+shortDate(dayAt(0,today));
  for(const button of document.querySelectorAll('[data-deadline]')){
    button.querySelector('strong').textContent=counts[button.dataset.deadline];
    button.setAttribute('aria-pressed',String(deadline===button.dataset.deadline));
  }
  if (!visible.some(r=>r.id===selected)) selected=visible[0]?.id;
  $('count').textContent=visible.length+' of '+records.length+' agreements · '+(sort==='priority'?'priority first':'earliest date first');
  $('metrics').replaceChildren();
  const sums=summary(records,today);
  for (const [label,key,note] of [['Total contracts','total','In demo workspace'],['In review','review','Awaiting approval'],['Overdue','overdue','Attention needed'],['Executed','complete','Completed workflow']]) {
    const card=el('article',undefined,'metric metric-'+key);
    card.append(el('span',label,'metric-label'),el('strong',sums[key]),el('small',note));
    $('metrics').append(card);
  }
  $('rows').replaceChildren();
  if (!visible.length) {
    const row=el('tr'),td=el('td','No matching agreements. Adjust the filters.','empty');
    td.colSpan=3; row.append(td); $('rows').append(row);
  }
  for (const r of visible) {
    const row=el('tr');
    if (r.id===selected) row.classList.add('selected');
    const title=el('td'),button=el('button',r.title,'agreement-button');
    button.type='button'; button.dataset.record=r.id;button.setAttribute('aria-pressed',String(r.id===selected));
    button.addEventListener('click',()=>{selected=r.id;render();document.querySelector('[data-record="'+r.id+'"]')?.focus();});
    title.append(button,el('small',r.party));
    const stage=el('td');stage.append(stageTag(r.stage));
    const deadline=deadlineInfo(r,today);
    const due=el('td',shortDate(r.due)); due.append(el('small',deadline.label,'risk risk-'+deadline.bucket));
    row.append(title,stage,due);$('rows').append(row);
  }
  renderDetail(records.find(r=>r.id===selected),today);
}
function renderDetail(r,today) {
  const pane=$('detail');pane.replaceChildren();
  const eyebrow=el('p',r?r.id:'DETAILS','eyebrow');
  const title=el('h2',r?r.title:'Select an agreement');title.id='detail-title';
  pane.append(eyebrow,title);
  if (!r) {pane.append(el('p','Choose a record from the queue.','muted'));return;}
  pane.append(el('p',r.party,'muted'),stageTag(r.stage),el('p','Mock revision '+r.revision,'record-revision'));
  const dates=el('div',undefined,'dates');
  const deadline=deadlineInfo(r,today);
  dates.append(el('span','Due date','muted'),el('strong',shortDate(r.due)),el('span',deadline.label,'risk risk-'+deadline.bucket));
  const editButton=el('button','Edit mock metadata','secondary full');
  editButton.id='edit';editButton.type='button';editButton.disabled=!canEdit(r);
  if(canEdit(r))editButton.addEventListener('click',()=>openEditor(r.id));
  pane.append(dates,editButton);
  if(!canEdit(r))pane.append(el('p','Metadata editing is available only in Draft or Review.','record-revision'));
  pane.append(el('h3','Mock workflow'));
  const progress=el('ol',undefined,'workflow');
  STAGES.forEach((stage,i)=>{
    const current=i===STAGES.indexOf(r.stage);
    const item=el('li',stage,i<STAGES.indexOf(r.stage)?'done':current?'current':'');
    if (current) item.setAttribute('aria-current','step');
    progress.append(item);
  });
  pane.append(progress);
  const next=STAGES[STAGES.indexOf(r.stage)+1];
  const button=el('button',next?'Move to '+next:'Workflow completed','primary full');
  button.type='button';button.id='advance';button.disabled=!next;
  if(next)button.addEventListener('click',()=>{
    refresh();
    if (!unchanged(records.find(item=>item.id===r.id),r)) {
      render();announce('Mock record changed in another tab. Review the latest state before advancing.');
      focusDetail();return;
    }
    records=records.map(item=>item.id===r.id?advance(item):item);
    const saved=persist();render();announce('Mock agreement moved to '+next+(saved?'.':'. Browser storage unavailable.'));
    if ($('advance') && !$('advance').disabled) $('advance').focus();else focusDetail();
  });
  pane.append(button,el('h3','Mock activity history'));
  const history=el('ol',undefined,'history');
  [...r.history].reverse().forEach(event=>{
    const li=el('li',event.label);li.append(el('small',shortDate(event.date)));
    if (event.changes?.length) {
      const list=el('dl',undefined,'change-list');
      for (const change of event.changes) {
        list.append(el('dt',change.field));
        const values=el('dd');
        values.append(el('span','Before: '+change.from,'change-before'),el('span','After: '+change.to,'change-after'));
        list.append(values);
      }
      li.append(list);
    }
    history.append(li);
  });
  pane.append(history);
}
function setEditor(record) {
  editSnapshot=record;
  const form=$('editor-form');
  for(const key of ['title','party','due']) form.elements[key].value=record[key];
  $('editor-revision').textContent=record.id+' · Mock revision '+record.revision;
  $('editor-validation').textContent='';
  $('reload-editor').hidden=true;$('save-editor').disabled=false;
}
function openEditor(id) {
  refresh();const record=records.find(item=>item.id===id);
  if(!canEdit(record)){render();announce('This mock record is no longer editable.');focusDetail();return;}
  setEditor(record);$('editor').showModal();$('editor-form').elements.title.focus();
}
function showConflict(latest) {
  $('editor-validation').textContent=canEdit(latest)?'The record has changed in another tab. Reload the latest state or cancel; your draft has not been saved.':latest?'The record can no longer be edited at its current stage. Cancel to return to the queue.':'The record no longer exists. Cancel this edit to return to the queue.';
  $('reload-editor').hidden=!canEdit(latest);$('save-editor').disabled=true;
}
$('cancel-editor').addEventListener('click',()=>$('editor').close());
$('editor').addEventListener('close',()=>{render();if($('edit') && !$('edit').disabled)$('edit').focus();else focusDetail();editSnapshot=undefined;});
$('reload-editor').addEventListener('click',()=>{
  refresh();const latest=records.find(item=>item.id===editSnapshot?.id);
  if (!canEdit(latest)){showConflict(latest);return;}
  setEditor(latest);$('editor-form').elements.title.focus();
});
$('editor-form').addEventListener('submit',event=>{
  event.preventDefault();
  if (!editSnapshot) return;
  refresh();const latest=records.find(item=>item.id===editSnapshot.id);
  if (!unchanged(latest,editSnapshot)) {showConflict(latest);render();return;}
  try{
    const updated=editMetadata(latest,Object.fromEntries(new FormData(event.currentTarget)),editSnapshot.revision);
    if(updated===latest){$('editor').close();announce('No changes to mock metadata.');return;}
    records=records.map(item=>item.id===updated.id?updated:item);
    const saved=persist();selected=updated.id;clearFilters();render();$('editor').close();
    announce('Mock metadata updated. '+(saved?'Change history saved in this browser.':'Browser storage unavailable.'));
  }catch(error){$('editor-validation').textContent=error.message;}
});
window.addEventListener('storage',event=>{
  if (localOnly || (event.key!==STORAGE_KEY && event.key!==null)) return;
  const latest=readStoredRecords(storage);
  records=latest??seed();render();
  if ($('editor').open && editSnapshot) {
    const current=records.find(item=>item.id===editSnapshot.id);
    if(!unchanged(current,editSnapshot))showConflict(current);
  }
  announce('Mock workspace changed in another tab.');
});
for (const id of ['query','stage-filter','deadline-filter','sort']) $(id).addEventListener(id==='query'?'input':'change',render);
for (const button of document.querySelectorAll('[data-deadline]')) {
  button.addEventListener('click',()=>{
    const select=$('deadline-filter');
    select.value=select.value===button.dataset.deadline?'':button.dataset.deadline;
    render();
  });
}
$('new-button').addEventListener('click',()=>{
  const form=$('intake-form');form.reset();form.elements.due.value=dayAt(7);$('validation').textContent='';$('intake').showModal();form.elements.title.focus();
});
$('cancel').addEventListener('click',()=>$('intake').close());
$('intake').addEventListener('close',()=>$('new-button').focus());
$('intake-form').addEventListener('submit',event=>{
  event.preventDefault();
  try {
    refresh();const r=createRecord(records,Object.fromEntries(new FormData(event.currentTarget)));
    records=[...records,r];selected=r.id;const saved=persist();
    clearFilters();
    $('intake').close();render();announce('Mock contract created'+(saved?'.':'. Browser storage unavailable.'));
  } catch(error) {$('validation').textContent=error.message;}
});
$('reset').addEventListener('click',()=>{
  records=seed();selected=records[0].id;
  clearFilters();$('sort').value='priority';
  const saved=persist();render();announce('Fictional demo restored'+(saved?'.':'. Browser storage unavailable.'));
});
if (!readStoredRecords(storage)) persist();
render();
