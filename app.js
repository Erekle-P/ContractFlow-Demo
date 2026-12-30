import { STAGES, dayAt, seed, risk, filterRecords, summary, createRecord, advance, loadRecords, storeRecords } from './model.js';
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
const persist=()=>storeRecords(storage,records);
const shortDate=s=>new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(s+'T00:00:00Z'));
const riskLabel={overdue:'Overdue',soon:'Due soon',scheduled:'Scheduled',complete:'Complete'};
function stageTag(stage) {return el('span',stage,'tag tag-'+stage.toLowerCase());}
function render() {
  const visible=filterRecords(records,{query:$('query').value,stage:$('stage-filter').value,deadline:$('deadline-filter').value});
  if (!visible.some(r=>r.id===selected)) selected=visible[0]?.id;
  $('count').textContent=visible.length+' of '+records.length+' agreements · earliest deadline first';
  $('metrics').replaceChildren();
  const sums=summary(records);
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
    const due=el('td',shortDate(r.due)); due.append(el('small',riskLabel[risk(r)],'risk risk-'+risk(r)));
    row.append(title,stage,due);$('rows').append(row);
  }
  renderDetail(records.find(r=>r.id===selected));
}
function renderDetail(r) {
  const pane=$('detail');pane.replaceChildren();
  const eyebrow=el('p',r?r.id:'DETAILS','eyebrow');
  const title=el('h2',r?r.title:'Select an agreement');title.id='detail-title';
  pane.append(eyebrow,title);
  if (!r) {pane.append(el('p','Choose a record from the queue.','muted'));return;}
  pane.append(el('p',r.party,'muted'),stageTag(r.stage));
  const dates=el('div',undefined,'dates');
  dates.append(el('span','Due date','muted'),el('strong',shortDate(r.due)),el('span',riskLabel[risk(r)],'risk risk-'+risk(r)));
  pane.append(dates,el('h3','Mock workflow'));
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
    records=records.map(item=>item.id===r.id?advance(item):item);
    const saved=persist();render();announce('Mock agreement moved to '+next+(saved?'.':'. Browser storage unavailable.'));
    if (!$('advance')?.disabled) $('advance').focus();else $('detail-title').setAttribute('tabindex','-1'),$('detail-title').focus();
  });
  pane.append(button,el('h3','Mock activity history'));
  const history=el('ol',undefined,'history');
  [...r.history].reverse().forEach(event=>{const li=el('li',event.label);li.append(el('small',shortDate(event.date)));history.append(li);});
  pane.append(history);
}
for (const id of ['query','stage-filter','deadline-filter']) $(id).addEventListener(id==='query'?'input':'change',render);
$('new-button').addEventListener('click',()=>{
  const form=$('intake-form');form.reset();form.elements.due.value=dayAt(7);$('validation').textContent='';$('intake').showModal();form.elements.title.focus();
});
$('cancel').addEventListener('click',()=>$('intake').close());
$('intake').addEventListener('close',()=>$('new-button').focus());
$('intake-form').addEventListener('submit',event=>{
  event.preventDefault();
  try {
    const r=createRecord(records,Object.fromEntries(new FormData(event.currentTarget)));
    records=[...records,r];selected=r.id;const saved=persist();
    $('query').value='';$('stage-filter').value='';$('deadline-filter').value='';
    $('intake').close();render();announce('Mock contract created'+(saved?'.':'. Browser storage unavailable.'));
  } catch(error) {$('validation').textContent=error.message;}
});
$('reset').addEventListener('click',()=>{
  records=seed();selected=records[0].id;
  $('query').value='';$('stage-filter').value='';$('deadline-filter').value='';
  const saved=persist();render();announce('Fictional demo restored'+(saved?'.':'. Browser storage unavailable.'));
});
persist();render();
