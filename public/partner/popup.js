const $ = id => document.getElementById(id);
let environments = [];
const status = message => { $('status').textContent = message; };
async function load() {
 const [local, session] = await Promise.all([chrome.storage.local.get(['environments','partnerEmail','remember','partnerPassword','lastStatus']),chrome.storage.session.get('partnerPassword')]);
 environments = local.environments || [];
 $('email').value = local.partnerEmail || '';
 $('remember').checked = !!local.remember;
 $('password').value = (local.remember ? local.partnerPassword : session.partnerPassword) || '';
 $('settings').open = !$('email').value || !$('password').value;
 if(local.lastStatus) status(local.lastStatus);
 render();
}
const save = async () => { await chrome.storage.local.set({environments}); render(); };
function button(text, label, onclick, cls) { const b=document.createElement('button');b.type='button';b.textContent=text;if(label)b.setAttribute('aria-label',label);if(cls)b.className=cls;b.onclick=onclick;return b; }
function info(env) { const box=document.createElement('div');box.className='info';const name=document.createElement('strong');name.textContent=env.name;const email=document.createElement('small');email.textContent=env.email;box.append(name,email);return box; }
let dragged=null;
// While dragging near the top or bottom edge, scroll the list; closer to the edge is faster.
// Leaving the frame keeps the last position, so overshooting an edge keeps scrolling.
const SCROLL_EDGE=50, SCROLL_SPEED=600; // pixels, pixels per second at the very edge
let dragY=null, scrollRest=0;
function autoScroll(now, last=now) {
 if(!dragged) return;
 if(dragY!==null) {
  const depth=dragY<SCROLL_EDGE?dragY-SCROLL_EDGE:Math.max(0,dragY-(innerHeight-SCROLL_EDGE));
  // Keep sub-pixel remainders, so speed does not depend on the display's refresh rate.
  scrollRest=depth?scrollRest+Math.max(-1,Math.min(1,depth/SCROLL_EDGE))*SCROLL_SPEED*Math.min(now-last,50)/1000:0;
  // Nothing below the archive accepts a drop, so stop once its end is in view.
  const room=Math.max(0,Math.ceil($('archive').getBoundingClientRect().bottom+20-innerHeight));
  const whole=Math.trunc(scrollRest), step=Math.min(whole,room);
  scrollRest-=whole;
  if(step) scrollBy(0,step);
 }
 requestAnimationFrame(next=>autoScroll(next,now));
}
function makeDraggable(row, env) {
 row.draggable=true; row.dataset.id=env.id;
 const handle=document.createElement('span');handle.className='handle';handle.textContent='⠿';handle.title='גרירה';handle.setAttribute('aria-hidden','true');row.append(handle);
 row.ondragstart=e=>{
  dragged=env;dragY=null;scrollRest=0;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('application/x-environment',env.id);
  // Changing the layout inside dragstart can cancel the drag, so reveal an empty archive a frame later.
  requestAnimationFrame(now=>{if(!dragged)return;row.classList.add('dragging');$('archive').hidden=false;autoScroll(now);});
 };
}
// What dropping here would do: the element to mark, how to mark it, and the resulting list.
function dropAt(e) {
 if(e.target.closest?.('#archive')) return dragged.archived?null:{mark:$('archive'),cls:'drop-into',apply:list=>EnvOrder.setArchived(list,dragged.id,true),message:'הועברה לארכיון.'};
 if(!e.target.closest?.('#list')) return null;
 const searching=!!$('search').value, row=e.target.closest('.row');
 if(dragged.archived) {
  const message='הוחזרה לרשימה.';
  if(searching || !row) return {mark:$('list'),cls:'drop-into',apply:list=>EnvOrder.setArchived(list,dragged.id,false),message};
  const box=row.getBoundingClientRect(), after=e.clientY>box.top+box.height/2, id=row.dataset.id;
  return {mark:row,cls:after?'drop-after':'drop-before',apply:list=>EnvOrder.restoreAt(list,dragged.id,id,after),message};
 }
 if(searching || !row || row.dataset.id===dragged.id) return null;
 const ids=EnvOrder.split(environments).active.map(x=>x.id), id=row.dataset.id;
 return {mark:row,cls:ids.indexOf(dragged.id)<ids.indexOf(id)?'drop-after':'drop-before',apply:list=>EnvOrder.moveTo(list,dragged.id,id)};
}
const clearMarks=()=>document.querySelectorAll('.drop-before,.drop-after,.drop-into').forEach(el=>el.classList.remove('drop-before','drop-after','drop-into'));
function endDrag() {
 dragged=null;clearMarks();
 document.querySelectorAll('.dragging').forEach(el=>el.classList.remove('dragging'));
 $('archive').hidden=!environments.some(e=>e.archived);
}
document.addEventListener('dragover',e=>{
 if(!dragged) return;
 clearMarks();
 const drop=dropAt(e);
 // Hold still over the closed archive, so this small target does not slide away.
 dragY=drop?.mark===$('archive')&&!$('archive').open?null:e.clientY;
 if(drop) { e.preventDefault();drop.mark.classList.add(drop.cls); }
});
document.addEventListener('dragleave',e=>{
 // Moving between elements inside the frame is not a leave; dragover handles it.
 if(!dragged||e.relatedTarget) return;
 // Chrome reports 0,0 when the drag leaves the popup window, so keep the last real position.
 if(e.screenX||e.screenY) dragY=e.clientY;
 clearMarks();
});
document.addEventListener('drop',async e=>{
 const drop=dragged&&dropAt(e);
 if(!drop) return;
 e.preventDefault();
 const name=dragged.name;
 environments=drop.apply(environments);
 endDrag();
 await save();
 if(drop.message) status('הסביבה '+name+' '+drop.message);
});
document.addEventListener('dragend',endDrag);
function render() {
 const query = $('search').value.toLowerCase();
 const match = e => (e.name+' '+e.email).toLowerCase().includes(query);
 const {active, archived} = EnvOrder.split(environments);
 const visible = active.filter(match), visibleArchived = archived.filter(match);
 $('order-hint').hidden=!!query || !active.length;
 $('list').replaceChildren();
 if(!visible.length) { const p=document.createElement('p');p.className='empty';p.textContent=query&&visibleArchived.length?'לא נמצאו סביבות פעילות. יש תוצאות בארכיון.':active.length?'לא נמצאו סביבות.':archived.length?'כל הסביבות בארכיון.':'הוסיפו סביבה ראשונה כדי להתחיל.';$('list').append(p); }
 visible.forEach(env => {
  const row=document.createElement('div'); row.className='row';
  makeDraggable(row,env);
  const login=button('כניסה','כניסה ל־'+env.name,null);
  login.onclick=async()=>{login.disabled=true;try{const result=await chrome.runtime.sendMessage({type:'launch',id:env.id});status(result.ok?(result.reused?'משתמש בכרטיסיית Fireberry הקיימת וממתין לטופס.':'נפתחה כרטיסייה. התוסף ממתין לטופס וילחץ על Access.'):result.error);}catch{status('לא ניתן לפתוח את הסביבה. נסו שוב.');}finally{login.disabled=false;}};
  const edit=button('עריכה','עריכת '+env.name,()=>{$('env-id').value=env.id;$('name').value=env.name;$('customer').value=env.email;$('editor').open=true;$('name').focus();},'secondary');
  const archive=button('ארכיון','העברת '+env.name+' לארכיון',async()=>{environments=EnvOrder.setArchived(environments,env.id,true);await save();status('הסביבה '+env.name+' הועברה לארכיון.');},'secondary');
  row.append(info(env),login,edit,archive);$('list').append(row);
 });
 $('archive').hidden=!archived.length;
 $('archive-count').textContent=archived.length;
 $('archive-list').replaceChildren();
 if(archived.length && !visibleArchived.length) { const p=document.createElement('p');p.className='empty';p.textContent='לא נמצאו סביבות בארכיון.';$('archive-list').append(p); }
 for(const env of visibleArchived) {
  const row=document.createElement('div'); row.className='row archived';
  makeDraggable(row,env);
  const restore=button('החזרה','החזרת '+env.name+' מהארכיון',async()=>{environments=EnvOrder.setArchived(environments,env.id,false);await save();status('הסביבה '+env.name+' הוחזרה לרשימה.');});
  const remove=button('מחיקה','מחיקת '+env.name,async()=>{if(!confirm('למחוק לצמיתות את הסביבה '+env.name+'?'))return;environments=environments.filter(e=>e.id!==env.id);await save();status('הסביבה נמחקה.');},'secondary');
  row.append(info(env),restore,remove);$('archive-list').append(row);
 }
}
// While searching, the archive opens when it has matches. Clearing the search restores how the user left it.
let archiveOpenBeforeSearch=null;
$('search').oninput=()=>{
 render();
 if($('search').value) { archiveOpenBeforeSearch??=$('archive').open; $('archive').open=!!$('archive-list').querySelector('.row'); }
 else if(archiveOpenBeforeSearch!==null) { $('archive').open=archiveOpenBeforeSearch; archiveOpenBeforeSearch=null; }
};
$('cancel').onclick=()=>{$('environment').reset();$('env-id').value='';$('editor').open=false;};
$('environment').onsubmit=async event=>{event.preventDefault();const id=$('env-id').value||crypto.randomUUID();const index=environments.findIndex(e=>e.id===id);const env={...(environments[index]||{}),id,name:$('name').value.trim(),email:$('customer').value.trim()};if(!env.name)return;if(index<0)environments=[...EnvOrder.split(environments).active,env,...EnvOrder.split(environments).archived];else environments[index]=env;await chrome.storage.local.set({environments});$('cancel').click();render();status('הסביבה נשמרה.');};
$('partner').onsubmit=async event=>{event.preventDefault();try{const remember=$('remember').checked;const password=$('password').value;await chrome.storage.local.remove('partnerPassword');await chrome.storage.session.remove('partnerPassword');await chrome.storage.local.set({partnerEmail:$('email').value.trim(),remember});await (remember?chrome.storage.local:chrome.storage.session).set({partnerPassword:password});status('פרטי השותף נשמרו.');$('settings').open=false;}catch{status('השמירה נכשלה. נסו שוב.');}};
$('forget').onclick=async()=>{await chrome.storage.local.remove('partnerPassword');await chrome.storage.session.remove('partnerPassword');$('password').value='';status('הסיסמה נמחקה מהתוסף.');};
chrome.storage.onChanged.addListener(changes=>{if(changes.lastStatus)status(changes.lastStatus.newValue||'');});
load().catch(()=>status('טעינת ההגדרות נכשלה. סגרו ופתחו את התוסף.'));
