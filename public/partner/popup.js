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
function render() {
 const query = $('search').value.toLowerCase();
 const match = e => (e.name+' '+e.email).toLowerCase().includes(query);
 const {active, archived} = EnvOrder.split(environments);
 const visible = active.filter(match), visibleArchived = archived.filter(match);
 const reorder = !query && active.length > 1;
 $('order-hint').hidden=!reorder;
 $('list').replaceChildren();
 if(!visible.length) { const p=document.createElement('p');p.className='empty';p.textContent=query&&visibleArchived.length?'לא נמצאו סביבות פעילות. יש תוצאות בארכיון.':active.length?'לא נמצאו סביבות.':archived.length?'כל הסביבות בארכיון.':'הוסיפו סביבה ראשונה כדי להתחיל.';$('list').append(p); }
 visible.forEach(env => {
  const row=document.createElement('div'); row.className='row';
  if(reorder) {
   row.draggable=true; row.dataset.id=env.id;
   row.ondragstart=e=>{dragged=env.id;row.classList.add('dragging');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',env.id);};
   row.ondragend=()=>{dragged=null;row.classList.remove('dragging');document.querySelectorAll('.drop-before,.drop-after').forEach(r=>r.classList.remove('drop-before','drop-after'));};
   row.ondragover=e=>{if(dragged&&dragged!==env.id){e.preventDefault();const ids=active.map(x=>x.id);row.classList.add(ids.indexOf(dragged)<ids.indexOf(env.id)?'drop-after':'drop-before');}};
   row.ondragleave=()=>row.classList.remove('drop-before','drop-after');
   row.ondrop=async e=>{e.preventDefault();const id=dragged;dragged=null;if(id){environments=EnvOrder.moveTo(environments,id,env.id);await save();}};
   const handle=document.createElement('span');handle.className='handle';handle.textContent='⠿';handle.title='גרירה לשינוי הסדר';handle.setAttribute('aria-hidden','true');row.append(handle);
  }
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
